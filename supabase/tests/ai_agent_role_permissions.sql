-- pgTAP checks for CASH ZONE agent métier registry and least-privilege defaults.
-- Run only against the disposable local Supabase database after migrations.

create extension if not exists pgtap with schema extensions;
select extensions.plan(10);

select extensions.ok(
  exists (select 1 from information_schema.columns where table_schema='public' and table_name='ai_agent_registry' and column_name='job_title')
  and exists (select 1 from information_schema.columns where table_schema='public' and table_name='ai_agent_registry' and column_name='skills')
  and exists (select 1 from information_schema.columns where table_schema='public' and table_name='ai_agent_registry' and column_name='runtime_status'),
  'agent registry stores métier, skills and runtime status'
);

select extensions.ok(
  (select count(*)=20 from public.ai_agent_registry where agent_type='AI_SPECIALIST'),
  'twenty AI specialist métiers are seeded for the OWNER'
);

select extensions.ok(
  (select count(*)=7 from public.ai_agent_registry where agent_type='AUTOMATION'),
  'seven classic deterministic agents are seeded for the OWNER'
);

select extensions.ok(
  exists(select 1 from public.ai_agent_registry where agent_key='automation' and execution_mode='DETERMINISTIC' and runtime_status='PLANNED'),
  'task orchestrator is named and honestly marked planned until worker deployment'
);

select extensions.ok(
  exists(select 1 from public.ai_agent_permission_grants g
    join public.ai_agent_registry a on a.id=g.agent_id
    where a.agent_key='automation' and g.permission_code='workflow.run'),
  'task orchestrator receives only its approved workflow capability'
);

select extensions.ok(
  not exists(select 1 from public.ai_agent_permission_grants g
    where g.permission_code in ('secrets.read','billing.spend','deploy.production','system.delete','network.unrestricted','memory.read.private','permissions.grant','roles.assign')),
  'no agent receives critical permissions by default'
);

select extensions.ok(
  not exists(select 1 from public.ai_agent_permission_grants g
    join public.ai_agent_registry a on a.id=g.agent_id
    where a.agent_type='AI_SPECIALIST' and g.permission_code in ('files.write','tools.invoke.write','workflow.edit','deploy.production')),
  'AI specialists have no default write or deployment permissions'
);

select extensions.ok(
  not has_table_privilege('authenticated','public.ai_agent_registry','SELECT')
  and not has_table_privilege('authenticated','public.ai_agent_permission_grants','SELECT'),
  'authenticated users cannot read agent registry or grants directly'
);

select extensions.ok(
  not has_function_privilege('authenticated','public.owner_can_agent_perform(uuid,text,text)','EXECUTE')
  and has_function_privilege('service_role','public.owner_can_agent_perform(uuid,text,text)','EXECUTE'),
  'only service role can invoke the server-side permission gate'
);

select extensions.ok(
  not has_function_privilege('authenticated','public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb)','EXECUTE')
  and has_function_privilege('service_role','public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb)','EXECUTE'),
  'only service role can synchronize grants after OWNER verification'
);

select * from extensions.finish();
