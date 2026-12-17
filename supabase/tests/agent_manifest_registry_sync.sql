-- Exercise the manifest reconciliation against a real disposable OWNER fixture.
create extension if not exists pgtap with schema extensions;
select extensions.plan(14);

create temporary table agent_manifest_test_owner (id uuid primary key) on commit preserve rows;
create temporary table agent_manifest_test_non_owner (id uuid primary key) on commit preserve rows;

do $fixture$
declare
  v_owner_id uuid := gen_random_uuid();
begin
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values (
    v_owner_id, '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'cz-agent-registry-' || v_owner_id::text || '@example.invalid',
    '', now(), '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Disposable OWNER test"}'::jsonb, now(), now()
  );
  update public.profiles set role = 'OWNER' where id = v_owner_id;
  insert into agent_manifest_test_owner(id) values (v_owner_id);
  perform public.owner_reconcile_manifest_roles(v_owner_id);

  v_owner_id := gen_random_uuid();
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values (
    v_owner_id, '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'cz-agent-registry-non-owner-' || v_owner_id::text || '@example.invalid',
    '', now(), '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Disposable non-OWNER test"}'::jsonb, now(), now()
  );
  insert into agent_manifest_test_non_owner(id) values (v_owner_id);
end;
$fixture$;

select extensions.ok(
  to_regprocedure('public.owner_reconcile_manifest_roles(uuid)') is not null,
  'OWNER manifest reconciliation function exists'
);

select extensions.ok(
  not has_function_privilege('anon','public.owner_reconcile_manifest_roles(uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.owner_reconcile_manifest_roles(uuid)','EXECUTE')
  and not has_function_privilege('service_role','public.owner_reconcile_manifest_roles(uuid)','EXECUTE'),
  'manifest reconciliation is migration-owner-only; runtime API roles cannot rewrite the frozen registry'
);

select extensions.ok(
  exists (
    select 1 from public.profiles p
    join agent_manifest_test_non_owner n on n.id = p.id
    where p.role <> 'OWNER'
  ),
  'the negative fixture is a real non-OWNER profile'
);

select extensions.throws_ok(
  $query$ select public.owner_reconcile_manifest_roles((select id from agent_manifest_test_non_owner)) $query$,
  'P0001', 'OWNER profile required',
  'reconciliation rejects an existing non-OWNER profile'
);

select extensions.is(
  (select count(*)::integer from public.ai_agent_registry a
   join agent_manifest_test_owner o on o.id = a.owner_id
   where a.agent_key in ('system-cartographer','assistant-system-cartographer',
     'blomp-memory-manager','assistant-blomp-memory-manager',
     'execution-integration-main','assistant-supabase-integration','strategy-planning','assistant-strategy-planning')),
  8,
  'all eight manifest roles are registered for the disposable OWNER'
);

select extensions.is(
  (select count(*)::integer from public.ai_agent_registry a
   join agent_manifest_test_owner o on o.id = a.owner_id
   where a.agent_key in ('system-cartographer','assistant-system-cartographer',
     'blomp-memory-manager','assistant-blomp-memory-manager',
     'execution-integration-main','assistant-supabase-integration','strategy-planning','assistant-strategy-planning')
     and a.runtime_status = 'CONFIGURED'
     and a.execution_mode = 'CONSULTATIVE'
     and ((a.agent_key in ('strategy-planning','assistant-strategy-planning') and a.enabled = false)
       or (a.agent_key not in ('strategy-planning','assistant-strategy-planning') and a.enabled = true))),
  8,
  'all eight roles remain CONFIGURED and consultative; strategy roles remain disabled pending OWNER approval'
);

select extensions.is(
  (select count(*)::integer from public.ai_agent_registry a
   join agent_manifest_test_owner o on o.id = a.owner_id
   where a.agent_key = 'strategy-planning'
     and a.enabled = false
     and a.runtime_status = 'CONFIGURED'
     and a.execution_mode = 'CONSULTATIVE'),
  1,
  'strategy specialist is registered but not eligible for execution before OWNER approval'
);

