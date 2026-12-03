-- pgTAP checks for per-OWNER adjustable task concurrency.
create extension if not exists pgtap with schema extensions;
select extensions.plan(10);

select extensions.ok(
  exists (select 1 from pg_class where oid='public.owner_agent_concurrency_settings'::regclass and relrowsecurity),
  'concurrency settings table has RLS enabled'
);

select extensions.ok(
  not has_table_privilege('authenticated','public.owner_agent_concurrency_settings','SELECT')
  and not has_table_privilege('authenticated','public.owner_agent_concurrency_settings','INSERT')
  and not has_table_privilege('authenticated','public.owner_agent_concurrency_settings','UPDATE'),
  'clients cannot directly read or change concurrency settings'
);

select extensions.ok(
  exists (select 1 from pg_constraint
    where conrelid='public.owner_agent_concurrency_settings'::regclass
      and conname='owner_agent_concurrency_cap_range'),
  'concurrency cap is constrained to the supported range'
);

select extensions.ok(
  exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='owner_agent_concurrency_settings'
      and column_name='max_concurrent_tasks' and column_default like '%2%'),
  'new OWNER settings default to two simultaneous tasks'
);

select extensions.ok(
  not has_function_privilege('anon','public.owner_agent_set_concurrency_cap(integer)','EXECUTE')
  and has_function_privilege('authenticated','public.owner_agent_set_concurrency_cap(integer)','EXECUTE'),
  'only authenticated sessions can invoke the self-service setter'
);

select extensions.ok(
  has_function_privilege('service_role','public.owner_agent_set_owner_concurrency_cap(uuid,integer)','EXECUTE')
  and not has_function_privilege('authenticated','public.owner_agent_set_owner_concurrency_cap(uuid,integer)','EXECUTE'),
  'owner-scoped administrative setter is service-role only'
);

select extensions.ok(
  position('v_concurrency_cap' in pg_get_functiondef(
    'public.owner_agent_claim_task(uuid,text,integer)'::regprocedure
  )) > 0
  and position('owner_agent_concurrency_settings' in pg_get_functiondef(
    'public.owner_agent_claim_task(uuid,text,integer)'::regprocedure
  )) > 0,
  'atomic claim RPC reads the per-OWNER concurrency cap'
);

select extensions.ok(
  position('pg_advisory_xact_lock' in pg_get_functiondef(
    'public.owner_agent_claim_task(uuid,text,integer)'::regprocedure
  )) > 0,
  'claim RPC serializes concurrent claims for the same OWNER'
);

select extensions.ok(
  to_regprocedure('public.owner_agent_get_concurrency_cap()') is not null,
  'OWNER self-service cap getter exists'
);

select extensions.ok(
  has_function_privilege('authenticated','public.owner_agent_get_concurrency_cap()','EXECUTE')
  and not has_function_privilege('anon','public.owner_agent_get_concurrency_cap()','EXECUTE'),
  'only authenticated sessions can invoke the cap getter'
);

select * from extensions.finish();
