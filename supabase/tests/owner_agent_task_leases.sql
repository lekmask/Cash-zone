-- Read-only schema/grant assertions for owner-agent task leases.
-- Run after the corresponding migration in a disposable local/staging database:
-- supabase test db

begin;

do $test$
declare
  v_function regprocedure;
  v_functions text[] := array[
    'public.owner_agent_claim_task(uuid,text,integer)',
    'public.owner_agent_acquire_resource_lock(uuid,uuid,text,text,integer)',
    'public.owner_agent_heartbeat_task(uuid,uuid,text,integer)',
    'public.owner_agent_release_resource_lock(uuid,uuid,text,text)',
    'public.owner_agent_finish_task(uuid,uuid,text,text,text,jsonb,text,text,boolean)'
  ];
  v_signature text;
begin
  if not exists (
    select 1 from pg_class
    where oid = 'public.owner_agent_resource_locks'::regclass
      and relrowsecurity
  ) then
    raise exception 'Resource lock table must have RLS enabled';
  end if;

  if has_table_privilege('authenticated', 'public.owner_agent_resource_locks', 'SELECT')
     or has_table_privilege('authenticated', 'public.owner_agent_resource_locks', 'INSERT')
     or has_table_privilege('authenticated', 'public.owner_agent_resource_locks', 'UPDATE')
     or has_table_privilege('authenticated', 'public.owner_agent_resource_locks', 'DELETE') then
    raise exception 'Authenticated role must not access resource locks directly';
  end if;

  if not has_table_privilege('service_role', 'public.owner_agent_resource_locks', 'SELECT')
     or not has_table_privilege('service_role', 'public.owner_agent_resource_locks', 'INSERT')
     or not has_table_privilege('service_role', 'public.owner_agent_resource_locks', 'UPDATE')
     or not has_table_privilege('service_role', 'public.owner_agent_resource_locks', 'DELETE') then
    raise exception 'Service role must manage resource locks';
  end if;

  foreach v_signature in array v_functions loop
    v_function := to_regprocedure(v_signature);
    if v_function is null then
      raise exception 'Missing worker RPC: %', v_signature;
    end if;
    if has_function_privilege('authenticated', v_function, 'EXECUTE') then
      raise exception 'Authenticated role must not execute worker RPC: %', v_signature;
    end if;
    if not has_function_privilege('service_role', v_function, 'EXECUTE') then
      raise exception 'Service role must execute worker RPC: %', v_signature;
    end if;
    if not (select prosecdef from pg_proc where oid = v_function) then
      raise exception 'Worker RPC must be SECURITY DEFINER: %', v_signature;
    end if;
  end loop;

  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='owner_agent_tasks'
      and column_name='resource_keys' and data_type='ARRAY'
  ) then
    raise exception 'Task resource_keys column is missing';
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid='public.owner_agent_tasks'::regclass
      and conname='owner_agent_tasks_resource_keys_check'
  ) then
    raise exception 'Task resource key validation constraint is missing';
  end if;

  if position('owner_agent_resource_locks' in pg_get_functiondef(
    'public.owner_agent_claim_task(uuid,text,integer)'::regprocedure
  )) = 0 then
    raise exception 'Task claim must atomically acquire resource locks';
  end if;

  if position('held.expires_at > now()' in pg_get_functiondef(
    'public.owner_agent_claim_task(uuid,text,integer)'::regprocedure
  )) = 0 then
    raise exception 'Task claim must skip currently leased resources';
  end if;

  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and indexname = 'owner_agent_resource_locks_owner_resource_uidx'
  ) then
    raise exception 'Unique owner/resource lease index is missing';
  end if;
end
$test$;

rollback;
