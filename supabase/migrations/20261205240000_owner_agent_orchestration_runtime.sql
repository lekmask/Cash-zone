-- CASH ZONE server-side orchestration: append-only operational audit trail.
-- Additive only. Existing task rows and all user/financial data remain untouched.
alter table public.owner_agent_tasks
  add column if not exists source_device text not null default 'unknown',
  add column if not exists requested_by uuid references auth.users(id) on delete set null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'owner_agent_tasks_source_device_check'
      and conrelid = 'public.owner_agent_tasks'::regclass
  ) then
    alter table public.owner_agent_tasks
      add constraint owner_agent_tasks_source_device_check
      check (source_device in ('iphone-se', 'iphone-13', 'unknown'));
  end if;
end $$;

create table if not exists public.owner_agent_task_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid references public.owner_agent_tasks(id) on delete set null,
  request_id uuid,
  event_type text not null check (event_type in (
    'ORDER_RECEIVED', 'ORDER_DEDUPLICATED', 'TASK_CLAIMED',
    'AGENT_SELECTED', 'AGENT_BLOCKED', 'EXECUTION_STARTED', 'AGENT_EXECUTION_COMPLETED',
    'EXECUTION_RETRIED', 'TASK_COMPLETED', 'TASK_FAILED',
    'RESULT_DELIVERED'
  )),
  actor_type text not null check (actor_type in ('OWNER', 'FOREMAN', 'AI_AGENT', 'CLASSIC_AGENT', 'WORKER', 'SYSTEM')),
  actor_key text,
  source_device text not null default 'unknown'
    check (source_device in ('iphone-se', 'iphone-13', 'unknown')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists owner_agent_task_events_owner_created_idx
  on public.owner_agent_task_events(owner_id, created_at desc);
create index if not exists owner_agent_task_events_task_created_idx
  on public.owner_agent_task_events(task_id, created_at asc);
create index if not exists owner_agent_task_events_request_idx
  on public.owner_agent_task_events(owner_id, request_id)
  where request_id is not null;

alter table public.owner_agent_task_events enable row level security;
revoke all on table public.owner_agent_task_events from public, anon, authenticated;
grant select, insert on table public.owner_agent_task_events to service_role;

create table if not exists public.owner_agent_runtime_runs (
  invocation_id uuid primary key,
  scheduled_at timestamptz not null,
  status text not null default 'STARTED'
    check (status in ('STARTED', 'NO_TASK', 'COMPLETED', 'FAILED')),
  task_id uuid references public.owner_agent_tasks(id) on delete set null,
  error_code text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists owner_agent_runtime_runs_created_idx
  on public.owner_agent_runtime_runs(created_at desc);
alter table public.owner_agent_runtime_runs enable row level security;
revoke all on table public.owner_agent_runtime_runs from public, anon, authenticated;
grant select, insert, update on table public.owner_agent_runtime_runs to service_role;

comment on table public.owner_agent_task_events is
  'Private append-only event journal for OWNER command intake, dispatch, execution and reporting. Service role only.';
comment on table public.owner_agent_runtime_runs is
  'Idempotency ledger for signed server-side agent runtime invocations. Service role only.';
