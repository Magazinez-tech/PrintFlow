import { afterEach, describe, expect, it, vi } from 'vitest';
import { app, type Bindings } from '../apps/worker/src';
import { readConfig } from '../apps/worker/src/config';
import { estimateCostUsd } from '../apps/worker/src/generations';
import { generationRequestSchema, idempotencyKeySchema } from '@printflow/shared';

const owner = '11111111-1111-4111-8111-111111111111';
const projectId = '33333333-3333-4333-8333-333333333333';
const jobId = '66666666-6666-4666-8666-666666666666';
const idem = '77777777-7777-4777-8777-777777777777';
const user = {id: owner, aud: 'authenticated', role: 'authenticated', email: 'user@example.test'};
const r2 = {put: vi.fn(), get: vi.fn(), delete: vi.fn()};
const baseEnv = {ALLOWED_ORIGIN: 'https://studio.example', SUPABASE_URL: 'https://test.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'public-test', ASSETS: r2};
const aiEnv = {
  ...baseEnv, AI_ENABLED: 'true', AI_DAILY_BUDGET_USD: '1', AI_ESTIMATED_COST_USD: '0.05',
  VECTORART_API_KEY: 'vectorart-secret-key', VECTORART_BASE_URL: 'https://vectorart.test',
  TOKENME_API_KEY: 'tokenme-secret-key', TOKENME_BASE_URL: 'https://tokenme.test',
};
const asEnv = (value: Record<string, unknown>) => value as unknown as Bindings;
const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json'}});
const request = {
  projectId, provider: 'vectorart', prompt: 'โลโก้ร้านกาแฟไทย', widthCm: 10, heightCm: 10, count: 1,
};
afterEach(() => {vi.unstubAllGlobals(); vi.clearAllMocks();});

type Routes = {existingJob?: unknown; usage?: unknown; insertError?: {code?: string; status?: number}; provider?: () => Response; updated?: unknown};
/** จำลอง Supabase REST/Auth และผู้ให้บริการ โดยแยกตาม URL + method */
function stubNetwork(routes: Routes = {}) {
  const providerCalls: {url: string; init?: RequestInit}[] = [];
  const fetcher = vi.fn(async (input: string | Request, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('/auth/v1/user')) return respond(user);
    if (url.startsWith('https://vectorart.test') || url.startsWith('https://tokenme.test')) {
      providerCalls.push({url, init});
      if (url.startsWith('https://tokenme.test')) {
        return routes.provider ? routes.provider() : respond({id: 'chatcmpl-test-1', object: 'chat.completion', choices: [{message: {role: 'assistant', content: 'สวัสดีครับ'}}], usage: {prompt_tokens: 11, completion_tokens: 5, total_tokens: 16}});
      }
      return routes.provider ? routes.provider() : respond({identifier: 'remote-abc'});
    }
    if (url.includes('/rest/v1/generation_jobs')) {
      const method = init?.method ?? 'GET';
      if (method === 'POST') return routes.insertError ? respond({message: 'duplicate key', code: routes.insertError.code}, routes.insertError.status ?? 400) : respond({id: jobId, status: 'pending', provider: 'vectorart'}, 201);
      if (method === 'PATCH') return respond(routes.updated ?? {id: jobId, status: 'pending', provider: 'vectorart'});
      return respond(routes.existingJob ?? null);
    }
    if (url.includes('/rest/v1/usage_records')) return respond(routes.usage ?? []);
    return respond(null);
  });
  vi.stubGlobal('fetch', fetcher);
  return {fetcher, providerCalls};
}
const post = (env: Record<string, unknown>, headers: Record<string, string> = {}, body: unknown = request) =>
  app.request('/api/generations', {method: 'POST', headers: {Authorization: 'Bearer verified-test', 'Content-Type': 'application/json', ...headers}, body: JSON.stringify(body)}, asEnv(env));


