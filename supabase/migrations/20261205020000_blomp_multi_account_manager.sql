-- Supabase Vault is used only for server-side encrypted storage credentials and keys.
create schema if not exists vault;
create extension if not exists supabase_vault with schema vault;

-- CASH ZONE Blomp multi-account manager.
-- Credentials are encrypted by Supabase Vault; only service_role can call the wrappers.
-- Account metadata is private and can be accessed only through authenticated OWNER Edge Functions.

create table if not exists public.memory_storage_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  label text not null check (char_length(label) between 2 and 100),
  provider text not null default 'blomp_s3' check (provider = 'blomp_s3'),
  bucket text not null check (bucket ~ '^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$'),
  endpoint text not null default 'https://storage.blomp.com'
    check (endpoint = 'https://storage.blomp.com'),
  region text not null default 'us-east-1' check (region = 'us-east-1'),
  vault_secret_id uuid,
  status text not null default 'PENDING'
    check (status in ('PENDING','ACTIVE','DISABLED','ERROR')),
  last_verified_at timestamptz,
  roundtrip_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint memory_storage_accounts_active_secret_check
    check (status <> 'ACTIVE' or vault_secret_id is not null),
  unique (owner_id, label),
  unique (owner_id, id)
);
create index if not exists memory_storage_accounts_owner_created_idx
  on public.memory_storage_accounts(owner_id, created_at desc);
alter table public.memory_storage_accounts enable row level security;
revoke all on table public.memory_storage_accounts from public, anon, authenticated;
grant all on table public.memory_storage_accounts to service_role;

create table if not exists public.memory_storage_routes (
  owner_id uuid not null references auth.users(id) on delete cascade,
  namespace text not null check (namespace in ('IA_MEMORY','BACKUP','DEVELOPMENT','AGENTS_IA','OWNER','DATA_ARCHIVES')),
  storage_account_id uuid not null,
  is_primary boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, namespace, storage_account_id),
  foreign key (owner_id, storage_account_id)
    references public.memory_storage_accounts(owner_id, id) on delete restrict
);
create unique index if not exists memory_storage_routes_one_primary_idx
  on public.memory_storage_routes(owner_id, namespace) where is_primary;
create index if not exists memory_storage_routes_account_idx
  on public.memory_storage_routes(owner_id, storage_account_id);
alter table public.memory_storage_routes enable row level security;
revoke all on table public.memory_storage_routes from public, anon, authenticated;
grant all on table public.memory_storage_routes to service_role;

create table if not exists public.memory_storage_accounts_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_account_id uuid,
  action text not null check (action in ('ACCOUNT_ADD','ACCOUNT_TEST','ACCOUNT_DISABLE','ROUTE_SET','WRITE_POLICY')),
  outcome text not null check (outcome in ('SUCCESS','FAILURE')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists memory_storage_accounts_audit_owner_created_idx
  on public.memory_storage_accounts_audit(owner_id, created_at desc);
alter table public.memory_storage_accounts_audit enable row level security;
revoke all on table public.memory_storage_accounts_audit from public, anon, authenticated;
grant all on table public.memory_storage_accounts_audit to service_role;

alter table public.memory_storage_objects
  add column if not exists namespace text not null default 'OWNER';
alter table public.memory_storage_objects
  add column if not exists storage_account_id uuid;
alter table public.ai_memory_records
  add column if not exists storage_account_id uuid;
alter table public.memory_storage_audit
  add column if not exists storage_account_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'memory_storage_objects_namespace_check'
      and conrelid = 'public.memory_storage_objects'::regclass
  ) then
    alter table public.memory_storage_objects
      add constraint memory_storage_objects_namespace_check
      check (namespace in ('IA_MEMORY','BACKUP','DEVELOPMENT','AGENTS_IA','OWNER','DATA_ARCHIVES'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'memory_storage_objects_account_owner_fkey'
      and conrelid = 'public.memory_storage_objects'::regclass
  ) then
    alter table public.memory_storage_objects
      add constraint memory_storage_objects_account_owner_fkey
      foreign key (owner_id, storage_account_id)
      references public.memory_storage_accounts(owner_id, id) on delete restrict;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'ai_memory_records_account_owner_fkey'
      and conrelid = 'public.ai_memory_records'::regclass
  ) then
    alter table public.ai_memory_records
      add constraint ai_memory_records_account_owner_fkey
      foreign key (owner_id, storage_account_id)
      references public.memory_storage_accounts(owner_id, id) on delete restrict;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'memory_storage_audit_account_owner_fkey'
      and conrelid = 'public.memory_storage_audit'::regclass
  ) then
    alter table public.memory_storage_audit
      add constraint memory_storage_audit_account_owner_fkey
      foreign key (owner_id, storage_account_id)
      references public.memory_storage_accounts(owner_id, id) on delete restrict;
  end if;
