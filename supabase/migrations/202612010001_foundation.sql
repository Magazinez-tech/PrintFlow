begin;
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id),
  name text not null check (char_length(trim(name)) between 1 and 100),
  module text not null check (module in ('graphic','vinyl','mockup','marketing')),
  status text not null default 'draft' check (status in ('draft','in_progress','completed')),
  width integer not null check (width between 100 and 4000),
  height integer not null check (height between 100 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,owner_id)
);
create index projects_owner_updated_idx on public.projects(owner_id,updated_at desc);
create function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;
create trigger projects_touch before update on public.projects for each row execute function public.touch_updated_at();

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  owner_id uuid not null references auth.users(id),
  object_key text not null unique,
  content_type text not null check (content_type in ('image/png','image/jpeg')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  created_at timestamptz not null default now(),
  foreign key(project_id,owner_id) references public.projects(id,owner_id) on delete restrict,
  check (object_key = owner_id::text || '/' || project_id::text || '/' || id::text)
);
create index assets_project_idx on public.assets(project_id,owner_id);
create table public.generation_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id),
  project_id uuid not null,
  provider text not null check (provider in ('tokenme','vectorart')),
  status text not null default 'pending' check (status in ('pending','running','succeeded','failed','unknown')),
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  unique(id,owner_id),
  unique(owner_id,idempotency_key),
  foreign key(project_id,owner_id) references public.projects(id,owner_id)
);
create index generation_jobs_owner_idx on public.generation_jobs(owner_id);
create table public.usage_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id),
  job_id uuid not null,
  units numeric not null check (units >= 0),
  cost_usd numeric check (cost_usd >= 0),
  source text not null check (source in ('estimated','provider_reported')),
  created_at timestamptz not null default now(),
  foreign key(job_id,owner_id) references public.generation_jobs(id,owner_id)
);
create index usage_records_owner_idx on public.usage_records(owner_id);
create table public.system_health (
  id integer primary key check (id = 1),
  last_success_at timestamptz,
  last_alert_at timestamptz
);
insert into public.system_health(id) values(1);

alter table public.projects enable row level security;
alter table public.assets enable row level security;
alter table public.generation_jobs enable row level security;
alter table public.usage_records enable row level security;
alter table public.system_health enable row level security;

revoke all on public.projects,public.assets,public.generation_jobs,public.usage_records,public.system_health from anon,authenticated;
grant select,insert,update,delete on public.projects to authenticated;
grant select,insert on public.assets to authenticated;
grant select on public.generation_jobs,public.usage_records to authenticated;

create policy projects_select on public.projects for select to authenticated using (owner_id = (select auth.uid()));
create policy projects_insert on public.projects for insert to authenticated with check (owner_id = (select auth.uid()));
create policy projects_update on public.projects for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy projects_delete on public.projects for delete to authenticated using (owner_id = (select auth.uid()));
create policy assets_select on public.assets for select to authenticated using (owner_id = (select auth.uid()));
create policy assets_insert on public.assets for insert to authenticated with check (
  owner_id = (select auth.uid()) and exists(select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
);
create policy jobs_read on public.generation_jobs for select to authenticated using (owner_id = (select auth.uid()));
create policy usage_read on public.usage_records for select to authenticated using (owner_id = (select auth.uid()));
-- No user-facing policies or grants on system_health. No privileged key in the API.
-- Asset deletion and cross-store cleanup need a reconciled workflow before granting delete.
commit;