describe('Paid generation stays disabled until every gate passes', () => {
  it('fails closed with AI_ENABLED unset and never contacts a provider', async () => {
    const {providerCalls} = stubNetwork();
    const response = await post(baseEnv, {'Idempotency-Key': idem});
    expect(response.status).toBe(503);
    expect((await response.json()).error).toBe('AI_NOT_ENABLED');
    expect(providerCalls).toHaveLength(0);
  });
  it('treats empty environment values as not configured', () => {
    const config = readConfig({ALLOWED_ORIGIN: 'https://studio.example', AI_ENABLED: '', AI_DAILY_BUDGET_USD: '', VECTORART_API_KEY: ''});
    expect([config.ai.enabled, config.ai.dailyBudgetUsd, config.ai.providers.vectorart.apiKey]).toEqual([false, undefined, undefined]);
    expect(config.invalid).toEqual([]);
  });
  it('keeps configuration when ALLOWED_ORIGIN lists several origins', () => {
    const config = readConfig({...baseEnv, ALLOWED_ORIGIN: 'http://127.0.0.1:5173, https://www.printflow.bid'});
    expect(config.supabase.configured).toBe(true);
    expect(config.allowedOrigins).toEqual(['http://127.0.0.1:5173', 'https://www.printflow.bid']);
    expect(config.invalid).toEqual([]);
  });
  it('reports one malformed variable without discarding the others', () => {
    const config = readConfig({...aiEnv, SUPABASE_URL: 'not-a-url', ALLOWED_ORIGIN: 'ftp://legacy.example,https://studio.example'});
    expect(config.supabase.configured).toBe(false);
    expect(config.ai.enabled).toBe(true);
    expect(config.ai.providers.vectorart.apiKey).toBe('vectorart-secret-key');
    expect(config.allowedOrigins).toEqual(['https://studio.example']);
    expect(config.invalid).toEqual(['SUPABASE_URL', 'ALLOWED_ORIGIN']);
  });
  it('refuses when the provider credential is missing', async () => {
    const {providerCalls} = stubNetwork();
    const response = await post({...aiEnv, VECTORART_API_KEY: ''}, {'Idempotency-Key': idem});
    expect(response.status).toBe(503);
    expect((await response.json()).error).toBe('PROVIDER_NOT_CONFIGURED');
    expect(providerCalls).toHaveLength(0);
  });
  it('refuses to send image jobs to the text-only provider', async () => {
    const {providerCalls} = stubNetwork();
    const response = await post(aiEnv, {'Idempotency-Key': idem}, {...request, provider: 'tokenme'});
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe('PROVIDER_UNSUPPORTED_TASK');
    expect(providerCalls).toHaveLength(0);
  });
  it('requires a UUID Idempotency-Key before any write', async () => {
    const {fetcher} = stubNetwork();
    expect((await post(aiEnv)).status).toBe(400);
    expect((await (await post(aiEnv, {'Idempotency-Key': 'not-a-uuid'})).json()).error).toBe('IDEMPOTENCY_KEY_REQUIRED');
    expect(fetcher.mock.calls.some(([input]) => String(input).includes('/rest/v1/generation_jobs'))).toBe(false);
  });
  it('rejects an invalid request body', async () => {
    const {providerCalls} = stubNetwork();
    expect((await post(aiEnv, {'Idempotency-Key': idem}, {...request, prompt: 'x'})).status).toBe(400);
    expect((await post(aiEnv, {'Idempotency-Key': idem}, {...request, widthCm: 500})).status).toBe(400);
    expect(providerCalls).toHaveLength(0);
  });
  it('refuses when no daily budget is configured', async () => {
    const {providerCalls} = stubNetwork();
    const response = await post({...aiEnv, AI_DAILY_BUDGET_USD: ''}, {'Idempotency-Key': idem});
    expect(response.status).toBe(503);
    expect((await response.json()).error).toBe('BUDGET_NOT_CONFIGURED');
    expect(providerCalls).toHaveLength(0);
  });
  it('blocks a request that would exceed the daily budget', async () => {
    const {providerCalls} = stubNetwork({usage: [{cost_usd: '0.98'}]});
    const response = await post(aiEnv, {'Idempotency-Key': idem});
    expect(response.status).toBe(402);
    expect((await response.json()).error).toBe('BUDGET_EXCEEDED');
    expect(providerCalls).toHaveLength(0);
  });

describe('Provider calls, idempotency and secret hygiene', () => {
  it('creates one job, calls the provider with a Bearer key and never echoes the secret', async () => {
    const {providerCalls} = stubNetwork();
    const response = await post(aiEnv, {'Idempotency-Key': idem});
    expect(response.status).toBe(202);
    const body = await response.text();
    expect(body).not.toContain('vectorart-secret-key');
    expect(body).not.toContain('tokenme-secret-key');
    expect(JSON.parse(body)).toMatchObject({job: {id: jobId, status: 'pending', remote_id: 'remote-abc'}, sizeCm: '10 × 10'});
    expect(providerCalls).toHaveLength(1);
    expect(providerCalls[0].url).toBe('https://vectorart.test/api/image/create');
    expect((providerCalls[0].init?.headers as Record<string, string>).Authorization).toBe('Bearer vectorart-secret-key');
    expect(providerCalls[0].init?.body).toBe(JSON.stringify({prompt: request.prompt}));
  });
  it('replays a stored job for a repeated Idempotency-Key without charging again', async () => {
    const {providerCalls, fetcher} = stubNetwork({existingJob: {id: jobId, status: 'pending', provider: 'vectorart'}});
    const response = await post(aiEnv, {'Idempotency-Key': idem});
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({replayed: true, job: {id: jobId}});
    expect(providerCalls).toHaveLength(0);
    expect(fetcher.mock.calls.some(([input]) => String(input).includes('/rest/v1/usage_records'))).toBe(false);
  });
  it('treats a duplicate insert race as a replay', async () => {
    const {providerCalls} = stubNetwork({insertError: {code: '23505', status: 409}});
    const response = await post(aiEnv, {'Idempotency-Key': idem});
    expect(response.status).toBe(200);
    expect((await response.json()).replayed).toBe(true);
    expect(providerCalls).toHaveLength(0);
  });
  it('maps provider failures to 502 and stores the failed status', async () => {
    const {fetcher} = stubNetwork({provider: () => respond({error: 'boom'}, 500)});
    const response = await post(aiEnv, {'Idempotency-Key': idem});
    expect(response.status).toBe(502);
    const body = await response.json();
    expect(body.error).toBe('PROVIDER_UNAVAILABLE');
    expect(JSON.stringify(body)).not.toContain('vectorart-secret-key');
    const patch = fetcher.mock.calls.find(([input, init]) => String(input).includes('/rest/v1/generation_jobs') && init?.method === 'PATCH');
    expect(String(patch?.[1]?.body)).toContain('failed');
  });
  it('reports readiness and missing variable names without any secret value', async () => {
    const response = await app.request('/capabilities', {}, asEnv({...baseEnv, AI_ENABLED: 'true'}));
    const text = await response.text();
    expect(text).not.toContain('public-test');
    expect(JSON.parse(text)).toMatchObject({
      ai: true,
      providers: {
        tokenme: {configured: false, contractVerified: true, capability: 'text'},
        vectorart: {configured: false, contractVerified: true, capability: 'image'},
      },
      budget: {configured: false, dailyBudgetUsd: null},
      missingEnv: expect.arrayContaining(['VECTORART_API_KEY', 'AI_DAILY_BUDGET_USD']),
    });
  });
  it('keeps cloud projects available when ALLOWED_ORIGIN is a production origin list', async () => {
    const response = await app.request('/capabilities', {}, asEnv({...baseEnv, ALLOWED_ORIGIN: 'http://127.0.0.1:5173,https://www.printflow.bid'}));
    expect(JSON.parse(await response.text())).toMatchObject({cloudProjects: true, invalidEnv: []});
  });
});

describe('Generation request contract', () => {
  it('accepts 1–100 cm sizes and defaults count to one', () => {
    const parsed = generationRequestSchema.parse({projectId, provider: 'vectorart', prompt: 'นามบัตร', widthCm: 9, heightCm: 5.4});
    expect(parsed.count).toBe(1);
    expect(generationRequestSchema.safeParse({projectId, provider: 'dalle', prompt: 'นามบัตร', widthCm: 9, heightCm: 5.4}).success).toBe(false);
    expect(generationRequestSchema.safeParse({projectId, provider: 'vectorart', prompt: 'นามบัตร', widthCm: 120, heightCm: 5.4}).success).toBe(false);
    expect(generationRequestSchema.safeParse({projectId, provider: 'vectorart', prompt: 'นามบัตร', widthCm: 9, heightCm: 5.4, count: 9}).success).toBe(false);
  });
  it('estimates cost per image and rejects non-UUID idempotency keys', () => {
    const config = readConfig({...aiEnv});
    expect(estimateCostUsd(config, {projectId, provider: 'vectorart', prompt: 'โลโก้', widthCm: 10, heightCm: 10, count: 3})).toBe(0.15);
    expect(estimateCostUsd(readConfig(baseEnv), {projectId, provider: 'vectorart', prompt: 'โลโก้', widthCm: 10, heightCm: 10, count: 1})).toBeNull();
    expect(idempotencyKeySchema.safeParse('not-a-uuid').success).toBe(false);
    expect(idempotencyKeySchema.safeParse(idem).success).toBe(true);
  });
});

describe('TokenMe text completions (contract verified 1 Dec 2026)', () => {
  const textEnv = {...aiEnv, VECTORART_API_KEY: '', VECTORART_BASE_URL: ''};
  const textBody = {projectId, provider: 'tokenme', prompt: 'เขียนสโลแกนร้านกาแฟ 1 บรรทัด', maxTokens: 32};
  const postText = (env: Record<string, unknown> = textEnv, body: unknown = textBody, key = idem) =>
    app.request('/api/text/completions', {method: 'POST', headers: {Authorization: 'Bearer verified-test', 'Content-Type': 'application/json', ...(key ? {'Idempotency-Key': key} : {})}, body: JSON.stringify(body)}, asEnv(env));

  it('calls /v1/chat/completions with the verified model and returns the text', async () => {
    const {providerCalls, fetcher} = stubNetwork();
    const response = await postText();
    expect(response.status).toBe(202);
    const body = await response.json() as Record<string, unknown>;
    expect(body).toMatchObject({text: 'สวัสดีครับ', usageRecorded: true, job: {remote_id: 'chatcmpl-test-1', status: 'succeeded'}});
    expect(JSON.stringify(body)).not.toContain('tokenme-secret-key');
    expect(providerCalls).toHaveLength(1);
    expect(providerCalls[0].url).toBe('https://tokenme.test/v1/chat/completions');
    const sent = JSON.parse(String(providerCalls[0].init?.body));
    expect(sent).toMatchObject({model: 'deepseek-ai/deepseek-v4.1-flash-1017', max_tokens: 32, messages: [{role: 'user', content: textBody.prompt}]});
    expect(fetcher.mock.calls.some(([input, init]) => String(input).includes('/rest/v1/usage_records') && init?.method === 'POST')).toBe(true);
  });
  it('refuses image providers for text jobs and requires an idempotency key', async () => {
    const {providerCalls} = stubNetwork();
    expect((await postText(textEnv, {...textBody, provider: 'vectorart'})).status).toBe(400);
    expect((await postText(textEnv, textBody, '')).status).toBe(400);
    expect(providerCalls).toHaveLength(0);
  });
  it('rejects prompts above the model input limit', async () => {
    const {providerCalls} = stubNetwork();
    expect((await postText(textEnv, {...textBody, prompt: 'ก'.repeat(8001)})).status).toBe(400);
    expect((await postText(textEnv, {...textBody, maxTokens: 4096})).status).toBe(400);
    expect(providerCalls).toHaveLength(0);
  });
  it('maps a rejected credential to 502 without leaking the key', async () => {
    stubNetwork({provider: () => respond({error: {message: 'invalid api key', type: 'invalid_request_error'}}, 401)});
    const response = await postText();
    expect(response.status).toBe(502);
    const body = await response.text();
    expect(body).not.toContain('tokenme-secret-key');
    expect(JSON.parse(body).error).toBe('PROVIDER_UNAVAILABLE');
  });
});

});
