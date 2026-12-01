import { describe, expect, it, vi, afterEach } from 'vitest';
import { app, type Bindings } from '../apps/worker/src';
import { backupSchema, cmToPx, detectRaster, formatCm, projectInputSchema } from '@printflow/shared';

const owner = '11111111-1111-4111-8111-111111111111';
const otherProject = '22222222-2222-4222-8222-222222222222';
const env = {ALLOWED_ORIGIN:'https://studio.example', SUPABASE_URL:'https://test.supabase.co', SUPABASE_PUBLISHABLE_KEY:'public-test', ASSETS:{put:vi.fn(),get:vi.fn(),delete:vi.fn()}} as unknown as Bindings;
const user = {id:owner, aud:'authenticated', role:'authenticated', email:'user@example.test'};
const auth = {Authorization:'Bearer verified-test'};
afterEach(() => {vi.unstubAllGlobals(); vi.clearAllMocks();});

describe('Worker authorization boundary', () => {
  it('reports liveness without pretending database health', async () => {
    const response = await app.request('/health',{},env);
    expect(await response.json()).toEqual({status:'ok',service:'printflow-api',scope:'worker-only'});
  });
  it('fails closed when credentials are missing', async () => {
    const response = await app.request('/api/projects',{}, {ALLOWED_ORIGIN:'https://studio.example'});
    expect(response.status).toBe(503);
  });
  it('rejects unauthenticated reads and uploads without touching R2', async () => {
    const fetcher = vi.fn(); vi.stubGlobal('fetch',fetcher);
    expect((await app.request('/api/projects',{},env)).status).toBe(401);
    expect((await app.request(`/api/projects/${otherProject}/assets`,{method:'POST'},env)).status).toBe(401);
    expect(fetcher).not.toHaveBeenCalled(); expect(env.ASSETS.put).not.toHaveBeenCalled();
  });
  it('checks the token against Auth; never accepts a supplied identity', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({message:'invalid JWT'}),{status:401})));
    expect((await app.request('/api/projects',{headers:{Authorization:'Bearer forged'}},env)).status).toBe(401);
  });
  it('does not read private objects for inaccessible asset metadata', async () => {
    vi.stubGlobal('fetch',vi.fn(async (input: string | Request) => new Response(JSON.stringify(String(input).includes('/auth/v1/user') ? user : []),{headers:{'Content-Type':'application/json'}})));
    expect((await app.request(`/api/assets/${otherProject}`,{headers:auth},env)).status).toBe(404);
    expect(env.ASSETS.get).not.toHaveBeenCalled();
  });
  it('denies uploading into another user’s project before storage writes', async () => {
    const fetcher = vi.fn(async (input: string | Request) => new Response(JSON.stringify(String(input).includes('/auth/v1/user') ? user : []),{headers:{'Content-Type':'application/json'}}));
    vi.stubGlobal('fetch',fetcher);
    expect((await app.request(`/api/projects/${otherProject}/assets`,{method:'POST',headers:{...auth,'Content-Type':'image/png'},body:new Uint8Array([137,80,78,71,13,10,26,10])},env)).status).toBe(404);
    expect(env.ASSETS.put).not.toHaveBeenCalled();
    expect(fetcher.mock.calls.some(([input]) => String(input).includes(`owner_id=eq.${owner}`))).toBe(true);
  });
  it('rejects SVGs and disguised files even for the project owner', async () => {
    vi.stubGlobal('fetch',vi.fn(async (input: string | Request) => new Response(JSON.stringify(String(input).includes('/auth/v1/user') ? user : {id:otherProject}),{headers:{'Content-Type':'application/json'}})));
    for (const type of ['image/svg+xml','image/png']) {
      const response = await app.request(`/api/projects/${otherProject}/assets`,{method:'POST',headers:{...auth,'Content-Type':type},body:'<svg onload="alert(1)"/>'},env);
      expect(response.status).toBe(415);
    }
    expect(env.ASSETS.put).not.toHaveBeenCalled();
  });
  it('keeps paid generation disabled without contacting a provider', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify(user),{headers:{'Content-Type':'application/json'}})); vi.stubGlobal('fetch',fetcher);
    expect((await app.request('/api/generations',{method:'POST',headers:auth},env)).status).toBe(503);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('writes valid uploads under the verified user and project path', async () => {
    vi.stubGlobal('fetch',vi.fn(async (input: string | Request, init?: RequestInit) => {
      if (String(input).includes('/auth/v1/user')) return new Response(JSON.stringify(user));
      if (String(input).includes('/rest/v1/projects')) return new Response(JSON.stringify({id:otherProject}));
      return new Response(String(init?.body),{headers:{'Content-Type':'application/json'}});
    }));
    const response = await app.request(`/api/projects/${otherProject}/assets`,{method:'POST',headers:{...auth,'Content-Type':'image/png'},body:new Uint8Array([137,80,78,71,13,10,26,10])},env);
    expect(response.status).toBe(201);
    expect(env.ASSETS.put).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`^${owner}/${otherProject}/`)),expect.any(ArrayBuffer),{httpMetadata:{contentType:'image/png'}});
  });
  it('compensates the R2 write when metadata insert fails', async () => {
    vi.stubGlobal('fetch',vi.fn(async (input: string | Request) => {
      if (String(input).includes('/auth/v1/user')) return new Response(JSON.stringify(user));
      if (String(input).includes('/rest/v1/projects')) return new Response(JSON.stringify({id:otherProject}));
      return new Response(JSON.stringify({message:'database constraint'}),{status:400});
    }));
    const response = await app.request(`/api/projects/${otherProject}/assets`,{method:'POST',headers:{...auth,'Content-Type':'image/png'},body:new Uint8Array([137,80,78,71,13,10,26,10])},env);
    expect(response.status).toBe(502);
    expect(env.ASSETS.delete).toHaveBeenCalledWith(vi.mocked(env.ASSETS.put).mock.calls[0][0]);
  });
  it('downloads an owned asset using a derived key and attachment headers', async () => {
    vi.stubGlobal('fetch',vi.fn(async (input: string | Request) => new Response(JSON.stringify(String(input).includes('/auth/v1/user') ? user : {id:otherProject,project_id:otherProject,content_type:'image/png',object_key:'someone-elses-file'}))));
    vi.mocked(env.ASSETS.get).mockResolvedValueOnce({body:new Response('image-bytes').body} as R2ObjectBody);
    const response = await app.request(`/api/assets/${otherProject}`,{headers:auth},env);
    expect(response.status).toBe(200);
    expect(env.ASSETS.get).toHaveBeenCalledWith(`${owner}/${otherProject}/${otherProject}`);
    expect(response.headers.get('Content-Disposition')).toContain('attachment;');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.text()).toBe('image-bytes');
  });
  it('does not allow arbitrary browser origins', async () => {
    const response = await app.request('/health',{headers:{Origin:'https://evil.example'}},env);
    expect(response.headers.get('Access-Control-Allow-Origin')).not.toBe('https://evil.example');
  });
  it('allows every configured origin and ignores malformed entries', async () => {
    const multi = {...env, ALLOWED_ORIGIN:'http://127.0.0.1:5173, https://www.printflow.bid , not-a-url'} as unknown as Bindings;
    for (const origin of ['http://127.0.0.1:5173','https://www.printflow.bid']) {
      const response = await app.request('/health',{headers:{Origin:origin}},multi);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin);
    }
    expect((await app.request('/health',{headers:{Origin:'https://printflow.bid'}},multi)).headers.get('Access-Control-Allow-Origin')).toBeNull();
  });
});
describe('Document and upload constraints', () => {
  it('uses centimetres as the project unit for every size', () => {
    const parsed = projectInputSchema.safeParse({name:'A4',module:'graphic',width:21,height:29.7});
    expect(parsed.success && [parsed.data.width, parsed.data.height]).toEqual([21,29.7]);
    expect(projectInputSchema.safeParse({name:' ',module:'graphic',width:1080,height:1080}).success).toBe(false);
    expect(projectInputSchema.safeParse({name:'Test',module:'graphic',width:120,height:20}).success).toBe(false);
    expect(projectInputSchema.safeParse({name:'Test',module:'graphic',width:0.5,height:20}).success).toBe(false);
    expect(projectInputSchema.safeParse({name:'ปัดเศษ',module:'graphic',width:10.004,height:10}).success && projectInputSchema.parse({name:'ปัดเศษ',module:'graphic',width:10.004,height:10}).width).toBe(10);
    expect([cmToPx(1),cmToPx(10),cmToPx(29.7),formatCm(9.5),formatCm(10)]).toEqual([38,378,1123,'9.5','10']);
  });
  it('does not accept arbitrary Fabric JSON, SVG, or remote image objects as a backup', () => {
    expect(backupSchema.safeParse({objects:[{type:'image',src:'https://evil.example'}]}).success).toBe(false);
    expect(backupSchema.safeParse({format:'printflow-project',version:2}).success).toBe(false);
  });
  it('identifies only supported raster signatures', () => {
    expect(detectRaster(new Uint8Array([137,80,78,71,13,10,26,10]))).toBe('image/png');
    expect(detectRaster(new Uint8Array([255,216,255,224]))).toBe('image/jpeg');
    expect(detectRaster(new TextEncoder().encode('<svg/>'))).toBeNull();
  });
});
