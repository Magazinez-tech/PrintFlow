import type { SupabaseClient } from '@supabase/supabase-js';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { formatCm, generationRequestSchema, idempotencyKeySchema, textCompletionRequestSchema, type GenerationRequest, type ProviderName } from '@printflow/shared';
import { readConfig, type AppConfig, type ProviderCredentials } from './config';
import { ProviderError, describeProviders, getProvider, type ProviderAdapter, type ProviderCall } from './providers';

/**
 * ท่อสร้างภาพที่ปิดสวิตช์ไว้โดยค่าเริ่มต้น
 * ลำดับการตรวจ: AI_ENABLED → body → Idempotency-Key → credential → contract → budget → idempotency record → provider
 * ทุกกรณีล้มเหลวก่อนถึง provider จะไม่มีการเรียก fetch ออกนอก Worker
 */
export type GenerationOutcome = {status: ContentfulStatusCode; body: Record<string, unknown>};
export type GenerationInput = {
  env: Record<string, unknown>;
  db: SupabaseClient;
  ownerId: string;
  idempotencyKey?: string;
  body: unknown;
  fetchImpl?: typeof fetch;
};

const AI_DISABLED = 'AI_ENABLED must be true and provider validation, budget enforcement and idempotency must be verified before activation.';
const fail = (status: ContentfulStatusCode, error: string, message?: string): GenerationOutcome => ({status, body: message ? {error, message} : {error}});

/** ผลรวมค่าใช้จ่ายของวันนี้ (UTC) จาก usage_records ตาม RLS ของเจ้าของ */
export async function spentTodayUsd(db: SupabaseClient, ownerId: string): Promise<{spent: number} | {error: true}> {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const {data, error} = await db.from('usage_records').select('cost_usd').eq('owner_id', ownerId).gte('created_at', since.toISOString());
  if (error || !data) return {error: true};
  return {spent: data.reduce((sum, row) => sum + Number((row as {cost_usd?: number | string | null}).cost_usd ?? 0), 0)};
}

type JobKind = 'image' | 'text';
type Prepared = {config: AppConfig; estimate: number; adapter: ProviderAdapter; credentials: ProviderCredentials; job: {id: string; status: string; provider: string}};

/**
 * ด่านร่วมของทุกงานที่คิดเงิน: AI_ENABLED → Idempotency-Key → capability → credential → contract → budget
 * แล้วจึงกันซ้ำด้วย unique(owner_id, idempotency_key) และสร้างแถวงานสถานะ pending
 */
async function prepareJob(input: GenerationInput, kind: JobKind, provider: ProviderName, projectId: string, estimateUnits: number): Promise<GenerationOutcome | Prepared> {
  const config = readConfig(input.env);
  if (!config.ai.enabled) return fail(503, 'AI_NOT_ENABLED', AI_DISABLED);
  const key = idempotencyKeySchema.safeParse(input.idempotencyKey);
  if (!key.success) return fail(400, 'IDEMPOTENCY_KEY_REQUIRED', 'ส่ง header Idempotency-Key เป็น UUID เพื่อกันการคิดเงินซ้ำ');
  const adapter = getProvider(provider);
  const credentials = config.ai.providers[provider];
  if (adapter.capability !== kind) {
    return fail(400, 'PROVIDER_UNSUPPORTED_TASK', adapter.capability === 'text'
      ? 'TokenMe ให้บริการข้อความ ไม่ได้สร้างภาพ — งานภาพใช้ provider vectorart'
      : 'VectorArt สร้างภาพ ไม่ได้สร้างข้อความ — งานข้อความใช้ provider tokenme');
  }
  if (!adapter.isConfigured(credentials)) return fail(503, 'PROVIDER_NOT_CONFIGURED', `ยังขาด ${adapter.requiredEnv.join(', ')}`);
  if (!adapter.contractVerified) return fail(503, 'PROVIDER_CONTRACT_UNVERIFIED', 'ต้องยืนยันสัญญา API และทดสอบกับบัญชีจริงก่อนเปิดใช้งาน');
  if (config.ai.dailyBudgetUsd === undefined || config.ai.estimatedCostUsd === undefined) {
    return fail(503, 'BUDGET_NOT_CONFIGURED', 'ต้องกำหนด AI_DAILY_BUDGET_USD และ AI_ESTIMATED_COST_USD ก่อนเปิดใช้งาน');
  }
  const estimate = Math.round(config.ai.estimatedCostUsd * estimateUnits * 10000) / 10000;
  const db = input.db;
  const existing = await db.from('generation_jobs').select('id,status,provider')
    .eq('owner_id', input.ownerId).eq('idempotency_key', key.data).maybeSingle();
  if (existing.error) return fail(502, 'DATABASE_UNAVAILABLE');
  if (existing.data) return {status: 200, body: {job: existing.data, replayed: true}};
  const spent = await spentTodayUsd(db, input.ownerId);
  if ('error' in spent) return fail(502, 'DATABASE_UNAVAILABLE');
  if (spent.spent + estimate > config.ai.dailyBudgetUsd) {
    return fail(402, 'BUDGET_EXCEEDED', `ใช้งานวันนี้ ${spent.spent.toFixed(4)} USD จากเพดาน ${config.ai.dailyBudgetUsd} USD`);
  }
  const inserted = await db.from('generation_jobs')
    .insert({owner_id: input.ownerId, project_id: projectId, provider, status: 'pending', idempotency_key: key.data})
    .select('id,status,provider').single();
  if (inserted.error) {
    if (inserted.error.code === '23505') return {status: 200, body: {replayed: true}};
    return fail(502, 'DATABASE_WRITE_FAILED');
  }
  return {config, estimate, adapter, credentials, job: inserted.data as Prepared['job']};
}

