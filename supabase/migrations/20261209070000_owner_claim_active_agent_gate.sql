-- Prevent the OWNER queue from consuming attempts for agents that cannot run.
-- The eligibility checks execute inside the same transaction and advisory lock as the claim.
-- Inactive automation/agents or missing permissions leave tasks untouched in REQUESTED.

create or replace function public.owner_agent_claim_task(
  p_owner_id uuid,
  p_worker_id text,
  p_lease_seconds integer default 90
)
returns public.owner_agent_tasks
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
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
      -- The global orchestrator must be explicitly active and authorized.
      -- This check is in the claim transaction, not a racy application preflight.
      and exists (
        select 1
        from public.ai_agent_registry as automation
        join public.ai_agent_permission_grants as automation_grant
          on automation_grant.agent_id = automation.id
         and automation_grant.owner_id = automation.owner_id
        join public.ai_permission_catalog as automation_permission
          on automation_permission.code = automation_grant.permission_code
         and automation_permission.active
        where automation.owner_id = task.owner_id
          and automation.agent_key = 'automation'
          and automation.enabled
          and automation.runtime_status = 'ACTIVE'
          and automation_grant.permission_code = 'workflow.run'
      )
      -- The task's assigned agent must also be active and have its minimum
      -- read/model permission before the attempt counter or lease is changed.
      and exists (
        select 1
        from public.ai_agent_registry as target_agent
        join public.ai_agent_permission_grants as target_grant
          on target_grant.agent_id = target_agent.id
         and target_grant.owner_id = target_agent.owner_id
        join public.ai_permission_catalog as target_permission
          on target_permission.code = target_grant.permission_code
         and target_permission.active
        where target_agent.owner_id = task.owner_id
          and target_agent.agent_key = task.agent_id
          and target_agent.enabled
          and target_agent.runtime_status = 'ACTIVE'
          and target_grant.permission_code = case
            when target_agent.agent_type = 'AUTOMATION' then 'tools.invoke.read'
            when target_agent.agent_type = 'AI_SPECIALIST' then 'models.select'
            else null
          end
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

revoke all on function public.owner_agent_claim_task(uuid, text, integer)
  from public, anon, authenticated;
grant execute on function public.owner_agent_claim_task(uuid, text, integer)
  to service_role;
