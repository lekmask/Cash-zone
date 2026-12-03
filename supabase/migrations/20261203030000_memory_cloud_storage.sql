-- CASH ZONE Memory Cloud: metadata only; object bytes remain in external storage.
-- Provider credentials are NEVER stored in these tables.
create table if not exists public.memory_storage_objects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  space text not null check (space in ('OWNER','IA_ASSISTANT','IA_AGENT','SHARED')),
  provider text not null default 'blomp_s3' check (provider in ('blomp_s3','ftp_sftp')),
  object_key text not null,
  label text not null,
  content_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  checksum_sha256 text,
  version_number integer not null default 1 check (version_number > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, provider, object_key)
);
create index if not exists memory_storage_objects_owner_created_idx
  on public.memory_storage_objects(owner_id, created_at desc);
create index if not exists memory_storage_objects_space_idx
  on public.memory_storage_objects(owner_id, space, created_at desc);
alter table public.memory_storage_objects enable row level security;
drop policy if exists memory_storage_objects_owner_select on public.memory_storage_objects;
create policy memory_storage_objects_owner_select on public.memory_storage_objects
  for select to authenticated using (owner_id = auth.uid() or public.is_owner());
-- Writes are intentionally service-role-only through the authenticated memory-cloud Edge Function.
drop policy if exists memory_storage_objects_no_client_write on public.memory_storage_objects;
create policy memory_storage_objects_no_client_write on public.memory_storage_objects
  for all to authenticated using (false) with check (false);

create table if not exists public.memory_storage_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('UPLOAD','DOWNLOAD','DELETE','BACKUP','RESTORE','SYNC')),
  provider text not null,
  object_key text,
  outcome text not null check (outcome in ('SUCCESS','FAILURE')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists memory_storage_audit_owner_created_idx
  on public.memory_storage_audit(owner_id, created_at desc);
alter table public.memory_storage_audit enable row level security;
drop policy if exists memory_storage_audit_owner_select on public.memory_storage_audit;
create policy memory_storage_audit_owner_select on public.memory_storage_audit
  for select to authenticated using (owner_id = auth.uid() or public.is_owner());
drop policy if exists memory_storage_audit_no_client_write on public.memory_storage_audit;
create policy memory_storage_audit_no_client_write on public.memory_storage_audit
  for all to authenticated using (false) with check (false);
