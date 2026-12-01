import type { JobStatus, ProviderName } from '@printflow/shared';
import { DEFAULT_TOKENME_MODEL, type AppConfig, type ProviderCredentials } from './config';

/**
 * Adapter ของผู้ให้บริการสร้างภาพ
 * ยังไม่เปิดใช้งานจริงใน milestone นี้: ทุกคำขอต้องผ่าน AI_ENABLED + credential + contractVerified + budget ก่อน
 */
export type ProviderErrorCode = 'PROVIDER_NOT_CONFIGURED' | 'PROVIDER_CONTRACT_UNVERIFIED' | 'PROVIDER_UNAVAILABLE' | 'PROVIDER_TIMEOUT';
export class ProviderError extends Error {
  readonly code: ProviderErrorCode;
  readonly status: number;
  constructor(code: ProviderErrorCode, message: string, status = 503) {
    super(message);
    this.name = 'ProviderError';
    this.code = code;
    this.status = status;
  }
}

export type ProviderJob = {remoteId: string; status: JobStatus; output?: string; units?: number};
export type ProviderHealth = {status: JobStatus; assetUrl?: string; units?: number; costUsd?: number};
/** อินพุตกลางของผู้ให้บริการ: adapters ที่ไม่ใช้ field ใดจะเพิกเฉย */
export type ProviderCall = {prompt: string; count?: number; maxTokens?: number};
export type ProviderCapability = 'image' | 'text';
export type ProviderAdapter = {
  readonly name: ProviderName;
  /** ประเภทงานที่ผู้ให้บริการรายนี้ทำได้จริง — ใช้กันไม่ให้ส่งงานภาพไปยัง LLM */
  readonly capability: ProviderCapability;
  /** true เฉพาะเมื่อ endpoint/รูปแบบ response ยืนยันจากเอกสารสาธารณะและทดสอบกับบัญชีจริงแล้ว */
  readonly contractVerified: boolean;
  readonly requiredEnv: readonly string[];
  isConfigured(credentials: ProviderCredentials): boolean;
  createJob(input: ProviderCall, credentials: ProviderCredentials, fetchImpl?: typeof fetch): Promise<ProviderJob>;
  getJob?(remoteId: string, credentials: ProviderCredentials, fetchImpl?: typeof fetch): Promise<ProviderHealth>;
};

