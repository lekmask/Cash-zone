-- CASH ZONE Memory Cloud: metadata only; object bytes remain in external storage.
-- Provider credentials are NEVER stored in these tables.
-- The Edge Function is the only supported access path; clients receive no direct table grants.
create table if not exists public.memory_storage_objects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  space text not null check (space in ('OWNER','IA_ASSISTANT','IA_AGENT','SHARED')),
  provider text not null default 'blomp_s3' check (provider = 'blomp_s3'),
  object_key text not null,
  label text not null,
  content_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0 check (size_bytes between 0 and 4194304),
  checksum_sha256 text,
  version_number integer not null default 1 check (version_number > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint memory_storage_objects_key_format_check
    check (object_key ~ '^(owner|ia_assistant|ia_agent|shared)/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}/[A-Za-z0-9][A-Za-z0-9._-]{0,127}(/[A-Za-z0-9][A-Za-z0-9._-]{0,127})*$'),
  constraint memory_storage_objects_key_namespace_check check (
    (space = 'OWNER' and object_key like 'owner/%')
    or (space = 'IA_ASSISTANT' and object_key like 'ia_assistant/%')
    or (space = 'IA_AGENT' and object_key like 'ia_agent/%')
    or (space = 'SHARED' and object_key like 'shared/%')
  ),
  unique(owner_id, provider, object_key)
);
create index if not exists memory_storage_objects_owner_created_idx
  on public.memory_storage_objects(owner_id, created_at desc);
create index if not exists memory_storage_objects_space_idx
  on public.memory_storage_objects(owner_id, space, created_at desc);
alter table public.memory_storage_objects enable row level security;
drop policy if exists memory_storage_objects_owner_select on public.memory_storage_objects;
drop policy if exists memory_storage_objects_no_client_write on public.memory_storage_objects;
revoke all on table public.memory_storage_objects from public, anon, authenticated;
grant all on table public.memory_storage_objects to service_role;

create table if not exists public.memory_storage_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('UPLOAD','DOWNLOAD','DELETE','BACKUP','RESTORE','SYNC')),
  provider text not null check (provider = 'blomp_s3'),
  object_key text check (
    object_key is null
    or object_key ~ '^(owner|ia_assistant|ia_agent|shared)/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}/[A-Za-z0-9][A-Za-z0-9._-]{0,127}(/[A-Za-z0-9][A-Za-z0-9._-]{0,127})*$'
  ),
  outcome text not null check (outcome in ('SUCCESS','FAILURE')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists memory_storage_audit_owner_created_idx
  on public.memory_storage_audit(owner_id, created_at desc);
alter table public.memory_storage_audit enable row level security;
drop policy if exists memory_storage_audit_owner_select on public.memory_storage_audit;
drop policy if exists memory_storage_audit_no_client_write on public.memory_storage_audit;
revoke all on table public.memory_storage_audit from public, anon, authenticated;
grant all on table public.memory_storage_audit to service_role;
