-- Increase the per-OWNER active worker ceiling from 2 to 8.
-- The pool dispatcher still scales to queue depth; this is a hard safety ceiling.
-- Fail closed if the expected function body has drifted: never rewrite an unknown definition.
do $migration$
declare
  v_oid oid;
  v_definition text;
  v_updated text;
  v_old text := E'  ) >= 2 then';
  v_new text := E'  ) >= 8 then';
begin
  select p.oid into v_oid
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'owner_agent_claim_task'
    and pg_get_function_identity_arguments(p.oid) = 'p_owner_id uuid, p_worker_id text, p_lease_seconds integer';

  if v_oid is null then
    raise exception 'Expected owner_agent_claim_task(uuid,text,integer) function not found';
  end if;

  v_definition := pg_get_functiondef(v_oid);
  if length(v_definition) - length(replace(v_definition, v_old, '')) <> length(v_old) then
    raise exception 'Expected concurrency guard not found exactly once; refusing to alter function';
  end if;

  v_updated := replace(v_definition, v_old, v_new);
  execute v_updated;
end
$migration$;

-- Return only dispatchable work and active leases, avoiding empty worker fan-out.
create or replace function public.owner_agent_pool_capacity(p_owner_id uuid)
returns table(eligible_tasks bigint, active_workers bigint)
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_owner_id is null or not exists (
    select 1 from public.profiles where id = p_owner_id and role = 'OWNER'
  ) then
    raise exception 'OWNER account required';
  end if;

  return query
  select
    count(*) filter (
      where task.attempt_count < task.max_attempts
        and (
          task.status = 'REQUESTED'
          or (task.status = 'PROCESSING' and (task.lock_expires_at is null or task.lock_expires_at <= now()))
        )
        and not exists (
          select 1
          from unnest(coalesce(task.resource_keys, '{}'::text[])) requested(resource_key)
          join public.owner_agent_resource_locks held
            on held.owner_id = task.owner_id
           and held.resource_key = requested.resource_key
           and held.expires_at > now()
        )
        and not exists (
          select 1
          from unnest(coalesce(task.depends_on, '{}'::uuid[])) dependency_ref(dependency_id)
          left join public.owner_agent_tasks dependency
            on dependency.id = dependency_ref.dependency_id
           and dependency.owner_id = task.owner_id
          where dependency.id is null
             or dependency.status <> 'COMPLETED'
             or dependency.checkpoint is null
        )
    )::bigint,
    count(*) filter (
      where task.status = 'PROCESSING' and task.lock_expires_at > now()
    )::bigint
  from public.owner_agent_tasks task
  where task.owner_id = p_owner_id;
end
$function$;

revoke all on function public.owner_agent_pool_capacity(uuid) from public, anon, authenticated;
grant execute on function public.owner_agent_pool_capacity(uuid) to service_role;
