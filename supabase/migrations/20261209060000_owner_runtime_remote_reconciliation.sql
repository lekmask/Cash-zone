-- CASH ZONE: post-production-history reconciliation for OWNER orchestration.
-- Additive and idempotent. This migration intentionally follows remote version
-- 20261206000122; the older branch-only migrations cannot be replayed remotely.
-- No user, wallet, balance, transaction, withdrawal, or production queue rows are changed.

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
    'AGENT_SELECTED', 'AGENT_BLOCKED', 'EXECUTION_STARTED',
    'AGENT_EXECUTION_COMPLETED', 'EXECUTION_RETRIED',
    'TASK_COMPLETED', 'TASK_FAILED', 'TASK_CANCELLED',
    'TASK_REQUEUED', 'RESULT_DELIVERED'
  )),
  actor_type text not null check (actor_type in ('OWNER', 'FOREMAN', 'AI_AGENT', 'CLASSIC_AGENT', 'WORKER', 'SYSTEM')),
  actor_key text,
  source_device text not null default 'unknown'
    check (source_device in ('iphone-se', 'iphone-13', 'unknown')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Upgrade an earlier partial copy safely, without dropping any existing events.
alter table public.owner_agent_task_events
  drop constraint if exists owner_agent_task_events_event_type_check;
alter table public.owner_agent_task_events
  add constraint owner_agent_task_events_event_type_check
  check (event_type in (
    'ORDER_RECEIVED', 'ORDER_DEDUPLICATED', 'TASK_CLAIMED',
    'AGENT_SELECTED', 'AGENT_BLOCKED', 'EXECUTION_STARTED',
    'AGENT_EXECUTION_COMPLETED', 'EXECUTION_RETRIED',
    'TASK_COMPLETED', 'TASK_FAILED', 'TASK_CANCELLED',
    'TASK_REQUEUED', 'RESULT_DELIVERED'
  ));

create index if not exists owner_agent_task_events_owner_created_idx
  on public.owner_agent_task_events(owner_id, created_at desc);
create index if not exists owner_agent_task_events_task_created_idx
  on public.owner_agent_task_events(task_id, created_at asc);
create index if not exists owner_agent_task_events_request_idx
  on public.owner_agent_task_events(owner_id, request_id)
  where request_id is not null;

alter table public.owner_agent_task_events enable row level security;
revoke all on table public.owner_agent_task_events from public, anon, authenticated, service_role;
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
revoke all on table public.owner_agent_runtime_runs from public, anon, authenticated, service_role;
grant select, insert, update on table public.owner_agent_runtime_runs to service_role;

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
  on public.owner_agent_scheduler_runs(created_at desc);
alter table public.owner_agent_scheduler_runs enable row level security;
revoke all on table public.owner_agent_scheduler_runs from public, anon, authenticated, service_role;
grant select, insert, update on table public.owner_agent_scheduler_runs to service_role;

create or replace function public.owner_agent_owner_transition_task(
  p_owner_id uuid,
  p_actor_user_id uuid,
  p_task_id uuid,
  p_expected_status text,
  p_next_status text,
  p_source_device text default 'unknown'
)
returns table (
  id uuid, title text, prompt text, category text, status text,
  result text, error_code text, created_at timestamptz, updated_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_task public.owner_agent_tasks%rowtype;
  v_event text;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null or p_task_id is null then
    raise exception 'Task transition identifiers are required' using errcode = '22023';
  end if;
  if not exists (
    select 1
    from public.owner_account_members m
    join public.profiles p on p.id = m.member_user_id
    where m.owner_id = p_owner_id
      and m.member_user_id = p_actor_user_id
      and p.role = 'OWNER'
  ) then
    raise exception 'OWNER actor is not a member of this workspace' using errcode = '42501';
  end if;
  if p_source_device is null or p_source_device not in ('iphone-se', 'iphone-13', 'unknown') then
    raise exception 'Invalid source device' using errcode = '22023';
  end if;
  if not (
    (p_expected_status = 'REQUESTED' and p_next_status = 'CANCELLED')
    or (p_expected_status = 'FAILED' and p_next_status = 'REQUESTED')
  ) then
    raise exception 'Task transition not allowed' using errcode = '22023';
  end if;

  select * into v_task
  from public.owner_agent_tasks
  where owner_id = p_owner_id and owner_agent_tasks.id = p_task_id
  for update;
  if not found then
    raise exception 'Task not found' using errcode = 'P0002';
  end if;
  if v_task.status is distinct from p_expected_status then
    raise exception 'Task status changed; refresh before retrying' using errcode = '40001';
  end if;

  update public.owner_agent_tasks
  set status = p_next_status, updated_at = now()
  where owner_agent_tasks.id = v_task.id
  returning * into v_task;

  v_event := case when p_next_status = 'CANCELLED' then 'TASK_CANCELLED' else 'TASK_REQUEUED' end;
  insert into public.owner_agent_task_events(
    owner_id, task_id, request_id, event_type, actor_type, actor_key, source_device, details
  ) values (
    p_owner_id, v_task.id,
    case when v_task.task_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      then v_task.task_key::uuid else null end,
    v_event, 'OWNER', p_actor_user_id::text, p_source_device,
    jsonb_build_object('from_status', p_expected_status, 'to_status', p_next_status)
  );

  return query select v_task.id, v_task.title, v_task.prompt, v_task.category,
    v_task.status, v_task.result, v_task.error_code, v_task.created_at, v_task.updated_at;
end
$function$;

create or replace function public.owner_agent_owner_submit_task(
  p_owner_id uuid,
  p_actor_user_id uuid,
  p_request_id uuid,
  p_title text,
  p_prompt text,
  p_category text,
  p_agent_key text,
  p_source_device text default 'unknown'
)
returns table (
  id uuid, title text, status text, created_at timestamptz,
  agent_id text, source_device text, deduplicated boolean
)
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_task public.owner_agent_tasks%rowtype;
  v_deduplicated boolean := false;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null or p_request_id is null then
    raise exception 'Task submission identifiers are required' using errcode = '22023';
  end if;
  if not exists (
    select 1
    from public.owner_account_members m
    join public.profiles p on p.id = m.member_user_id
    where m.owner_id = p_owner_id
      and m.member_user_id = p_actor_user_id
      and p.role = 'OWNER'
  ) then
    raise exception 'OWNER actor is not a member of this workspace' using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_title,''))) not between 2 and 160
     or length(btrim(coalesce(p_prompt,''))) not between 5 and 5000
     or p_category not in ('CONTENU','APPARENCE','ERREUR','FONCTIONNALITE','GENERAL')
     or p_agent_key is distinct from 'owner-control-agent'
     or p_source_device is null
     or p_source_device not in ('iphone-se','iphone-13','unknown') then
    raise exception 'Task submission payload is invalid' using errcode = '22023';
  end if;

  insert into public.owner_agent_tasks(
    owner_id, task_key, title, prompt, category, agent_id, source_device,
    requested_by, status, priority, resource_keys
  ) values (
    p_owner_id, p_request_id::text, btrim(p_title), btrim(p_prompt), p_category,
    p_agent_key, p_source_device, p_actor_user_id, 'REQUESTED', 100,
    array['owner-command:' || p_agent_key]
  )
  on conflict (owner_id, task_key) where task_key is not null do nothing
  returning * into v_task;

  if not found then
    select * into v_task
    from public.owner_agent_tasks
    where owner_id = p_owner_id and task_key = p_request_id::text
    for update;
    if not found then
      raise exception 'Idempotent task record could not be resolved' using errcode = '40001';
    end if;
    v_deduplicated := true;
  end if;

  insert into public.owner_agent_task_events(
    owner_id, task_id, request_id, event_type, actor_type, actor_key, source_device, details
  ) values (
    p_owner_id, v_task.id, p_request_id,
    case when v_deduplicated then 'ORDER_DEDUPLICATED' else 'ORDER_RECEIVED' end,
    'OWNER', p_actor_user_id::text, p_source_device,
    jsonb_build_object(
      'title', btrim(p_title), 'category', p_category, 'agent_key', p_agent_key,
      'prompt_length', length(btrim(p_prompt)), 'duplicate_request', v_deduplicated
    )
  );

  return query select v_task.id, v_task.title, v_task.status, v_task.created_at,
    v_task.agent_id, v_task.source_device, v_deduplicated;
end
$function$;

revoke all on function public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)
  to service_role;
revoke all on function public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)
  from public, anon, authenticated;
grant execute on function public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)
  to service_role;

comment on table public.owner_agent_task_events is
  'Private append-only event journal for OWNER command intake, dispatch, execution and reporting. Service role only.';
comment on table public.owner_agent_runtime_runs is
  'Idempotency ledger for signed server-side agent runtime invocations. Service role only.';
comment on table public.owner_agent_scheduler_runs is
  'Private idempotency ledger for signed server-side OWNER scheduler invocations. Service role only.';
