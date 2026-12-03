-- Durable AI memory index. Memory payloads live in Blomp S3; Supabase stores metadata only.
create table if not exists public.ai_memory_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  agent_key text not null check (agent_key ~ '^[A-Za-z0-9._:-]{1,100}$'),
  scope text not null default 'PRIVATE' check (scope in ('PRIVATE','SHARED')),
  memory_type text not null default 'fact' check (memory_type in ('fact','preference','decision','task_summary','knowledge','instruction')),
  title text not null check (char_length(title) between 1 and 180),
  summary text not null default '' check (char_length(summary) <= 1200),
  tags text[] not null default '{}',
  object_key text not null unique,
  content_bytes integer not null check (content_bytes between 1 and 65536),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ai_memory_owner_agent_updated_idx
  on public.ai_memory_records(owner_id, agent_key, updated_at desc);
create index if not exists ai_memory_owner_scope_updated_idx
  on public.ai_memory_records(owner_id, scope, updated_at desc);
alter table public.ai_memory_records enable row level security;
revoke all on public.ai_memory_records from public, anon, authenticated;
grant all on public.ai_memory_records to service_role;

create table if not exists public.ai_memory_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  agent_key text not null,
  memory_id uuid,
  event_type text not null check (event_type in ('READ','WRITE','DELETE','DENIED')),
  outcome text not null check (outcome in ('SUCCESS','DENIED','FAILURE')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ai_memory_audit_owner_created_idx
  on public.ai_memory_audit(owner_id, created_at desc);
alter table public.ai_memory_audit enable row level security;
revoke all on public.ai_memory_audit from public, anon, authenticated;
grant all on public.ai_memory_audit to service_role;
