-- pgTAP assertions for the server-side architecture inspector.
-- Executed only by the disposable local Supabase migration workflow.

create extension if not exists pgtap with schema extensions;
select extensions.plan(9);

select extensions.ok(
  exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='owner_agent_specialists' and c.relrowsecurity),
  'specialist registry has RLS enabled'
);

select extensions.ok(
  exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='owner_architecture_snapshots' and c.relrowsecurity),
  'architecture snapshots have RLS enabled'
);

select extensions.ok(
  not has_table_privilege('authenticated','public.owner_agent_specialists','SELECT')
  and not has_table_privilege('authenticated','public.owner_architecture_snapshots','SELECT'),
  'authenticated cannot read inspector tables'
);

select extensions.ok(
  has_table_privilege('service_role','public.owner_agent_specialists','SELECT')
  and not has_table_privilege('service_role','public.owner_agent_specialists','INSERT')
  and not has_table_privilege('service_role','public.owner_agent_specialists','UPDATE')
  and not has_table_privilege('service_role','public.owner_agent_specialists','DELETE')
  and has_table_privilege('service_role','public.owner_architecture_snapshots','SELECT')
  and not has_table_privilege('service_role','public.owner_architecture_snapshots','INSERT')
  and not has_table_privilege('service_role','public.owner_architecture_snapshots','UPDATE')
  and not has_table_privilege('service_role','public.owner_architecture_snapshots','DELETE'),
  'service_role can read inspector tables but has no direct write privileges'
);

select extensions.ok(
  (select prosecdef from pg_proc
    where oid='public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb)'::regprocedure),
  'inspector RPC uses SECURITY DEFINER'
);

select extensions.ok(
  not has_function_privilege('authenticated','public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb)'::regprocedure,'EXECUTE')
  and not has_function_privilege('anon','public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb)'::regprocedure,'EXECUTE'),
  'client roles cannot execute inspector RPC'
);

select extensions.ok(
  has_function_privilege('service_role','public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb)'::regprocedure,'EXECUTE'),
  'service_role can execute inspector RPC'
);

select extensions.ok(
  exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='owner_agent_specialists'
      and column_name='keywords' and data_type='ARRAY'),
  'specialist keywords array column exists'
);

select extensions.ok(
  exists (select 1 from pg_indexes
    where schemaname='public' and indexname='owner_agent_specialists_active_team_idx'),
  'active specialist lookup index exists'
);

select * from extensions.finish();
