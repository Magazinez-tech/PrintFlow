import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { bodyLimit } from 'hono/body-limit';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { detectRaster, MAX_UPLOAD_BYTES, projectInputSchema, projectPatchSchema } from '@printflow/shared';
import { readConfig } from './config';
import { capabilitiesReport, handleGeneration, handleTextCompletion } from './generations';

export type Bindings = {
  SUPABASE_URL?: string; SUPABASE_PUBLISHABLE_KEY?: string; ALLOWED_ORIGIN: string; ASSETS: R2Bucket;
  /** ค่าลับของผู้ให้บริการ: ตั้งผ่าน .dev.vars (local) หรือ wrangler secret put (cloud) */
  AI_ENABLED?: string; AI_DAILY_BUDGET_USD?: string; AI_ESTIMATED_COST_USD?: string;
  TOKENME_API_KEY?: string; TOKENME_BASE_URL?: string; VECTORART_API_KEY?: string; VECTORART_BASE_URL?: string;
  DISCORD_WEBHOOK_URL?: string;
};
type Env = {Bindings: Bindings; Variables: {db: SupabaseClient; userId: string}};
export const app = new Hono<Env>();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
app.use('*', secureHeaders());
app.use('*', (c,next) => {
  const {allowedOrigins} = readConfig(c.env);
  return cors({
    origin: origin => (allowedOrigins.includes(origin) ? origin : undefined),
    allowMethods: ['GET','POST','PATCH','OPTIONS'], allowHeaders: ['Authorization','Content-Type','Idempotency-Key'], maxAge: 600,
  })(c,next);
});
app.use('*', async (c,next) => {c.header('Cache-Control','no-store'); await next();});
app.get('/health', c => c.json({status: 'ok', service: 'printflow-api', scope: 'worker-only'}));
app.get('/capabilities', c => c.json({...capabilitiesReport(c.env), tracing: false, uploads: ['image/png','image/jpeg']}));

