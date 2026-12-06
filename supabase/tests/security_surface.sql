-- Regression tests for CASH ZONE's current production security boundary.
-- Executed only in the disposable local Supabase migration workflow.
-- These assertions intentionally preserve backend-only tables without public policies.

create extension if not exists pgtap with schema extensions;
select extensions.plan(15);

select extensions.ok(
  not exists (
    select 1
    from unnest(array[
      'ayet_reward_events',
      'integration_admin_audit',
      'integration_admin_operations',
      'prediction_agent_usage',
      'private_chat_usage',
      'telegram_accounts'
    ]) expected(table_name)
    where not exists (
      select 1
      from pg_class c
      join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public'
        and c.relname=expected.table_name
        and c.relkind='r'
        and c.relrowsecurity
    )
  ),
  'all six backend-only tables exist with RLS enabled'
);

select extensions.ok(
  not exists (
    select 1
    from unnest(array[
      'ayet_reward_events',
      'integration_admin_audit',
      'integration_admin_operations',
      'prediction_agent_usage',
      'private_chat_usage',
      'telegram_accounts'
    ]) expected(table_name)
    join pg_namespace n on n.nspname='public'
    join pg_class c on c.relnamespace=n.oid and c.relname=expected.table_name
    join pg_policy pol on pol.polrelid=c.oid
  ),
  'backend-only tables do not receive accidental client policies'
);

select extensions.ok(
  not exists (
    select 1
    from unnest(array[
      'ayet_reward_events',
      'integration_admin_audit',
      'integration_admin_operations',
      'prediction_agent_usage',
      'private_chat_usage',
      'telegram_accounts'
    ]) expected(table_name)
    join pg_namespace n on n.nspname='public'
    join pg_class c on c.relnamespace=n.oid and c.relname=expected.table_name
    where has_table_privilege('authenticated',c.oid,'SELECT')
       or has_table_privilege('authenticated',c.oid,'INSERT')
       or has_table_privilege('authenticated',c.oid,'UPDATE')
       or has_table_privilege('authenticated',c.oid,'DELETE')
       or has_table_privilege('anon',c.oid,'SELECT')
       or has_table_privilege('anon',c.oid,'INSERT')
       or has_table_privilege('anon',c.oid,'UPDATE')
       or has_table_privilege('anon',c.oid,'DELETE')
  ),
  'anon and authenticated cannot access backend-only tables directly'
);

select extensions.ok(
  not exists (
    select 1
    from unnest(array[
      'ayet_reward_events',
      'integration_admin_audit',
      'integration_admin_operations',
      'prediction_agent_usage',
      'private_chat_usage',
      'telegram_accounts'
    ]) expected(table_name)
    join pg_namespace n on n.nspname='public'
    join pg_class c on c.relnamespace=n.oid and c.relname=expected.table_name
    where not has_table_privilege('service_role',c.oid,'SELECT')
       or not has_table_privilege('service_role',c.oid,'INSERT')
       or not has_table_privilege('service_role',c.oid,'UPDATE')
       or not has_table_privilege('service_role',c.oid,'DELETE')
  ),
  'service_role retains required backend table privileges'
);

select extensions.ok(
  not has_schema_privilege('authenticated','public','CREATE')
  and not has_schema_privilege('anon','public','CREATE')
  and not has_schema_privilege('public','public','CREATE'),
  'client roles and PUBLIC cannot create objects in public schema'
);

select extensions.ok(
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and p.prosecdef
      and not (
        coalesce(p.proconfig, '{}'::text[]) @> ARRAY['search_path=""']::text[]
        or exists (
          select 1
          from unnest(coalesce(p.proconfig, '{}'::text[])) cfg
          where cfg = 'search_path=pg_catalog, public, auth, pg_temp'
        )
      )
  ),
  'all public SECURITY DEFINER functions use the hardened search_path with pg_temp last'
);

select extensions.ok(
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and p.prosecdef
      and has_function_privilege('anon',p.oid,'EXECUTE')
  ),
  'anon cannot execute public SECURITY DEFINER functions'
);

select extensions.ok(
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and p.prosecdef
      and has_function_privilege('authenticated',p.oid,'EXECUTE')
      and lower(pg_get_functiondef(p.oid)) not like '%auth.uid(%'
      and lower(pg_get_functiondef(p.oid)) not like '%public.is_owner(%'
      and lower(pg_get_functiondef(p.oid)) not like '%public.is_privileged(%'
      and lower(pg_get_functiondef(p.oid)) not like '%public.is_owner_aal2(%'
  ),
  'authenticated SECURITY DEFINER RPCs include an identity or OWNER guard'
);

