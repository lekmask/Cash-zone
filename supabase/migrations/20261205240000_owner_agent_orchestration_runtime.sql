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
    'EXECUTION_RETRIED', 'TASK_COMPLETED', 'TASK_FAILED', 'TASK_CANCELLED', 'TASK_REQUEUED',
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


-- Atomic OWNER task cancellation/requeue with an append-only event.
create or replace function public.owner_agent_owner_transition_task(
  p_owner_id uuid,
  p_actor_user_id uuid,
  p_task_id uuid,
  p_expected_status text,
  p_next_status text,
  p_source_device text default 'unknown'
)
returns table(id uuid, status text)
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_task_id uuid;
  v_device text;
  v_event_type text;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null or p_task_id is null then
    raise exception 'Missing OWNER task transition identity';
  end if;
  if not (
    (p_expected_status = 'REQUESTED' and p_next_status = 'CANCELLED')
    or (p_expected_status = 'FAILED' and p_next_status = 'REQUESTED')
  ) then
    raise exception 'Unsupported OWNER task transition' using errcode = '42501';
  end if;

  v_device := case when p_source_device in ('iphone-se', 'iphone-13')
    then p_source_device else 'unknown' end;
  v_event_type := case when p_next_status = 'CANCELLED'
    then 'TASK_CANCELLED' else 'TASK_REQUEUED' end;

  update public.owner_agent_tasks
  set status = p_next_status,
      updated_at = now(),
      result = case when p_next_status = 'REQUESTED' then null else result end,
      error_code = case when p_next_status = 'REQUESTED' then null else error_code end,
      attempt_count = case when p_next_status = 'REQUESTED' then 0 else attempt_count end,
      locked_by = case when p_next_status = 'REQUESTED' then null else locked_by end,
      lock_expires_at = case when p_next_status = 'REQUESTED' then null else lock_expires_at end,
      started_at = case when p_next_status = 'REQUESTED' then null else started_at end,
      completed_at = case when p_next_status = 'REQUESTED' then null else completed_at end
  where owner_agent_tasks.id = p_task_id
    and owner_agent_tasks.owner_id = p_owner_id
    and owner_agent_tasks.status = p_expected_status
  returning owner_agent_tasks.id into v_task_id;

  if v_task_id is null then
    if not exists (
      select 1 from public.owner_agent_tasks t
      where t.id = p_task_id and t.owner_id = p_owner_id
    ) then
      raise exception 'OWNER task not found' using errcode = 'P0002';
    end if;
    raise exception 'OWNER task status changed' using errcode = '40001';
  end if;

  insert into public.owner_agent_task_events (
    owner_id, task_id, event_type, actor_type, actor_key, source_device, details
  ) values (
    p_owner_id, v_task_id, v_event_type, 'OWNER',
    p_actor_user_id::text, v_device,
    jsonb_build_object('from_status', p_expected_status, 'to_status', p_next_status)
  );

  return query select v_task_id, p_next_status;
end
$function$;

revoke all on function public.owner_agent_owner_transition_task(uuid, uuid, uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.owner_agent_owner_transition_task(uuid, uuid, uuid, text, text, text)
  to service_role;