select extensions.is(
  (select count(*)::integer from public.ai_agent_registry a
   join agent_manifest_test_owner o on o.id = a.owner_id
   where a.agent_key in ('strategy-planning','assistant-strategy-planning')
     and a.enabled = false
     and a.runtime_status = 'CONFIGURED'
     and a.execution_mode = 'CONSULTATIVE'),
  2,
  'strategy primary and counter-auditor remain disabled until explicit OWNER approval'
);

select extensions.is(
  (select count(*)::integer from public.ai_agent_assistant_links l
   join agent_manifest_test_owner o on o.id = l.owner_id
   join public.ai_agent_registry a on a.id = l.assistant_agent_id
   where a.agent_key in ('assistant-system-cartographer',
     'assistant-blomp-memory-manager','assistant-supabase-integration','assistant-strategy-planning')),
  4,
  'all four assistant-to-primary links are created'
);

select extensions.is(
  (select count(*)::integer from public.ai_agent_permission_grants g
   join agent_manifest_test_owner o on o.id = g.owner_id
   join public.ai_agent_registry a on a.id = g.agent_id
   where a.agent_key in ('system-cartographer','assistant-system-cartographer',
     'blomp-memory-manager','assistant-blomp-memory-manager',
     'execution-integration-main','assistant-supabase-integration','strategy-planning','assistant-strategy-planning')),
  82,
  'only the 82 explicitly declared read-only grants are added'
);

select extensions.is(
  (select count(*)::integer from public.ai_agent_permission_grants g
   join agent_manifest_test_owner o on o.id = g.owner_id
   join public.ai_agent_registry a on a.id = g.agent_id
   join public.ai_permission_catalog c on c.code = g.permission_code
   where a.agent_key in ('system-cartographer','assistant-system-cartographer',
     'blomp-memory-manager','assistant-blomp-memory-manager',
     'execution-integration-main','assistant-supabase-integration','strategy-planning','assistant-strategy-planning')
     and (c.risk in ('high','critical') or c.requires_owner_approval)),
  0,
  'no high-risk or OWNER-approval permission is granted'
);

select extensions.is(
  (select count(*)::integer from public.ai_agent_registry a
   join agent_manifest_test_owner o on o.id = a.owner_id
   where a.agent_key in ('system-cartographer','assistant-system-cartographer',
     'blomp-memory-manager','assistant-blomp-memory-manager',
     'execution-integration-main','assistant-supabase-integration','strategy-planning','assistant-strategy-planning')
     and a.supervisor_key = 'deputy-foreman'),
  8,
  'all eight roles report to deputy-foreman'
);

do $$
begin
  perform public.owner_reconcile_manifest_roles((select id from agent_manifest_test_owner));
end;
$$;

select extensions.ok(
  (select count(*)::integer from public.ai_agent_registry a
   join agent_manifest_test_owner o on o.id = a.owner_id
   where a.agent_key in ('system-cartographer','assistant-system-cartographer',
     'blomp-memory-manager','assistant-blomp-memory-manager',
     'execution-integration-main','assistant-supabase-integration','strategy-planning','assistant-strategy-planning')) = 8
  and (select count(*)::integer from public.ai_agent_permission_grants g
   join agent_manifest_test_owner o on o.id = g.owner_id
   join public.ai_agent_registry a on a.id = g.agent_id
   where a.agent_key in ('system-cartographer','assistant-system-cartographer',
     'blomp-memory-manager','assistant-blomp-memory-manager',
     'execution-integration-main','assistant-supabase-integration','strategy-planning','assistant-strategy-planning')) = 82,
  'retries remain idempotent without duplicate role rows or permission grants'
);

select extensions.ok(
  exists (
    select 1 from pg_proc p
    where p.oid = 'public.owner_reconcile_manifest_roles(uuid)'::regprocedure
      and p.prosecdef
      and array_to_string(p.proconfig, ',') like '%search_path=pg_catalog, public, auth, pg_temp%'
  ),
  'reconciliation function is SECURITY DEFINER with a pinned search_path'
);

delete from auth.users where id in (
  select id from agent_manifest_test_owner
  union all
  select id from agent_manifest_test_non_owner
);
drop table agent_manifest_test_non_owner;
drop table agent_manifest_test_owner;
select * from extensions.finish();
