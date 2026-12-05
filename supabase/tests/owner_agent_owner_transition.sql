-- pgTAP regression checks for the OWNER task transition gateway.
create extension if not exists pgtap with schema extensions;
select extensions.plan(5);

select extensions.ok(
  to_regprocedure('public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)') is not null,
  'OWNER task transition RPC exists with the expected signature'
);

select extensions.ok(
  (select p.prosecdef
   from pg_proc p
   where p.oid = 'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure),
  'OWNER task transition RPC runs as a security definer'
);

select extensions.ok(
  has_function_privilege('service_role',
    'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)', 'EXECUTE')
  and not has_function_privilege('authenticated',
    'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)', 'EXECUTE')
  and not has_function_privilege('anon',
    'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)', 'EXECUTE')
  and not exists (
    select 1
    from pg_proc p, lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    where p.oid = 'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure
      and a.grantee = 0 and a.privilege_type = 'EXECUTE'
  ),
  'only service_role can execute the OWNER task transition RPC'
);

select extensions.ok(
  coalesce(array_to_string((
    select p.proconfig from pg_proc p
    where p.oid = 'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure
  ), ','), '') like '%search_path=pg_catalog, public, auth, pg_temp%',
  'OWNER task transition RPC pins a safe search_path with pg_temp last'
);

select extensions.ok(
  exists (
    select 1 from pg_constraint c
    where c.conrelid = 'public.owner_agent_task_events'::regclass
      and pg_get_constraintdef(c.oid) like '%TASK_CANCELLED%'
      and pg_get_constraintdef(c.oid) like '%TASK_REQUEUED%'
  ),
  'task event journal accepts explicit cancellation and requeue events'
);

select * from extensions.finish();
