-- เตรียมท่อสร้างภาพ: เก็บ reference ของงานฝั่งผู้ให้บริการ และเปิดให้ Worker
-- (ใช้ JWT ของผู้ใช้ + RLS ไม่ใช้ service role) บันทึกงาน/ค่าใช้จ่ายของเจ้าของเองได้
-- ยังไม่มี order/limit ใดถูกเปิดใช้จริง เพราะ AI_ENABLED ยังเป็น false โดยค่าเริ่มต้น
begin;
alter table public.generation_jobs
  add column remote_id text,
  add column updated_at timestamptz not null default now(),
  add constraint generation_jobs_remote_uniq unique (provider, remote_id);
comment on column public.generation_jobs.remote_id is 'identifier ของงานที่ผู้ให้บริการคืนมา ใช้ติดตามสถานะ';
comment on column public.generation_jobs.updated_at is 'เวลาที่ Worker อัปเดตสถานะล่าสุด';

grant insert, update on public.generation_jobs to authenticated;
grant insert on public.usage_records to authenticated;

create policy jobs_insert on public.generation_jobs for insert to authenticated with check (
  owner_id = (select auth.uid()) and exists(
    select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid())
  )
);
create policy jobs_update on public.generation_jobs for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
-- บันทึกค่าใช้จ่ายได้เฉพาะงานของผู้ใช้เอง; ไม่มีสิทธิ์ update/delete เพื่อไม่ให้ย้อนแก้ยอดที่ใช้ไปแล้ว
create policy usage_insert on public.usage_records for insert to authenticated with check (
  owner_id = (select auth.uid()) and exists(
    select 1 from public.generation_jobs j where j.id = job_id and j.owner_id = (select auth.uid())
  )
);
commit;