const TIMEOUT_MS = 8000;
const bearer = (apiKey: string) => ({Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json'});

async function callProvider(fetchImpl: typeof fetch, url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetchImpl(url, {...init, signal: AbortSignal.timeout(TIMEOUT_MS)});
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    if (name === 'TimeoutError' || name === 'AbortError') throw new ProviderError('PROVIDER_TIMEOUT', 'คำขอไปผู้ให้บริการหมดเวลา', 504);
    throw new ProviderError('PROVIDER_UNAVAILABLE', 'ติดต่อผู้ให้บริการไม่สำเร็จ', 502);
  }
}


/** เอกสารสาธารณะระบุ POST /api/image/create → identifier และ POST /api/image/status */
export const vectorArtAdapter: ProviderAdapter = {
  name: 'vectorart',
  capability: 'image',
  contractVerified: true,
  requiredEnv: ['VECTORART_API_KEY', 'VECTORART_BASE_URL'],
  isConfigured: credentials => Boolean(credentials.apiKey && credentials.baseUrl),
  async createJob(input, credentials, fetchImpl = fetch) {
    if (!credentials.apiKey || !credentials.baseUrl) throw new ProviderError('PROVIDER_NOT_CONFIGURED', 'ยังไม่ได้ตั้งค่า VectorArt credential');
    // ส่งเฉพาะ prompt ที่ยืนยันได้ ห้ามเดา field ขนาด/โมเดลก่อนตรวจ contract จริง
    const response = await callProvider(fetchImpl, `${credentials.baseUrl.replace(/\/$/, '')}/api/image/create`, {
      method: 'POST', headers: bearer(credentials.apiKey), body: JSON.stringify({prompt: input.prompt}),
    });
    if (!response.ok) throw new ProviderError('PROVIDER_UNAVAILABLE', `ผู้ให้บริการตอบสถานะ ${response.status}`, 502);
    const payload = await response.json().catch(() => null) as {identifier?: unknown; id?: unknown} | null;
    const remoteId = typeof payload?.identifier === 'string' ? payload.identifier : typeof payload?.id === 'string' ? payload.id : null;
    if (!remoteId) throw new ProviderError('PROVIDER_UNAVAILABLE', 'ผู้ให้บริการไม่คืน identifier', 502);
    return {remoteId, status: 'pending'};
  },
};

/**
 * TokenMe เป็น OpenAI-compatible gateway สำหรับข้อความ/ภาพเข้า/OCR/TTS ไม่มี image generation
 * ยืนยันด้วย key ทดสอบเมื่อ 1 ธันวาคม 2026:
 * - GET  {base}/v1/models → 200 (deepseek-v4.1-flash-1017, qwen3.8-27b, paxa-ocr, paxa-tts)
 * - POST {base}/v1/chat/completions → 200 พร้อม usage.prompt_tokens/completion_tokens
 * - POST {base}/v1/images/generations → 404 (ไม่มี endpoint สร้างภาพ)
 */
export const tokenMeAdapter: ProviderAdapter = {
  name: 'tokenme',
  capability: 'text',
  contractVerified: true,
  requiredEnv: ['TOKENME_API_KEY', 'TOKENME_BASE_URL'],
  isConfigured: credentials => Boolean(credentials.apiKey && credentials.baseUrl),
  async createJob(input, credentials, fetchImpl = fetch) {
    if (!credentials.apiKey || !credentials.baseUrl) throw new ProviderError('PROVIDER_NOT_CONFIGURED', 'ยังไม่ได้ตั้งค่า TokenMe credential');
    const response = await callProvider(fetchImpl, `${credentials.baseUrl.replace(/\/$/, '')}/v1/chat/completions`, {
      method: 'POST', headers: bearer(credentials.apiKey),
      body: JSON.stringify({model: credentials.model ?? DEFAULT_TOKENME_MODEL, messages: [{role: 'user', content: input.prompt}], max_tokens: input.maxTokens ?? 512}),
    });
    if (response.status === 401 || response.status === 403) throw new ProviderError('PROVIDER_UNAVAILABLE', 'credential ของผู้ให้บริการไม่ถูกต้อง', 502);
    if (!response.ok) throw new ProviderError('PROVIDER_UNAVAILABLE', `ผู้ให้บริการตอบสถานะ ${response.status}`, 502);
    const payload = await response.json().catch(() => null) as {id?: unknown; choices?: {message?: {content?: unknown}}[]; usage?: {total_tokens?: unknown}} | null;
    const remoteId = typeof payload?.id === 'string' ? payload.id : null;
    if (!remoteId) throw new ProviderError('PROVIDER_UNAVAILABLE', 'ผู้ให้บริการไม่คืน id ของคำตอบ', 502);
    const content = payload?.choices?.[0]?.message?.content;
    const total = payload?.usage?.total_tokens;
    return {
      remoteId, status: 'succeeded',
      output: typeof content === 'string' ? content : '',
      units: typeof total === 'number' ? total : undefined,
    };
  },
};

const adapters: Record<ProviderName, ProviderAdapter> = {tokenme: tokenMeAdapter, vectorart: vectorArtAdapter};
export const getProvider = (name: ProviderName): ProviderAdapter => adapters[name];

export type ProviderStatusReport = {configured: boolean; contractVerified: boolean; capability: ProviderCapability; missing: string[]};
export function describeProviders(config: AppConfig): Record<ProviderName, ProviderStatusReport> {
  const report = (adapter: ProviderAdapter): ProviderStatusReport => {
    const credentials = config.ai.providers[adapter.name];
    const present: Record<string, boolean> = {
      TOKENME_API_KEY: Boolean(config.ai.providers.tokenme.apiKey), TOKENME_BASE_URL: Boolean(config.ai.providers.tokenme.baseUrl),
      VECTORART_API_KEY: Boolean(config.ai.providers.vectorart.apiKey), VECTORART_BASE_URL: Boolean(config.ai.providers.vectorart.baseUrl),
    };
    return {
      configured: adapter.isConfigured(credentials),
      contractVerified: adapter.contractVerified,
      capability: adapter.capability,
      missing: adapter.requiredEnv.filter(name => !present[name]),
    };
  };
  return {tokenme: report(tokenMeAdapter), vectorart: report(vectorArtAdapter)};
}
