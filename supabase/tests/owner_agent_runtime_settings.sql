-- Regression tests for OWNER AI runtime concurrency controls.
-- Executed only in the disposable local Supabase migration workflow.

create extension if not exists pgtap with schema extensions;
select extensions.plan(5);

select extensions.ok(
  exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public'
      and c.relname='owner_agent_runtime_settings'
      and c.relkind='r'
      and c.relrowsecurity
  ),
  'OWNER AI runtime settings table exists with RLS enabled'
);

select extensions.ok(
  has_table_privilege('authenticated','public.owner_agent_runtime_settings','SELECT')
  and has_table_privilege('authenticated','public.owner_agent_runtime_settings','INSERT')
  and has_table_privilege('authenticated','public.owner_agent_runtime_settings','UPDATE')
  and not has_table_privilege('authenticated','public.owner_agent_runtime_settings','DELETE')
  and not has_table_privilege('anon','public.owner_agent_runtime_settings','SELECT')
  and not has_table_privilege('anon','public.owner_agent_runtime_settings','INSERT')
  and not has_table_privilege('anon','public.owner_agent_runtime_settings','UPDATE')
  and not has_table_privilege('anon','public.owner_agent_runtime_settings','DELETE'),
  'only authenticated sessions receive read/insert/update grants; no client delete'
);

select extensions.ok(
  (select count(*)=3 from pg_policies
   where schemaname='public'
     and tablename='owner_agent_runtime_settings'
     and policyname in (
       'owner_agent_runtime_settings_owner_read',
       'owner_agent_runtime_settings_owner_insert',
       'owner_agent_runtime_settings_owner_update'
     )),
  'OWNER read, insert and update policies are all present'
);

select extensions.ok(
  exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename='owner_agent_runtime_settings'
      and policyname='owner_agent_runtime_settings_owner_insert'
      and with_check ilike '%current_owner_account_id%'
      and with_check ilike '%is_owner_aal2%'
  )
  and exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename='owner_agent_runtime_settings'
      and policyname='owner_agent_runtime_settings_owner_update'
      and qual ilike '%current_owner_account_id%'
      and qual ilike '%is_owner_aal2%'
      and with_check ilike '%current_owner_account_id%'
      and with_check ilike '%is_owner_aal2%'
  ),
  'writes require the mapped OWNER identity and AAL2 MFA'
);

select extensions.ok(
  exists (
    select 1 from pg_constraint con
    join pg_class c on c.oid=con.conrelid
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public'
      and c.relname='owner_agent_runtime_settings'
      and con.contype='c'
      and pg_get_constraintdef(con.oid) ilike '%max_model_concurrency%'
      and pg_get_constraintdef(con.oid) ilike '%1%'
      and pg_get_constraintdef(con.oid) ilike '%3%'
  ),
  'server concurrency setting is constrained to the safe 1..3 range'
);

select * from extensions.finish();
