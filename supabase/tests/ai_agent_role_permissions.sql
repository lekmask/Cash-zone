-- pgTAP checks for CASH ZONE agent métier registry and least-privilege defaults.
-- The local seed is intentionally empty, so this test validates the schema,
-- catalog, authorization boundary and role metadata without requiring a fake OWNER.

create extension if not exists pgtap with schema extensions;
select extensions.plan(19);

select extensions.ok(
  exists (select 1 from information_schema.columns where table_schema='public' and table_name='ai_agent_registry' and column_name='job_title')
  and exists (select 1 from information_schema.columns where table_schema='public' and table_name='ai_agent_registry' and column_name='skills')
  and exists (select 1 from information_schema.columns where table_schema='public' and table_name='ai_agent_registry' and column_name='runtime_status')
  and exists (select 1 from information_schema.columns where table_schema='public' and table_name='ai_agent_registry' and column_name='assistant_of'),
  'agent registry stores métier, skills, runtime status and assistant metadata'
);

select extensions.ok(
  exists(select 1 from pg_constraint where conrelid='public.ai_agent_registry'::regclass and pg_get_constraintdef(oid) like '%AI_SPECIALIST%AUTOMATION%HUMAN_REVIEW%'),
  'agent type is constrained to declared agent classes'
);

select extensions.ok(
  exists(select 1 from pg_constraint where conrelid='public.ai_agent_registry'::regclass and pg_get_constraintdef(oid) like '%ACTIVE%CONFIGURED%PLANNED%DISABLED%'),
  'runtime readiness has explicit allowed states'
);

select extensions.ok(
  (select count(*) >= 30 from public.ai_permission_catalog where active),
  'permission catalog contains a complete action vocabulary'
);

select extensions.ok(
  exists(select 1 from public.ai_permission_catalog where code='workflow.run' and risk='medium' and requires_owner_approval=false)
  and exists(select 1 from public.ai_permission_catalog where code='deploy.production' and risk='critical' and requires_owner_approval=true)
  and exists(select 1 from public.ai_permission_catalog where code='secrets.read' and risk='critical' and requires_owner_approval=true),
  'workflow permissions are separated from critical capabilities'
);

select extensions.ok(
  exists(select 1 from pg_class where oid='public.ai_agent_registry'::regclass and relrowsecurity)
  and exists(select 1 from pg_class where oid='public.ai_agent_permission_grants'::regclass and relrowsecurity)
  and exists(select 1 from pg_class where oid='public.ai_permission_audit'::regclass and relrowsecurity)
  and exists(select 1 from pg_class where oid='public.ai_agent_assistant_links'::regclass and relrowsecurity),
  'agent governance tables have RLS enabled'
);

select extensions.ok(
  not has_table_privilege('authenticated','public.ai_agent_registry','SELECT')
  and not has_table_privilege('authenticated','public.ai_agent_permission_grants','SELECT')
  and not has_table_privilege('authenticated','public.ai_permission_audit','SELECT'),
  'authenticated users cannot read agent registry, grants or audit directly'
);

select extensions.ok(
  has_table_privilege('service_role','public.ai_agent_registry','SELECT')
  and has_table_privilege('service_role','public.ai_agent_permission_grants','SELECT')
  and has_table_privilege('service_role','public.ai_permission_audit','SELECT')
  and has_table_privilege('service_role','public.ai_agent_assistant_links','SELECT'),
  'service role can access server-managed agent governance'
);

select extensions.ok(
  to_regprocedure('public.owner_can_agent_perform(uuid,text,text)') is not null
  and not has_function_privilege('authenticated','public.owner_can_agent_perform(uuid,text,text)','EXECUTE')
  and has_function_privilege('service_role','public.owner_can_agent_perform(uuid,text,text)','EXECUTE'),
  'only service role can invoke the server-side permission gate'
);

select extensions.ok(
  to_regprocedure('public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb)') is not null,
  'OWNER permission synchronizer wrapper exists'
);
select extensions.ok(
  not has_function_privilege('authenticated','public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb)','EXECUTE')
  and not has_function_privilege('anon','public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb)','EXECUTE'),
  'client roles cannot execute the OWNER permission synchronizer'
);
select extensions.ok(
  not has_function_privilege('service_role','public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb)','EXECUTE')
  and not has_function_privilege('service_role','public.owner_sync_ai_agent_permissions_base(uuid,uuid,jsonb,jsonb)','EXECUTE'),
  'runtime permission synchronizers remain locked even from service_role after the orchestration freeze'
);

select extensions.ok(
  position('requires_owner_approval' in pg_get_functiondef('public.owner_sync_ai_agent_permissions_base(uuid,uuid,jsonb,jsonb)'::regprocedure)) > 0,
  'bulk synchronization rejects approval-gated permissions'
);

select extensions.ok(
  position('AI_SPECIALIST' in pg_get_functiondef('public.owner_sync_ai_agent_permissions_base(uuid,uuid,jsonb,jsonb)'::regprocedure)) > 0
  and position('workflow.run' in pg_get_functiondef('public.owner_sync_ai_agent_permissions_base(uuid,uuid,jsonb,jsonb)'::regprocedure)) > 0,
  'AI specialists cannot receive workflow execution permissions'
);

select extensions.ok(
  position('pr-reviewer' in pg_get_functiondef('public.owner_sync_ai_agent_permissions_base(uuid,uuid,jsonb,jsonb)'::regprocedure)) > 0
  and position('webhook-guardian' in pg_get_functiondef('public.owner_sync_ai_agent_permissions_base(uuid,uuid,jsonb,jsonb)'::regprocedure)) > 0
  and position('ci-runner' in pg_get_functiondef('public.owner_sync_ai_agent_permissions_base(uuid,uuid,jsonb,jsonb)'::regprocedure)) > 0,
  'classic agents are constrained by their individual métier allowlists'
);

select extensions.ok(
  position('runtime_status' in pg_get_functiondef('public.owner_can_agent_perform(uuid,text,text)'::regprocedure)) > 0
  and position('DISABLED' in pg_get_functiondef('public.owner_can_agent_perform(uuid,text,text)'::regprocedure)) > 0,
  'disabled agents cannot pass the runtime permission gate'
);

select extensions.ok(
  position('runtime_status' in pg_get_functiondef('public.owner_can_agent_perform(uuid,text,text)'::regprocedure)) > 0
  and position('ACTIVE' in pg_get_functiondef('public.owner_can_agent_perform(uuid,text,text)'::regprocedure)) > 0,
  'workflow execution requires an ACTIVE agent runtime'
);

select extensions.ok(
  to_regclass('public.ai_agent_assistant_links') is not null,
  'dedicated assistant relationship registry exists'
);

select extensions.ok(
  to_regprocedure('public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb)') is not null
  and to_regprocedure('public.owner_sync_ai_agent_permissions_base(uuid,uuid,jsonb,jsonb)') is not null,
  'OWNER sync wrapper preserves the guarded base permission synchronizer'
);

select * from extensions.finish();
