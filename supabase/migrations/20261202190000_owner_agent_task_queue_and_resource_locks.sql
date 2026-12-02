-- CASH ZONE OWNER agent queue: additive schema only.
-- Existing owner_agent_tasks rows and financial/user data are preserved.
alter table public.owner_agent_tasks
  add column if not exists task_key text,
  add column if not exists agent_id text,
  add column if not exists priority integer not null default 100,
  add column if not exists depends_on uuid[] not null default '{}'::uuid[],
  add column if not exists checkpoint text,
  add column if not exists input_schema_version text not null default 'v1',
  add column if not exists output_payload jsonb,
  add column if not exists error_code text,
  add column if not exists attempt_count integer not null default 0,
  add column if not exists max_attempts integer not null default 3,
  add column if not exists locked_by text,
  add column if not exists lock_expires_at timestamptz,
  add column if not exists started_at timestamptz,
  add column if not exists completed_at timestamptz;

-- Stable task references are unique per OWNER when supplied.
create unique index if not exists owner_agent_tasks_owner_task_key_uidx
  on public.owner_agent_tasks(owner_id, task_key)
  where task_key is not null;

create index if not exists owner_agent_tasks_queue_idx
  on public.owner_agent_tasks(owner_id, status, priority desc, created_at asc);

create index if not exists owner_agent_tasks_agent_status_idx
  on public.owner_agent_tasks(agent_id, status, created_at asc);

-- Resource-level leases prevent two workers from editing the same file,
-- migration, schema, environment or cloud resource simultaneously.
create table if not exists public.owner_agent_resource_locks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  resource_key text not null,
  task_id uuid not null references public.owner_agent_tasks(id) on delete cascade,
  locked_by text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint owner_agent_resource_locks_resource_nonempty
    check (length(btrim(resource_key)) between 1 and 500),
  constraint owner_agent_resource_locks_worker_nonempty
    check (length(btrim(locked_by)) between 1 and 120)
);

create unique index if not exists owner_agent_resource_locks_owner_resource_uidx
  on public.owner_agent_resource_locks(owner_id, resource_key);

create index if not exists owner_agent_resource_locks_expiry_idx
  on public.owner_agent_resource_locks(expires_at);

alter table public.owner_agent_resource_locks enable row level security;

-- Locks are server-managed only; clients cannot acquire or release them.
revoke all on public.owner_agent_resource_locks from anon, authenticated;
grant all on public.owner_agent_resource_locks to service_role;

comment on table public.owner_agent_resource_locks is
  'Server-managed expiring leases for OWNER agent resource collision prevention.';
comment on column public.owner_agent_tasks.task_key is
  'Stable idempotency/reference key for a planned agent task.';
comment on column public.owner_agent_tasks.depends_on is
  'Task UUIDs that must reach a verified terminal checkpoint before this task starts.';
comment on column public.owner_agent_tasks.checkpoint is
  'Latest verified orchestration checkpoint (for example CZ-TEST-005).';
