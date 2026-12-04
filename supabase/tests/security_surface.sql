-- Regression tests for CASH ZONE's current production security boundary.
-- Executed only in the disposable local Supabase migration workflow.
-- These assertions intentionally preserve backend-only tables without public policies.

create extension if not exists pgtap with schema extensions;
select extensions.plan(10);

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
    join pg_class c on c.relname=expected.table_name
    join pg_namespace n on n.oid=c.relnamespace and n.nspname='public'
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
    join pg_class c on c.relname=expected.table_name
    join pg_namespace n on n.oid=c.relnamespace and n.nspname='public'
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
    join pg_class c on c.relname=expected.table_name
    join pg_namespace n on n.oid=c.relnamespace and n.nspname='public'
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
      and (p.proconfig is null or not exists (
        select 1 from unnest(p.proconfig) cfg where cfg like 'search_path=%'
      ))
  ),
  'all public SECURITY DEFINER functions set an explicit search_path'
);

do $
declare r record;
begin
  for r in
    select p.oid::regprocedure::text as signature,
           has_function_privilege('anon',p.oid,'EXECUTE') as anon_exec,
           has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_exec,
           coalesce(array_to_string(p.proconfig, ', '), '<unset>') as function_config
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prosecdef
      and (has_function_privilege('anon',p.oid,'EXECUTE')
        or (has_function_privilege('authenticated',p.oid,'EXECUTE')
          and lower(pg_get_functiondef(p.oid)) not like '%auth.uid(%'
          and lower(pg_get_functiondef(p.oid)) not like '%public.is_owner(%'
          and lower(pg_get_functiondef(p.oid)) not like '%public.is_privileged(%'
      and lower(pg_get_functiondef(p.oid)) not like '%public.is_owner_aal2(%'
          and lower(pg_get_functiondef(p.oid)) not like '%public.is_owner_aal2(%')))
    order by p.proname
  loop
    raise notice 'SECURITY DEFINER audit: %, anon_exec=%, authenticated_exec=%, config=%',
      r.signature, r.anon_exec, r.authenticated_exec, r.function_config;
  end loop;
end;
$;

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
  ),
  'authenticated SECURITY DEFINER RPCs include an identity or OWNER guard'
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

select * from extensions.finish();