select extensions.ok(
  not exists (
    select 1
    from pg_policy pol
    join pg_class c on c.oid=pol.polrelid
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public'
      and (
        coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') like '%is_owner()%'
        or coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') like '%is_privileged()%'
        or coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), '') like '%is_owner()%'
        or coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), '') like '%is_privileged()%'
      )
  ),
  'public RLS policies no longer grant OWNER access through AAL1-only helpers'
);

select extensions.ok(
  has_function_privilege('service_role','public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)'::regprocedure,'EXECUTE')
  and not has_function_privilege('authenticated','public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)'::regprocedure,'EXECUTE')
  and not has_function_privilege('anon','public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)'::regprocedure,'EXECUTE'),
  'AYET reward callback RPC is restricted to service_role'
);

select extensions.ok(
  not exists (
    select 1
    from unnest(array[
      'public.credit_free(uuid,numeric,text,text,jsonb)',
      'public.record_owner_bonus(numeric,text,text)',
      'public.record_referral_commission(uuid,uuid,numeric,numeric,text)',
      'public.verify_ad_view(text,uuid)'
    ]) signature
    where has_function_privilege('authenticated',to_regprocedure(signature),'EXECUTE')
       or has_function_privilege('anon',to_regprocedure(signature),'EXECUTE')
       or not has_function_privilege('service_role',to_regprocedure(signature),'EXECUTE')
  ),
  'server-only reward and commission RPCs remain restricted to service_role'
);

select extensions.diag(
  'backend-only tables missing from public: ' || coalesce((
    select string_agg(expected.table_name, ', ' order by expected.table_name)
    from unnest(array[
      'ai_agent_assistant_links','ai_agent_permission_grants','ai_agent_registry',
      'ai_memory_audit','ai_memory_records','ai_permission_audit','ai_permission_catalog',
      'ayet_reward_events','integration_admin_audit','integration_admin_operations',
      'memory_storage_accounts','memory_storage_accounts_audit','memory_storage_audit',
      'memory_storage_objects','memory_storage_routes','memory_storage_settings',
      'owner_account_members','owner_agent_resource_locks','owner_agent_specialists',
      'owner_architecture_config_revisions','owner_architecture_configs',
      'owner_architecture_snapshots','owner_telegram_links','prediction_agent_usage',
      'private_chat_usage','telegram_accounts','user_assistant_usage'
    ]) expected(table_name)
    left join pg_namespace n on n.nspname='public'
    left join pg_class c on c.relnamespace=n.oid and c.relname=expected.table_name
    where c.oid is null or n.oid is null
  ), 'none')
);
select extensions.diag(
  'backend-only tables with RLS disabled or wrong relkind: ' || coalesce((
    select string_agg(expected.table_name || ':' || coalesce(c.relkind::text,'missing') || ':rls=' || coalesce(c.relrowsecurity::text,'missing'), ', ' order by expected.table_name)
    from unnest(array[
      'ai_agent_assistant_links','ai_agent_permission_grants','ai_agent_registry',
      'ai_memory_audit','ai_memory_records','ai_permission_audit','ai_permission_catalog',
      'ayet_reward_events','integration_admin_audit','integration_admin_operations',
      'memory_storage_accounts','memory_storage_accounts_audit','memory_storage_audit',
      'memory_storage_objects','memory_storage_routes','memory_storage_settings',
      'owner_account_members','owner_agent_resource_locks','owner_agent_specialists',
      'owner_architecture_config_revisions','owner_architecture_configs',
      'owner_architecture_snapshots','owner_telegram_links','prediction_agent_usage',
      'private_chat_usage','telegram_accounts','user_assistant_usage'
    ]) expected(table_name)
    left join pg_namespace n on n.nspname='public'
    left join pg_class c on c.relnamespace=n.oid and c.relname=expected.table_name
    where c.oid is not null and (n.oid is null or c.relkind<>'r' or not c.relrowsecurity)
  ), 'none')
);