end
$$;

create index if not exists memory_storage_objects_account_created_idx
  on public.memory_storage_objects(owner_id, storage_account_id, created_at desc);
create index if not exists ai_memory_records_account_agent_idx
  on public.ai_memory_records(owner_id, storage_account_id, agent_key, updated_at desc);


create table if not exists public.memory_storage_settings (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  writes_enabled boolean not null default false,
  ai_memory_writes_enabled boolean not null default false,
  roundtrip_verified_at timestamptz,
  roundtrip_verified_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint memory_storage_ai_requires_file_writes_check
    check (not ai_memory_writes_enabled or writes_enabled)
);
alter table public.memory_storage_settings enable row level security;
revoke all on table public.memory_storage_settings from public, anon, authenticated;
grant all on table public.memory_storage_settings to service_role;

create or replace function public.owner_store_blomp_secret(
  p_secret text,
  p_name text,
  p_description text
)
returns uuid
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_secret is null or length(p_secret) < 20 or length(p_secret) > 4096 then
    raise exception 'Invalid storage credential payload';
  end if;
  return vault.create_secret(p_secret, p_name, p_description, null);
end
$function$;
revoke all on function public.owner_store_blomp_secret(text,text,text) from public, anon, authenticated;
grant execute on function public.owner_store_blomp_secret(text,text,text) to service_role;

create or replace function public.owner_read_blomp_secret(p_secret_id uuid)
returns text
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $function$
declare
  v_secret text;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where id = p_secret_id;
  if v_secret is null then
    raise exception 'Storage credential not found';
  end if;
  return v_secret;
end
$function$;
revoke all on function public.owner_read_blomp_secret(uuid) from public, anon, authenticated;
grant execute on function public.owner_read_blomp_secret(uuid) to service_role;

create or replace function public.owner_set_blomp_storage_route(
  p_owner_id uuid,
  p_namespace text,
  p_storage_account_id uuid
)
returns void
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_namespace not in ('IA_MEMORY','BACKUP','DEVELOPMENT','AGENTS_IA','OWNER','DATA_ARCHIVES') then
    raise exception 'Invalid storage namespace';
  end if;
  if not exists (
    select 1 from public.memory_storage_accounts
    where owner_id = p_owner_id
      and id = p_storage_account_id
      and status = 'ACTIVE'
      and vault_secret_id is not null
  ) then
    raise exception 'Active storage account not found';
  end if;
  update public.memory_storage_routes
    set is_primary = false, updated_at = now()
    where owner_id = p_owner_id and namespace = p_namespace and is_primary;
  insert into public.memory_storage_routes(owner_id, namespace, storage_account_id, is_primary)
    values(p_owner_id, p_namespace, p_storage_account_id, true)
  on conflict (owner_id, namespace, storage_account_id)
  do update set is_primary = true, updated_at = now();
end
$function$;
revoke all on function public.owner_set_blomp_storage_route(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.owner_set_blomp_storage_route(uuid,text,uuid) to service_role;
