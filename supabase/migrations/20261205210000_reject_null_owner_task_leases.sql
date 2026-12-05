-- Reject explicit NULL lease durations in the already-deployed task lease RPCs.
-- PostgreSQL IF treats a NULL boolean condition as not-true; a bare
-- "p_lease_seconds NOT BETWEEN ..." therefore does not reject NULL.
-- Additive forward fix; do not apply outside disposable local CI without approval.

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

revoke all on function public.owner_agent_acquire_resource_lock(uuid,uuid,text,text,integer) from public, anon, authenticated;
revoke all on function public.owner_agent_heartbeat_task(uuid,uuid,text,integer) from public, anon, authenticated;
grant execute on function public.owner_agent_acquire_resource_lock(uuid,uuid,text,text,integer) to service_role;
grant execute on function public.owner_agent_heartbeat_task(uuid,uuid,text,integer) to service_role;
