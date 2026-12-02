-- Read-only assertions for the server-side architecture inspector.
-- Run only after applying the inspector migration to a disposable local/staging database.

begin;

do $test$
declare
  v_function oid;
begin
  if not exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='owner_agent_specialists'
      and c.relrowsecurity
  ) then
    raise exception 'Specialist registry must have RLS enabled';
  end if;

  if not exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='owner_architecture_snapshots'
      and c.relrowsecurity
  ) then
    raise exception 'Architecture snapshots must have RLS enabled';
  end if;

  if has_table_privilege('authenticated','public.owner_agent_specialists','SELECT')
     or has_table_privilege('authenticated','public.owner_architecture_snapshots','SELECT') then
    raise exception 'Authenticated role must not read server-only inspector tables';
  end if;

  if not has_table_privilege('service_role','public.owner_agent_specialists','SELECT')
     or not has_table_privilege('service_role','public.owner_architecture_snapshots','INSERT') then
    raise exception 'Service role is missing required inspector table privileges';
  end if;

  v_function := 'public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb)'::regprocedure;
  if not (select prosecdef from pg_proc where oid=v_function) then
    raise exception 'Inspector RPC must be SECURITY DEFINER';
  end if;

  if has_function_privilege('authenticated',v_function,'EXECUTE')
     or has_function_privilege('anon',v_function,'EXECUTE') then
    raise exception 'Client roles must not execute the inspector RPC';
  end if;

  if not has_function_privilege('service_role',v_function,'EXECUTE') then
    raise exception 'Service role must execute the inspector RPC';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='owner_agent_specialists'
      and column_name='keywords' and data_type='ARRAY'
  ) then
    raise exception 'Specialist activation keywords column is missing';
  end if;

  if not exists (
    select 1 from pg_indexes
    where schemaname='public' and indexname='owner_agent_specialists_active_team_idx'
  ) then
    raise exception 'Active specialist lookup index is missing';
  end if;
end
$test$;

rollback;
