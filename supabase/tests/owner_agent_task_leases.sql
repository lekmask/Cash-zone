-- pgTAP assertions for server-managed OWNER task leases.
-- Executed only by the disposable local Supabase migration workflow.

create extension if not exists pgtap with schema extensions;
select extensions.plan(19);

select extensions.ok(
  exists (select 1 from pg_class where oid='public.owner_agent_resource_locks'::regclass and relrowsecurity),
  'resource lock table has RLS enabled'
);

select extensions.ok(
  not has_table_privilege('authenticated','public.owner_agent_resource_locks','SELECT')
  and not has_table_privilege('authenticated','public.owner_agent_resource_locks','INSERT')
  and not has_table_privilege('authenticated','public.owner_agent_resource_locks','UPDATE')
  and not has_table_privilege('authenticated','public.owner_agent_resource_locks','DELETE'),
  'authenticated cannot access resource locks directly'
);

select extensions.ok(
  has_table_privilege('service_role','public.owner_agent_resource_locks','SELECT')
  and has_table_privilege('service_role','public.owner_agent_resource_locks','INSERT')
  and has_table_privilege('service_role','public.owner_agent_resource_locks','UPDATE')
  and has_table_privilege('service_role','public.owner_agent_resource_locks','DELETE'),
  'service_role can manage resource locks'
);

select extensions.ok(
  not exists (
    select 1 from unnest(array[
      'public.owner_agent_claim_task(uuid,text,integer)',
      'public.owner_agent_acquire_resource_lock(uuid,uuid,text,text,integer)',
      'public.owner_agent_heartbeat_task(uuid,uuid,text,integer)',
      'public.owner_agent_release_resource_lock(uuid,uuid,text,text)',
      'public.owner_agent_finish_task(uuid,uuid,text,text,text,jsonb,text,text,boolean)'
    ]) signature
    where to_regprocedure(signature) is null
  ),
  'all five task worker RPCs exist'
);

select extensions.ok(
  not exists (
    select 1 from unnest(array[
      'public.owner_agent_claim_task(uuid,text,integer)',
      'public.owner_agent_acquire_resource_lock(uuid,uuid,text,text,integer)',
      'public.owner_agent_heartbeat_task(uuid,uuid,text,integer)',
      'public.owner_agent_release_resource_lock(uuid,uuid,text,text)',
      'public.owner_agent_finish_task(uuid,uuid,text,text,text,jsonb,text,text,boolean)'
    ]) signature
    where has_function_privilege('authenticated',to_regprocedure(signature),'EXECUTE')
  ),
  'authenticated cannot execute task worker RPCs'
);

select extensions.ok(
  not exists (
    select 1 from unnest(array[
      'public.owner_agent_claim_task(uuid,text,integer)',
      'public.owner_agent_acquire_resource_lock(uuid,uuid,text,text,integer)',
      'public.owner_agent_heartbeat_task(uuid,uuid,text,integer)',
      'public.owner_agent_release_resource_lock(uuid,uuid,text,text)',
      'public.owner_agent_finish_task(uuid,uuid,text,text,text,jsonb,text,text,boolean)'
    ]) signature
    where not has_function_privilege('service_role',to_regprocedure(signature),'EXECUTE')
  ),
  'service_role can execute task worker RPCs'
);

select extensions.ok(
  not exists (
    select 1 from unnest(array[
      'public.owner_agent_claim_task(uuid,text,integer)',
      'public.owner_agent_acquire_resource_lock(uuid,uuid,text,text,integer)',
      'public.owner_agent_heartbeat_task(uuid,uuid,text,integer)',
      'public.owner_agent_release_resource_lock(uuid,uuid,text,text)',
      'public.owner_agent_finish_task(uuid,uuid,text,text,text,jsonb,text,text,boolean)'
    ]) signature
    where not (select prosecdef from pg_proc where oid=to_regprocedure(signature))
  ),
  'all task worker RPCs use SECURITY DEFINER'
);

select extensions.ok(
  exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='owner_agent_tasks'
      and column_name='resource_keys' and data_type='ARRAY'),
  'task resource_keys array column exists'
);

select extensions.ok(
  exists (select 1 from pg_constraint
    where conrelid='public.owner_agent_tasks'::regclass
      and conname='owner_agent_tasks_resource_keys_check'),
  'task resource key validation constraint exists'
);

select extensions.ok(
  position('owner_agent_resource_locks' in pg_get_functiondef(
    'public.owner_agent_claim_task(uuid,text,integer)'::regprocedure
  )) > 0,
  'claim RPC acquires resource locks'
);

select extensions.ok(
  position('held.expires_at > now()' in pg_get_functiondef(
    'public.owner_agent_claim_task(uuid,text,integer)'::regprocedure
  )) > 0,
  'claim RPC skips active resource leases'
);

select extensions.ok(
  exists (select 1 from pg_indexes
    where schemaname='public' and indexname='owner_agent_resource_locks_owner_resource_uidx'),
  'unique owner/resource lease index exists'
);

select extensions.ok(
  position('p_lease_seconds is null' in lower(pg_get_functiondef(
    'public.owner_agent_heartbeat_task(uuid,uuid,text,integer)'::regprocedure
  ))) > 0,
  'heartbeat rejects NULL lease duration'
);

select extensions.ok(
  position('p_lease_seconds is null' in lower(pg_get_functiondef(
    'public.owner_agent_acquire_resource_lock(uuid,uuid,text,text,integer)'::regprocedure
  ))) > 0,
  'resource lock acquisition rejects NULL lease duration'
);

select extensions.ok(
  position('if v_report_id is null' in lower(pg_get_functiondef(
    'public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)'::regprocedure
  ))) > 0
  and position('select id into v_report_id' in lower(pg_get_functiondef(
    'public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)'::regprocedure
  ))) > 0,
  'research report retry returns the existing report identifier'
);

select extensions.ok(
  position('p_lease_seconds is null' in lower(pg_get_functiondef(
    'public.owner_agent_heartbeat_task(uuid,uuid,text,integer)'::regprocedure
  ))) > 0,
  'heartbeat explicitly rejects NULL lease duration'
);

select extensions.ok(
  position('p_lease_seconds is null' in lower(pg_get_functiondef(
    'public.owner_agent_acquire_resource_lock(uuid,uuid,text,text,integer)'::regprocedure
  ))) > 0,
  'resource lock acquisition explicitly rejects NULL lease duration'
);

select extensions.ok(
  exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='owner_agent_tasks'
      and column_name='next_attempt_at' and data_type='timestamp with time zone')
  and position('next_attempt_at <= now()' in lower(pg_get_functiondef(
    'public.owner_agent_claim_task(uuid,text,integer)'::regprocedure
  ))) > 0,
  'task claim respects the scheduled retry time'
);

select extensions.ok(
  position('power(2' in lower(pg_get_functiondef(
    'public.owner_agent_finish_task(uuid,uuid,text,text,text,jsonb,text,text,boolean)'::regprocedure
  ))) > 0
  and position('least(' in lower(pg_get_functiondef(
    'public.owner_agent_finish_task(uuid,uuid,text,text,text,jsonb,text,text,boolean)'::regprocedure
  ))) > 0
  and position('next_attempt_at' in lower(pg_get_functiondef(
    'public.owner_agent_finish_task(uuid,uuid,text,text,text,jsonb,text,text,boolean)'::regprocedure
  ))) > 0,
  'retryable failures schedule capped exponential backoff'
);

select * from extensions.finish();