async function finishJob(input: GenerationInput, prepared: Prepared, call: ProviderCall, extra: (created: {output?: string}) => Record<string, unknown>): Promise<GenerationOutcome> {
  const db = input.db;
  try {
    const created = await prepared.adapter.createJob(call, prepared.credentials, input.fetchImpl);
    const updated = await db.from('generation_jobs').update({remote_id: created.remoteId, status: created.status, updated_at: new Date().toISOString()})
      .eq('id', prepared.job.id).eq('owner_id', input.ownerId).select('id,status,provider').maybeSingle();
    if (updated.error) return fail(502, 'DATABASE_WRITE_FAILED');
    // บันทึกยอดใช้จริงเพื่อให้เพดานรายวันมีผลกับคำขอถัดไป; ถ้าเขียนไม่ได้ให้แจ้งใน response ไม่ทำให้งานที่จ่ายไปแล้วหาย
    const usage = await db.from('usage_records').insert({
      owner_id: input.ownerId, job_id: prepared.job.id, units: created.units ?? call.count ?? 1,
      cost_usd: prepared.estimate, source: 'estimated',
    });
    return {status: 202, body: {
      job: {...prepared.job, status: created.status, remote_id: created.remoteId}, estimatedCostUsd: prepared.estimate,
      usageRecorded: !usage.error, ...extra(created),
    }};
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    await db.from('generation_jobs').update({status: 'failed', updated_at: new Date().toISOString()}).eq('id', prepared.job.id).eq('owner_id', input.ownerId);
    // ไม่ส่งข้อความจากผู้ให้บริการกลับไปตรง ๆ เพื่อกัน key/credential หลุดใน response
    return fail(error.status as ContentfulStatusCode, error.code, error.message);
  }
}

/** งานสร้างภาพ: ต้องเป็น provider ที่ capability = image (ปัจจุบันคือ VectorArt) */
export async function handleGeneration(input: GenerationInput): Promise<GenerationOutcome> {
  if (!readConfig(input.env).ai.enabled) return fail(503, 'AI_NOT_ENABLED', AI_DISABLED);
  const request = generationRequestSchema.safeParse(input.body);
  if (!request.success) return fail(400, 'INVALID_GENERATION_REQUEST');
  const prepared = await prepareJob(input, 'image', request.data.provider, request.data.projectId, request.data.count);
  if ('status' in prepared) return prepared;
  return finishJob(input, prepared, {prompt: request.data.prompt, count: request.data.count}, () => ({
    sizeCm: `${formatCm(request.data.widthCm)} × ${formatCm(request.data.heightCm)}`,
  }));
}

/** งานข้อความ: ต้องเป็น provider ที่ capability = text (ปัจจุบันคือ TokenMe) */
export async function handleTextCompletion(input: GenerationInput): Promise<GenerationOutcome> {
  if (!readConfig(input.env).ai.enabled) return fail(503, 'AI_NOT_ENABLED', AI_DISABLED);
  const request = textCompletionRequestSchema.safeParse(input.body);
  if (!request.success) return fail(400, 'INVALID_TEXT_REQUEST');
  const prepared = await prepareJob(input, 'text', request.data.provider, request.data.projectId, 1);
  if ('status' in prepared) return prepared;
  return finishJob(input, prepared, {prompt: request.data.prompt, maxTokens: request.data.maxTokens}, created => ({
    text: created.output ?? '',
  }));
}

/** สถานะที่ปลอดภัยต่อการเปิดเผย: มีแต่ boolean และชื่อตัวแปร ไม่มีค่าลับ */
export function capabilitiesReport(env: Record<string, unknown>) {
  const config = readConfig(env);
  return {
    ai: config.ai.enabled,
    providers: describeProviders(config),
    budget: {configured: config.ai.dailyBudgetUsd !== undefined && config.ai.estimatedCostUsd !== undefined, dailyBudgetUsd: config.ai.dailyBudgetUsd ?? null},
    discordAlerts: config.discordConfigured,
    cloudProjects: config.supabase.configured,
    missingEnv: config.missing,
    invalidEnv: config.invalid,
  };
}

/** ค่าใช้จ่ายที่ประเมินไว้ต่อหนึ่งงาน = AI_ESTIMATED_COST_USD × จำนวนภาพ */
export function estimateCostUsd(config: AppConfig, request: GenerationRequest): number | null {
  if (config.ai.estimatedCostUsd === undefined) return null;
  return Math.round(config.ai.estimatedCostUsd * request.count * 10000) / 10000;
}
