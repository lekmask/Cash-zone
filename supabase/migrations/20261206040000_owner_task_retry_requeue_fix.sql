-- Make OWNER requeue of an exhausted task claimable again.
-- Additive function replacement only; no task rows are modified by this migration.
create or replace function public.owner_agent_owner_transition_task(
  p_owner_id uuid,
  p_actor_user_id uuid,
  p_task_id uuid,
  p_expected_status text,
  p_next_status text,
  p_source_device text default 'unknown'
)
returns table (
  id uuid,
  title text,
  prompt text,
  category text,
  status text,
  result text,
  error_code text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_task public.owner_agent_tasks%rowtype;
  v_event text;
  v_attempt_count_before integer;
  v_previous_error_code text;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null or p_task_id is null then
    raise exception 'Task transition identifiers are required' using errcode = '22023';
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

  v_attempt_count_before := v_task.attempt_count;
  v_previous_error_code := v_task.error_code;

  update public.owner_agent_tasks
  set status = p_next_status,
      attempt_count = case when p_next_status = 'REQUESTED' then 0 else attempt_count end,
      locked_by = case when p_next_status = 'REQUESTED' then null else locked_by end,
      lock_expires_at = case when p_next_status = 'REQUESTED' then null else lock_expires_at end,
      error_code = case when p_next_status = 'REQUESTED' then null else error_code end,
      completed_at = case when p_next_status = 'REQUESTED' then null else completed_at end,
      updated_at = now()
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
    jsonb_build_object(
      'from_status', p_expected_status,
      'to_status', p_next_status,
      'attempt_count_before', v_attempt_count_before,
      'attempt_count_after', v_task.attempt_count,
      'previous_error_code', v_previous_error_code,
      'retry_budget_reset', p_next_status = 'REQUESTED'
    )
  );

  return query select v_task.id, v_task.title, v_task.prompt, v_task.category,
    v_task.status, v_task.result, v_task.error_code, v_task.created_at, v_task.updated_at;
end
$function$;

revoke all on function public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)
  from public, anon, authenticated;
grant execute on function public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)
  to service_role;


-- SQL NULL bypasses a plain NOT BETWEEN check; reject it explicitly.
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
set search_path = pg_catalog, public, auth, pg_temp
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
     or p_lease_seconds is null or p_lease_seconds not between 15 and 300 then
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
set search_path = pg_catalog, public, auth, pg_temp
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_owner_id is null or p_task_id is null
     or p_worker_id is null or length(btrim(p_worker_id)) not between 1 and 120
     or p_lease_seconds is null or p_lease_seconds not between 15 and 300 then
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

revoke all on function public.owner_agent_acquire_resource_lock(uuid,uuid,text,text,integer)
  from public, anon, authenticated;
grant execute on function public.owner_agent_acquire_resource_lock(uuid,uuid,text,text,integer)
  to service_role;
revoke all on function public.owner_agent_heartbeat_task(uuid,uuid,text,integer)
  from public, anon, authenticated;
grant execute on function public.owner_agent_heartbeat_task(uuid,uuid,text,integer)
  to service_role;