app.use('/api/*', async (c,next) => {
  const config = readConfig(c.env);
  if (!config.supabase.configured) return c.json({error: 'BACKEND_NOT_CONFIGURED'}, 503);
  const token = c.req.header('Authorization')?.match(/^Bearer ([^\s]+)$/)?.[1];
  if (!token) return c.json({error: 'UNAUTHORIZED'},401);
  const db = createClient(config.supabase.url!, config.supabase.publishableKey!, {
    auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false},
    global: {headers: {Authorization: `Bearer ${token}`}, fetch: (input,init) => fetch(input, {...init, signal: AbortSignal.timeout(8000)})},
  });
  const {data, error} = await db.auth.getUser(token);
  if (error || !data.user) return c.json({error:'UNAUTHORIZED'},401);
  c.set('db',db); c.set('userId',data.user.id); await next();
});
app.get('/api/projects', async c => {
  const {data,error} = await c.get('db').from('projects').select('*').eq('owner_id',c.get('userId')).order('updated_at',{ascending:false}).limit(100);
  if (error) return c.json({error:'DATABASE_UNAVAILABLE'},502);
  return c.json({projects:data});
});
app.post('/api/projects', bodyLimit({maxSize:4096}), async c => {
  const input = projectInputSchema.safeParse(await c.req.json().catch(() => null));
  if (!input.success) return c.json({error:'INVALID_PROJECT'},400);
  const {data,error} = await c.get('db').from('projects').insert({...input.data,owner_id:c.get('userId')}).select().single();
  if (error) return c.json({error:'DATABASE_WRITE_FAILED'},502);
  return c.json({project:data},201);
});
app.patch('/api/projects/:id', bodyLimit({maxSize:4096}), async c => {
  if (!uuid.test(c.req.param('id'))) return c.json({error:'INVALID_ID'},400);
  const input = projectPatchSchema.safeParse(await c.req.json().catch(() => null));
  if (!input.success) return c.json({error:'INVALID_PROJECT'},400);
  const {data,error} = await c.get('db').from('projects').update(input.data).eq('id',c.req.param('id')).eq('owner_id',c.get('userId')).select().maybeSingle();
  if (error) return c.json({error:'DATABASE_WRITE_FAILED'},502);
  if (!data) return c.json({error:'NOT_FOUND'},404);
  return c.json({project:data});
});
app.post('/api/projects/:id/assets', bodyLimit({maxSize:MAX_UPLOAD_BYTES}), async c => {
  const projectId = c.req.param('id'); if (!uuid.test(projectId)) return c.json({error:'INVALID_ID'},400);
  const db = c.get('db'), ownerId = c.get('userId');
  const {data:project,error:projectError} = await db.from('projects').select('id').eq('id',projectId).eq('owner_id',ownerId).maybeSingle();
  if (projectError) return c.json({error:'DATABASE_UNAVAILABLE'},502);
  if (!project) return c.json({error:'NOT_FOUND'},404);
  const contentType = c.req.header('Content-Type')?.split(';')[0];
  if (!['image/png','image/jpeg'].includes(contentType || '')) return c.json({error:'UNSUPPORTED_FILE_TYPE'},415);
  const bytes = await c.req.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > MAX_UPLOAD_BYTES) return c.json({error:'INVALID_FILE_SIZE'},413);
  if (detectRaster(new Uint8Array(bytes)) !== contentType) return c.json({error:'FILE_SIGNATURE_MISMATCH'},415);
  const id = crypto.randomUUID(), key = `${ownerId}/${projectId}/${id}`;
  await c.env.ASSETS.put(key,bytes,{httpMetadata:{contentType}});
  const {data,error} = await db.from('assets').insert({id,owner_id:ownerId,project_id:projectId,object_key:key,content_type:contentType,size_bytes:bytes.byteLength}).select().single();
  if (error) {await c.env.ASSETS.delete(key); return c.json({error:'DATABASE_WRITE_FAILED'},502);}
  return c.json({asset:data},201);
});
app.get('/api/assets/:id', async c => {
  if (!uuid.test(c.req.param('id'))) return c.json({error:'INVALID_ID'},400);
  const {data:asset,error} = await c.get('db').from('assets').select('id,project_id,content_type').eq('id',c.req.param('id')).eq('owner_id',c.get('userId')).maybeSingle();
  if (error) return c.json({error:'DATABASE_UNAVAILABLE'},502);
  if (!asset) return c.json({error:'NOT_FOUND'},404);
  // Derive the private key from verified ownership; never trust client-supplied paths.
  const object = await c.env.ASSETS.get(`${c.get('userId')}/${asset.project_id}/${asset.id}`);
  if (!object) return c.json({error:'NOT_FOUND'},404);
  c.header('Content-Type',asset.content_type); c.header('X-Content-Type-Options','nosniff');
  c.header('Content-Disposition',`attachment; filename="${asset.id}.${asset.content_type === 'image/png' ? 'png' : 'jpg'}"`);
  return c.body(object.body);
});
app.post('/api/generations', bodyLimit({maxSize:8192}), async c => {
  const outcome = await handleGeneration({
    env: c.env as unknown as Record<string, unknown>, db: c.get('db'), ownerId: c.get('userId'),
    idempotencyKey: c.req.header('Idempotency-Key'), body: await c.req.json().catch(() => null),
  });
  return c.json(outcome.body, outcome.status);
});
app.post('/api/text/completions', bodyLimit({maxSize:32768}), async c => {
  const outcome = await handleTextCompletion({
    env: c.env as unknown as Record<string, unknown>, db: c.get('db'), ownerId: c.get('userId'),
    idempotencyKey: c.req.header('Idempotency-Key'), body: await c.req.json().catch(() => null),
  });
  return c.json(outcome.body, outcome.status);
});
app.onError((_error,c) => c.json({error:'INTERNAL_ERROR'},500));
export default {fetch:app.fetch};
