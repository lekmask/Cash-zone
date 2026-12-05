-- Verify the six missing manifest roles are registered without activation or elevated rights.
create extension if not exists pgtap with schema extensions;
select extensions.plan(6);

select extensions.is(
  (select count(*)::integer from public.ai_agent_registry
   where agent_key in ('system-cartographer','assistant-system-cartographer',
     'blomp-memory-manager','assistant-blomp-memory-manager',
     'execution-integration-main','assistant-supabase-integration')),
  6 * (select count(*)::integer from public.profiles where role='OWNER'),
  'all six manifest roles are registered'
);

select extensions.is(
  (select count(*)::integer from public.ai_agent_registry
   where agent_key in ('system-cartographer','assistant-system-cartographer',
     'blomp-memory-manager','assistant-blomp-memory-manager',
     'execution-integration-main','assistant-supabase-integration')
     and runtime_status='CONFIGURED' and enabled=true and execution_mode='CONSULTATIVE'),
  6 * (select count(*)::integer from public.profiles where role='OWNER'),
  'all six roles remain enabled but CONFIGURED and consultative'
);

select extensions.is(
  (select count(*)::integer from public.ai_agent_assistant_links l
   join public.ai_agent_registry a on a.id=l.assistant_agent_id
   where a.agent_key in ('assistant-system-cartographer',
     'assistant-blomp-memory-manager','assistant-supabase-integration')),
  3 * (select count(*)::integer from public.profiles where role='OWNER'),
  'all three assistant-to-primary links are created'
);

select extensions.is(
  (select count(*)::integer from public.ai_agent_permission_grants g
   join public.ai_agent_registry a on a.id=g.agent_id
   where a.agent_key in ('system-cartographer','assistant-system-cartographer',
     'blomp-memory-manager','assistant-blomp-memory-manager',
     'execution-integration-main','assistant-supabase-integration')),
  64 * (select count(*)::integer from public.profiles where role='OWNER'),
  'only the manifest-declared read-only permission grants are added'
);

select extensions.is(
  (select count(*)::integer from public.ai_agent_permission_grants g
   join public.ai_agent_registry a on a.id=g.agent_id
   join public.ai_permission_catalog c on c.code=g.permission_code
   where a.agent_key in ('system-cartographer','assistant-system-cartographer',
     'blomp-memory-manager','assistant-blomp-memory-manager',
     'execution-integration-main','assistant-supabase-integration')
     and (c.risk in ('high','critical') or c.requires_owner_approval)),
  0,
  'no high-risk or owner-approval permission is granted'
);

select extensions.is(
  (select count(*)::integer from public.ai_agent_registry
   where agent_key in ('system-cartographer','assistant-system-cartographer',
     'blomp-memory-manager','assistant-blomp-memory-manager',
     'execution-integration-main','assistant-supabase-integration')
     and supervisor_key='deputy-foreman'),
  6 * (select count(*)::integer from public.profiles where role='OWNER'),
  'all six roles report to deputy-foreman'
);

select * from extensions.finish();