select extensions.ok(
  not exists (
    select 1
    from unnest(array[
      'ai_agent_assistant_links','ai_agent_permission_grants','ai_agent_registry',
      'ai_memory_audit','ai_memory_records','ai_permission_audit','ai_permission_catalog',
      'ayet_reward_events','integration_admin_audit','integration_admin_operations',
      'memory_storage_accounts','memory_storage_accounts_audit','memory_storage_audit',
      'memory_storage_objects','memory_storage_routes','memory_storage_settings',
      'owner_account_members','owner_agent_resource_locks','owner_agent_specialists',
      'owner_architecture_config_revisions','owner_architecture_configs',
      'owner_architecture_snapshots','owner_telegram_links','prediction_agent_usage',
      'private_chat_usage','telegram_accounts','user_assistant_usage'
    ]) expected(table_name)
    left join pg_namespace n on n.nspname='public'
    left join pg_class c on c.relnamespace=n.oid and c.relname=expected.table_name and c.relkind='r'
    where c.oid is null or n.oid is null or not c.relrowsecurity
  ),
  'all 27 backend-only tables exist in public with RLS enabled'
);

select extensions.ok(
  not exists (
    select 1
    from unnest(array[
      'ai_agent_assistant_links','ai_agent_permission_grants','ai_agent_registry',
      'ai_memory_audit','ai_memory_records','ai_permission_audit','ai_permission_catalog',
      'ayet_reward_events','integration_admin_audit','integration_admin_operations',
      'memory_storage_accounts','memory_storage_accounts_audit','memory_storage_audit',
      'memory_storage_objects','memory_storage_routes','memory_storage_settings',
      'owner_account_members','owner_agent_resource_locks','owner_agent_specialists',
      'owner_architecture_config_revisions','owner_architecture_configs',
      'owner_architecture_snapshots','owner_telegram_links','prediction_agent_usage',
      'private_chat_usage','telegram_accounts','user_assistant_usage'
    ]) expected(table_name)
    join pg_namespace n on n.nspname='public'
    join pg_class c on c.relnamespace=n.oid and c.relname=expected.table_name and c.relkind='r'
    join pg_policy pol on pol.polrelid=c.oid
  ),
  'the 27 backend-only tables have no client RLS policies'
);

select extensions.ok(
  not exists (
    select 1
    from unnest(array[
      'ai_agent_assistant_links','ai_agent_permission_grants','ai_agent_registry',
      'ai_memory_audit','ai_memory_records','ai_permission_audit','ai_permission_catalog',
      'ayet_reward_events','integration_admin_audit','integration_admin_operations',
      'memory_storage_accounts','memory_storage_accounts_audit','memory_storage_audit',
      'memory_storage_objects','memory_storage_routes','memory_storage_settings',
      'owner_account_members','owner_agent_resource_locks','owner_agent_specialists',
      'owner_architecture_config_revisions','owner_architecture_configs',
      'owner_architecture_snapshots','owner_telegram_links','prediction_agent_usage',
      'private_chat_usage','telegram_accounts','user_assistant_usage'
    ]) expected(table_name)
    join pg_namespace n on n.nspname='public'
    join pg_class c on c.relnamespace=n.oid and c.relname=expected.table_name and c.relkind='r'
    where has_table_privilege('anon',c.oid,'SELECT')
       or has_table_privilege('anon',c.oid,'INSERT')
       or has_table_privilege('anon',c.oid,'UPDATE')
       or has_table_privilege('anon',c.oid,'DELETE')
       or has_table_privilege('authenticated',c.oid,'SELECT')
       or has_table_privilege('authenticated',c.oid,'INSERT')
       or has_table_privilege('authenticated',c.oid,'UPDATE')
       or has_table_privilege('authenticated',c.oid,'DELETE')
  ),
  'anon and authenticated have no direct DML or SELECT grants on the 27 tables'
);

select extensions.ok(
  not exists (
    select 1
    from unnest(array[
      'ai_agent_assistant_links','ai_agent_permission_grants','ai_agent_registry',
      'ai_memory_audit','ai_memory_records','ai_permission_audit','ai_permission_catalog',
      'ayet_reward_events','integration_admin_audit','integration_admin_operations',
      'memory_storage_accounts','memory_storage_accounts_audit','memory_storage_audit',
      'memory_storage_objects','memory_storage_routes','memory_storage_settings',
      'owner_account_members','owner_agent_resource_locks','owner_agent_specialists',
      'owner_architecture_config_revisions','owner_architecture_configs',
      'owner_architecture_snapshots','owner_telegram_links','prediction_agent_usage',
      'private_chat_usage','telegram_accounts','user_assistant_usage'
    ]) expected(table_name)
    join pg_namespace n on n.nspname='public'
    join pg_class c on c.relnamespace=n.oid and c.relname=expected.table_name and c.relkind='r'
    where not has_table_privilege('service_role',c.oid,'SELECT')
  ),
  'service_role retains SELECT access to all 27 backend-only tables'
);

select * from extensions.finish();
