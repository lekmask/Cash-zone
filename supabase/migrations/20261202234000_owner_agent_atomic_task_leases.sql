-- CASH ZONE OWNER agent: atomic task claims and expiring resource leases.
-- Additive only. This migration does not rewrite existing task rows or financial data.

alter table public.owner_agent_tasks
  add column if not exists task_key text,
  add column if not exists agent_id text,
  add column if not exists resource_keys text[] not null default '{}'::text[],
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

alter table public.owner_agent_tasks
  add constraint owner_agent_tasks_resource_keys_check
  check (
    cardinality(resource_keys) <= 20
    and array_position(resource_keys, null) is null
  );

create unique index if not exists owner_agent_tasks_owner_task_key_uidx
  on public.owner_agent_tasks(owner_id, task_key)
  where task_key is not null;

create index if not exists owner_agent_tasks_queue_idx
  on public.owner_agent_tasks(owner_id, status, priority desc, created_at asc);

create index if not exists owner_agent_tasks_agent_status_idx
  on public.owner_agent_tasks(agent_id, status, created_at asc);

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
revoke all on public.owner_agent_resource_locks from public, anon, authenticated;
grant all on public.owner_agent_resource_locks to service_role;

create or replace function public.owner_agent_claim_task(
  p_owner_id uuid,
  p_worker_id text,
  p_lease_seconds integer default 90
)
returns public.owner_agent_tasks
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_task public.owner_agent_tasks%rowtype;
  v_resource_key text;
  v_lock_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_owner_id is null or p_worker_id is null
     or length(btrim(p_worker_id)) not between 1 and 120
     or p_lease_seconds is null or p_lease_seconds not between 15 and 300 then
    raise exception 'Invalid task claim parameters';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = p_owner_id and role = 'OWNER'
  ) then
    raise exception 'OWNER account required';
  end if;

  -- Serialize claims per OWNER and cap concurrent task workers to control AI cost.
  perform pg_advisory_xact_lock(hashtextextended(p_owner_id::text, 0));
  -- At most two tasks per OWNER may be actively processed at once.
  if (
    select count(*)
    from public.owner_agent_tasks
    where owner_id = p_owner_id
      and status = 'PROCESSING'
      and lock_expires_at > now()
  ) >= 2 then
    return v_task;
  end if;

  -- Exhausted leases become terminal instead of remaining stuck in PROCESSING.
  update public.owner_agent_tasks
  set status = 'FAILED',
      error_code = coalesce(error_code, 'MAX_ATTEMPTS_EXCEEDED'),
      completed_at = coalesce(completed_at, now()),
      locked_by = null,
      lock_expires_at = null,
      updated_at = now()
  where owner_id = p_owner_id
    and status = 'PROCESSING'
    and (lock_expires_at is null or lock_expires_at <= now())
    and attempt_count >= max_attempts;

  with candidate as (
    select task.id
    from public.owner_agent_tasks as task
    where task.owner_id = p_owner_id
      and task.attempt_count < task.max_attempts
      and (
        task.status = 'REQUESTED'
        or (task.status = 'PROCESSING' and (task.lock_expires_at is null or task.lock_expires_at <= now()))
      )
      -- Skip tasks whose resource keys are currently leased, so one busy category
      -- never blocks unrelated work lower in the priority queue.
      and not exists (
        select 1
        from unnest(coalesce(task.resource_keys, '{}'::text[])) as requested(resource_key)
        join public.owner_agent_resource_locks held
          on held.owner_id = task.owner_id
         and held.resource_key = requested.resource_key
         and held.expires_at > now()
         and held.task_id <> task.id
      )
      and not exists (
        select 1
        from unnest(task.depends_on) as dependency_ref(dependency_id)
        left join public.owner_agent_tasks as dependency
          on dependency.id = dependency_ref.dependency_id
         and dependency.owner_id = task.owner_id
        where dependency.id is null
           or dependency.status <> 'COMPLETED'
           or dependency.checkpoint is null
      )
    order by task.priority desc, task.created_at asc, task.id asc
    limit 1
    for update skip locked
  )
  update public.owner_agent_tasks as task
  set status = 'PROCESSING',
      locked_by = p_worker_id,
      lock_expires_at = now() + make_interval(secs => p_lease_seconds),
      started_at = coalesce(started_at, now()),
      attempt_count = attempt_count + 1,
      updated_at = now()
  from candidate
  where task.id = candidate.id
  returning task.* into v_task;

  if exists (
    select 1
    from unnest(coalesce(v_task.resource_keys, '{}'::text[])) as keys(resource_key)
    where length(btrim(resource_key)) not between 1 and 500
  ) then
    raise exception 'Invalid task resource key';
  end if;

  -- Acquire every declared resource lease in a stable order. Any collision raises
  -- and rolls back the task claim and all earlier lock inserts in this transaction.
  for v_resource_key in
    select distinct btrim(resource_key)
    from unnest(coalesce(v_task.resource_keys, '{}'::text[])) as keys(resource_key)
    where length(btrim(resource_key)) between 1 and 500
    order by btrim(resource_key)
  loop
    insert into public.owner_agent_resource_locks
      (owner_id, resource_key, task_id, locked_by, expires_at)
    values
      (p_owner_id, v_resource_key, v_task.id, p_worker_id,
       now() + make_interval(secs => p_lease_seconds))
    on conflict (owner_id, resource_key) do update
      set task_id = excluded.task_id,
          locked_by = excluded.locked_by,
          expires_at = excluded.expires_at
      where public.owner_agent_resource_locks.expires_at <= now()
         or (
           public.owner_agent_resource_locks.task_id = excluded.task_id
           and public.owner_agent_resource_locks.locked_by = excluded.locked_by
         )
    returning id into v_lock_id;

    if v_lock_id is null then
      raise exception 'Resource lease conflict: %', v_resource_key;
    end if;
  end loop;

  return v_task;
