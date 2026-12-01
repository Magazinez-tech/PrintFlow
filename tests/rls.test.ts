import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const db = new PGlite();
const alice = '11111111-1111-4111-8111-111111111111', bob = '22222222-2222-4222-8222-222222222222';
const project = '33333333-3333-4333-8333-333333333333';
const asset = '44444444-4444-4444-8444-444444444444';
beforeAll(async () => {
  await db.exec(`create role anon nologin; create role authenticated nologin;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid$$;
    grant usage on schema auth,public to authenticated,anon;
    grant execute on function auth.uid() to authenticated,anon;
    insert into auth.users values('${alice}'),('${bob}');`);
  await db.exec(readFileSync(new URL('../supabase/migrations/202612010001_foundation.sql', import.meta.url),'utf8'));
  // แถวเดิมที่เก็บขนาดเป็น px ต้องถูกแปลงเป็น cm โดย migration ที่สอง
  await db.exec(`insert into public.projects(id,owner_id,name,module,width,height) values('${project}','${alice}','Alice design','graphic',1080,1080);`);
  await db.exec(readFileSync(new URL('../supabase/migrations/202612010002_project_units_cm.sql', import.meta.url),'utf8'));
  await db.exec(readFileSync(new URL('../supabase/migrations/202612010003_generation_pipeline.sql', import.meta.url),'utf8'));
  await db.exec(`insert into public.assets(id,owner_id,project_id,object_key,content_type,size_bytes) values('${asset}','${alice}','${project}','${alice}/${project}/${asset}','image/png',100);`);
},30000);
afterAll(async () => {await db.close();});
async function asUser(id: string) {await db.exec(`reset role; set role authenticated; select set_config('request.jwt.claim.sub','${id}',false);`);}
describe('PostgreSQL migration and RLS', () => {
  it('lets an owner read their project and file metadata', async () => {
    await asUser(alice);
    expect((await db.query('select * from public.projects')).rows).toHaveLength(1);
    expect((await db.query('select * from public.assets')).rows).toHaveLength(1);
  });
  it('keeps sizes in centimetres and rejects sizes outside 1–100 cm', async () => {
    await asUser(alice);
    const row = (await db.query<{width: string; height: string; unit: string}>(`select width, height, unit from public.projects where id='${project}'`)).rows[0];
    expect(Number(row.width)).toBe(28.58);
    expect(Number(row.height)).toBe(28.58);
    expect(row.unit).toBe('cm');
    expect((await db.query(`select 1 from public.projects where width = 28.58 and height = 28.58`)).rows).toHaveLength(1);
    await expect(db.exec(`insert into public.projects(owner_id,name,module,width,height) values('${alice}','too big','graphic',500,20)`)).rejects.toThrow();
    await expect(db.exec(`insert into public.projects(owner_id,name,module,width,height,unit) values('${alice}','bad unit','graphic',10,10,'mm')`)).rejects.toThrow();
  });
  it('hides another user’s projects and assets and denies edits', async () => {
    await asUser(bob);
    expect((await db.query('select * from public.projects')).rows).toHaveLength(0);
    expect((await db.query('select * from public.assets')).rows).toHaveLength(0);
    expect((await db.query(`update public.projects set name='hijacked' where id='${project}' returning id`)).rows).toHaveLength(0);
  });
  it('rejects inserts with forged ownership and transfers of ownership', async () => {
    await asUser(bob);
    await expect(db.exec(`insert into public.projects(owner_id,name,module,width,height) values('${alice}','forged','graphic',100,100)`)).rejects.toThrow();
    await asUser(alice);
    await expect(db.exec(`update public.projects set owner_id='${bob}' where id='${project}'`)).rejects.toThrow();
  });
  it('rejects cross-owner asset references even when caller claims own ownership', async () => {
    await asUser(bob);
    const id='55555555-5555-4555-8555-555555555555';
    await expect(db.exec(`insert into public.assets(id,owner_id,project_id,object_key,content_type,size_bytes) values('${id}','${bob}','${project}','${bob}/${project}/${id}','image/png',100)`)).rejects.toThrow();
  });
  it('denies user access to health state and usage writes', async () => {
    await asUser(alice);
    await expect(db.query('select * from public.system_health')).rejects.toThrow();
    await expect(db.exec('delete from public.usage_records')).rejects.toThrow();
    await expect(db.exec('delete from public.assets')).rejects.toThrow();
  });
  it('prevents orphaned files when deleting a project with assets', async () => {
    await asUser(alice);
    await expect(db.exec(`delete from public.projects where id='${project}'`)).rejects.toThrow();
  });
  it('denies anonymous database access', async () => {
    await db.exec('reset role; set role anon;');
    await expect(db.query('select * from public.projects')).rejects.toThrow();
  });
  it('lets an owner record their own generation job and blocks duplicate or cross-owner jobs', async () => {
    await asUser(alice);
    const job = '88888888-8888-4888-8888-888888888888', idem = '99999999-9999-4999-8999-999999999999';
    await db.exec(`insert into public.generation_jobs(id,owner_id,project_id,provider,idempotency_key) values('${job}','${alice}','${project}','vectorart','${idem}')`);
    await db.exec(`update public.generation_jobs set status='succeeded', remote_id='remote-1', updated_at=now() where id='${job}'`);
    await db.exec(`insert into public.usage_records(owner_id,job_id,units,cost_usd,source) values('${alice}','${job}',1,0.05,'estimated')`);
    expect((await db.query(`select status, remote_id from public.generation_jobs where id='${job}'`)).rows).toHaveLength(1);
    await expect(db.exec(`insert into public.generation_jobs(owner_id,project_id,provider,idempotency_key) values('${alice}','${project}','vectorart','${idem}')`)).rejects.toThrow();
    await asUser(bob);
    expect((await db.query('select * from public.generation_jobs')).rows).toHaveLength(0);
    expect((await db.query('select * from public.usage_records')).rows).toHaveLength(0);
    expect((await db.query(`update public.generation_jobs set status='failed' where id='${job}' returning id`)).rows).toHaveLength(0);
    await expect(db.exec(`insert into public.generation_jobs(owner_id,project_id,provider,idempotency_key) values('${bob}','${project}','vectorart','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')`)).rejects.toThrow();
    await expect(db.exec(`insert into public.usage_records(owner_id,job_id,units,source) values('${alice}','${job}',1,'estimated')`)).rejects.toThrow();
  });

});
