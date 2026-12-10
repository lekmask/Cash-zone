-- Persistent idempotency ledger for the signed OWNER scheduler.
-- Additive only: does not modify existing tasks, users, wallets, balances or transactions.

create table if not exists public.owner_agent_scheduler_runs (
  invocation_id uuid primary key,
  scheduled_at timestamptz not null,
  status text not null default 'STARTED'
    check (status in ('STARTED', 'NO_TASK', 'COMPLETED', 'FAILED')),
  task_id uuid references public.owner_agent_tasks(id) on delete set null,
  error_code text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists owner_agent_scheduler_runs_created_at_idx
  on public.owner_agent_scheduler_runs (created_at desc);

alter table public.owner_agent_scheduler_runs enable row level security;

revoke all on table public.owner_agent_scheduler_runs from public, anon, authenticated;
grant select, insert, update on table public.owner_agent_scheduler_runs to service_role;

comment on table public.owner_agent_scheduler_runs is
  'Private idempotency ledger for signed server-side OWNER scheduler invocations. Service role only; contains no user financial data.';