end
$function$;

create or replace function public.owner_agent_acquire_resource_lock(
  p_owner_id uuid,
  p_task_id uuid,
  p_worker_id text,
  p_resource_key text,
  p_lease_seconds integer default 90
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_task public.owner_agent_tasks%rowtype;
  v_lock_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_owner_id is null or p_task_id is null
     or p_worker_id is null or length(btrim(p_worker_id)) not between 1 and 120
     or p_resource_key is null or length(btrim(p_resource_key)) not between 1 and 500
     or p_lease_seconds not between 15 and 300 then
    raise exception 'Invalid resource lease parameters';
  end if;

  select * into v_task
  from public.owner_agent_tasks
  where id = p_task_id
    and owner_id = p_owner_id
    and status = 'PROCESSING'
    and locked_by = p_worker_id
    and lock_expires_at > now()
  for update;

  if not found then return false; end if;

  insert into public.owner_agent_resource_locks
    (owner_id, resource_key, task_id, locked_by, expires_at)
  values
    (p_owner_id, btrim(p_resource_key), p_task_id, p_worker_id,
     now() + make_interval(secs => p_lease_seconds))
  on conflict (owner_id, resource_key) do update
    set task_id = excluded.task_id,
        locked_by = excluded.locked_by,
        expires_at = excluded.expires_at
    where public.owner_agent_resource_locks.expires_at <= now()
       or (
         public.owner_agent_resource_locks.task_id = excluded.task_id
         and public.owner_agent_resource_locks.locked_by = excluded.locked_by
       )
  returning id into v_lock_id;

  return v_lock_id is not null;
end
$function$;

create or replace function public.owner_agent_heartbeat_task(
  p_owner_id uuid,
  p_task_id uuid,
  p_worker_id text,
  p_lease_seconds integer default 90
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_owner_id is null or p_task_id is null
     or p_worker_id is null or length(btrim(p_worker_id)) not between 1 and 120
     or p_lease_seconds not between 15 and 300 then
    raise exception 'Invalid heartbeat parameters';
  end if;

  update public.owner_agent_tasks
  set lock_expires_at = now() + make_interval(secs => p_lease_seconds),
      updated_at = now()
  where id = p_task_id
    and owner_id = p_owner_id
    and status = 'PROCESSING'
    and locked_by = p_worker_id
    and lock_expires_at > now();

  if not found then return false; end if;

  update public.owner_agent_resource_locks
  set expires_at = now() + make_interval(secs => p_lease_seconds)
  where task_id = p_task_id
    and owner_id = p_owner_id
    and locked_by = p_worker_id;

  return true;
end
$function$;

create or replace function public.owner_agent_release_resource_lock(
  p_owner_id uuid,
  p_task_id uuid,
  p_worker_id text,
  p_resource_key text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_task public.owner_agent_tasks%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_owner_id is null or p_task_id is null
     or p_worker_id is null or length(btrim(p_worker_id)) not between 1 and 120
     or p_resource_key is null or length(btrim(p_resource_key)) not between 1 and 500 then
    raise exception 'Invalid resource release parameters';
  end if;

  select * into v_task
  from public.owner_agent_tasks
  where id = p_task_id and owner_id = p_owner_id and locked_by = p_worker_id
  for update;

  if not found then return false; end if;

  delete from public.owner_agent_resource_locks
  where owner_id = p_owner_id
    and task_id = p_task_id
    and locked_by = p_worker_id
    and resource_key = btrim(p_resource_key);

  return found;
end
$function$;

create or replace function public.owner_agent_finish_task(
  p_owner_id uuid,
  p_task_id uuid,
  p_worker_id text,
  p_status text,
  p_result text default null,
  p_output_payload jsonb default null,
  p_error_code text default null,
  p_checkpoint text default null,
  p_retry boolean default false
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_task public.owner_agent_tasks%rowtype;
  v_next_status text;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_owner_id is null or p_task_id is null
     or p_worker_id is null or length(btrim(p_worker_id)) not between 1 and 120
     or p_status is null or p_status not in ('COMPLETED', 'FAILED') then
    raise exception 'Invalid task completion parameters';
  end if;

  select * into v_task
  from public.owner_agent_tasks
  where id = p_task_id
    and owner_id = p_owner_id
    and status = 'PROCESSING'
    and locked_by = p_worker_id
    and lock_expires_at > now()
  for update;

  if not found then return false; end if;

  v_next_status := case
    when p_status = 'FAILED' and p_retry and v_task.attempt_count < v_task.max_attempts
      then 'REQUESTED'
    else p_status
  end;

  update public.owner_agent_tasks
  set status = v_next_status,
      result = coalesce(p_result, result),
      output_payload = coalesce(p_output_payload, output_payload),
      error_code = p_error_code,
      checkpoint = coalesce(p_checkpoint, checkpoint),
      locked_by = null,
      lock_expires_at = null,
      completed_at = case when v_next_status in ('COMPLETED', 'FAILED') then now() else null end,
      updated_at = now()
  where id = p_task_id and owner_id = p_owner_id;

  delete from public.owner_agent_resource_locks
  where owner_id = p_owner_id and task_id = p_task_id and locked_by = p_worker_id;

  return true;
end
$function$;

-- No client role may invoke the worker RPCs; only a server-side service-role worker may do so.
revoke all on function public.owner_agent_claim_task(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.owner_agent_acquire_resource_lock(uuid, uuid, text, text, integer) from public, anon, authenticated;
revoke all on function public.owner_agent_heartbeat_task(uuid, uuid, text, integer) from public, anon, authenticated;
revoke all on function public.owner_agent_release_resource_lock(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.owner_agent_finish_task(uuid, uuid, text, text, text, jsonb, text, text, boolean) from public, anon, authenticated;

grant execute on function public.owner_agent_claim_task(uuid, text, integer) to service_role;
grant execute on function public.owner_agent_acquire_resource_lock(uuid, uuid, text, text, integer) to service_role;
grant execute on function public.owner_agent_heartbeat_task(uuid, uuid, text, integer) to service_role;
grant execute on function public.owner_agent_release_resource_lock(uuid, uuid, text, text) to service_role;
grant execute on function public.owner_agent_finish_task(uuid, uuid, text, text, text, jsonb, text, text, boolean) to service_role;

comment on table public.owner_agent_resource_locks is
  'Server-managed expiring leases for OWNER agent resource collision prevention.';
comment on column public.owner_agent_tasks.task_key is
  'Stable idempotency/reference key for a planned agent task.';
comment on column public.owner_agent_tasks.depends_on is
  'Task UUIDs that must reach a verified terminal checkpoint before this task starts.';
comment on column public.owner_agent_tasks.checkpoint is
  'Latest verified orchestration checkpoint (for example CZ-TEST-005).';
