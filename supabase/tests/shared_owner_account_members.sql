-- Regression coverage for the shared, MFA-gated OWNER workspace.
-- Runs only against the disposable local Supabase database.

create extension if not exists pgtap with schema extensions;
select extensions.plan(9);

select extensions.ok(
  exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public'
      and c.relname='owner_account_members'
      and c.relkind='r'
      and c.relrowsecurity
  ),
  'shared OWNER membership table exists with RLS enabled'
);

select extensions.ok(
  not has_table_privilege('anon','public.owner_account_members','SELECT')
  and not has_table_privilege('authenticated','public.owner_account_members','SELECT')
  and has_table_privilege('service_role','public.owner_account_members','SELECT')
  and has_table_privilege('service_role','public.owner_account_members','INSERT'),
  'membership mapping is private to service_role'
);

select extensions.ok(
  has_function_privilege('authenticated','public.current_owner_account_id()','EXECUTE')
  and not has_function_privilege('anon','public.current_owner_account_id()','EXECUTE'),
  'only authenticated users can call the canonical owner resolver'
);

select extensions.ok(
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and p.proname='current_owner_account_id'
      and p.prosecdef
      and p.provolatile='s'
      and pg_get_functiondef(p.oid) ilike '%profiles%'
      and pg_get_functiondef(p.oid) ilike '%role = ''OWNER''%'
      and pg_get_functiondef(p.oid) ilike '%aal2%'
      and pg_get_functiondef(p.oid) not ilike '%owner_account_members%'
  ),
  'canonical owner resolver is stable, security-definer, single-profile and AAL2-gated'
);

select extensions.ok(
  pg_get_functiondef('public.is_owner()'::regprocedure) ilike '%is_owner_aal2%'
  and pg_get_functiondef('public.is_owner_aal2()'::regprocedure) ilike '%aal2%'
  and pg_get_functiondef('public.is_owner_aal2()'::regprocedure) ilike '%profiles%'
  and pg_get_functiondef('public.is_owner_aal2()'::regprocedure) not ilike '%owner_account_members%',
  'legacy is_owner-based RPC and policy guards require AAL2 on the single OWNER profile'
);

select extensions.ok(
  exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='owner_agent_tasks'
      and policyname='owner manage agent tasks'
      and qual ilike '%current_owner_account_id%'
      and with_check ilike '%current_owner_account_id%'
  )
  and exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='owner_agent_messages'
      and policyname='owner read foreman messages'
      and qual ilike '%current_owner_account_id%'
  ),
  'task and foreman message policies use the canonical owner workspace'
);

select extensions.ok(
  exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='owner_agent_runtime_settings'
      and policyname='owner_agent_runtime_settings_owner_read'
      and qual ilike '%current_owner_account_id%'
  )
  and exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='owner_agent_runtime_settings'
      and policyname='owner_agent_runtime_settings_owner_insert'
      and with_check ilike '%current_owner_account_id%'
  )
  and exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='owner_agent_runtime_settings'
      and policyname='owner_agent_runtime_settings_owner_update'
      and qual ilike '%current_owner_account_id%'
      and with_check ilike '%current_owner_account_id%'
  ),
  'runtime settings policies resolve the same canonical owner'
);

select extensions.ok(
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and p.proname='owner_sync_ai_agent_permissions'
      and pg_get_functiondef(p.oid) ilike '%owner_account_members%'
      and pg_get_functiondef(p.oid) ilike '%p_actor_user_id%'
      and pg_get_functiondef(p.oid) ilike '%owner_sync_ai_agent_permissions_base%'
  ),
  'AI permission synchronization validates membership and preserves the acting identity'
);

select extensions.ok(
  (select count(*) in (0,2) from public.owner_account_members)
  and (
    (select count(*)=0 from public.owner_account_members)
    or (
      select count(*)=2
      from public.owner_account_members
      where owner_id='217fdcca-fdda-4231-ab64-9e6f6b6a2392'
        and member_user_id in (
          '217fdcca-fdda-4231-ab64-9e6f6b6a2392',
          '4e620104-e386-4f47-986e-7d063bbf0985'
        )
    )
  ),
  'clean test databases skip live identities; production mapping contains exactly Lek and Jenny'
);

select * from extensions.finish();
