-- Per-OWNER adjustable concurrency cap for the OWNER agent task queue.
-- Additive and backward-compatible: every OWNER defaults to the existing cap of 2.

create table if not exists public.owner_agent_concurrency_settings (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  max_concurrent_tasks integer not null default 2,
  updated_at timestamptz not null default now(),
  constraint owner_agent_concurrency_cap_range check (max_concurrent_tasks between 1 and 10)
);

alter table public.owner_agent_concurrency_settings enable row level security;
revoke all on public.owner_agent_concurrency_settings from public, anon, authenticated;
grant all on public.owner_agent_concurrency_settings to service_role;

create or replace function public.owner_agent_set_concurrency_cap(p_max_concurrent_tasks integer)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_owner_id uuid;
begin
  if p_max_concurrent_tasks is null or p_max_concurrent_tasks not between 1 and 10 then
    raise exception 'Concurrency cap must be between 1 and 10';
  end if;

  if coalesce(auth.role(), '') = 'service_role' then
    raise exception 'Service role must use the owner-scoped administrative setter';
  end if;

  v_owner_id := auth.uid();
  if v_owner_id is null or not exists (
    select 1 from public.profiles
    where id = v_owner_id and role = 'OWNER'
  ) then
    raise exception 'OWNER account required';
  end if;

  insert into public.owner_agent_concurrency_settings(owner_id, max_concurrent_tasks, updated_at)
  values (v_owner_id, p_max_concurrent_tasks, now())
  on conflict (owner_id) do update
    set max_concurrent_tasks = excluded.max_concurrent_tasks,
        updated_at = now();

  return p_max_concurrent_tasks;
end
$function$;

-- Internal setter for trusted server-side administration, scoped to a verified OWNER id.
create or replace function public.owner_agent_set_owner_concurrency_cap(
  p_owner_id uuid,
  p_max_concurrent_tasks integer
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_owner_id is null or p_max_concurrent_tasks is null
     or p_max_concurrent_tasks not between 1 and 10 then
    raise exception 'Invalid owner concurrency settings';
  end if;
  if not exists (select 1 from public.profiles where id = p_owner_id and role = 'OWNER') then
    raise exception 'OWNER account required';
  end if;

  insert into public.owner_agent_concurrency_settings(owner_id, max_concurrent_tasks, updated_at)
  values (p_owner_id, p_max_concurrent_tasks, now())
  on conflict (owner_id) do update
    set max_concurrent_tasks = excluded.max_concurrent_tasks,
        updated_at = now();

  return p_max_concurrent_tasks;
end
$function$;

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
  v_concurrency_cap integer := 2;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_owner_id is null or p_worker_id is null
     or length(btrim(p_worker_id)) not between 1 and 120
     or p_lease_seconds is null or p_lease_seconds not between 15 and 300 then
    raise exception 'Invalid task claim parameters';
  end if;
  if not exists (select 1 from public.profiles where id = p_owner_id and role = 'OWNER') then
    raise exception 'OWNER account required';
  end if;

  -- Serialize claims per OWNER, then enforce that OWNER's own configured cap.
  perform pg_advisory_xact_lock(hashtextextended(p_owner_id::text, 0));

  select coalesce(settings.max_concurrent_tasks, 2)
    into v_concurrency_cap
  from (select 1) seed
  left join public.owner_agent_concurrency_settings settings
    on settings.owner_id = p_owner_id;

  if (
    select count(*)
    from public.owner_agent_tasks
    where owner_id = p_owner_id
      and status = 'PROCESSING'
      and lock_expires_at > now()
  ) >= v_concurrency_cap then
    return v_task;
  end if;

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
      and not exists (
        select 1
        from unnest(coalesce(task.resource_keys, '{}'::text[])) as requested(resource_key)
        join public.owner_agent_resource_locks held
          on held.owner_id = task.owner_id
         and held.resource_key = requested.resource_key
         and held.expires_at > now()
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

  if v_task.id is null then return v_task; end if;

  if exists (
    select 1
    from unnest(coalesce(v_task.resource_keys, '{}'::text[])) as keys(resource_key)
    where length(btrim(resource_key)) not between 1 and 500
  ) then
    raise exception 'Invalid task resource key';
  end if;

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

revoke all on function public.owner_agent_set_concurrency_cap(integer) from public, anon;
grant execute on function public.owner_agent_set_concurrency_cap(integer) to authenticated;
revoke all on function public.owner_agent_set_owner_concurrency_cap(uuid, integer) from public, anon, authenticated;
grant execute on function public.owner_agent_set_owner_concurrency_cap(uuid, integer) to service_role;
revoke all on function public.owner_agent_claim_task(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.owner_agent_claim_task(uuid, text, integer) to service_role;

comment on table public.owner_agent_concurrency_settings is
  'Private per-OWNER cap for simultaneous OWNER agent tasks; default 2, configurable from 1 to 10.';
comment on function public.owner_agent_set_concurrency_cap(integer) is
  'Allows an authenticated OWNER to adjust only their own simultaneous task cap.';
