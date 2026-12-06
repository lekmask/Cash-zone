-- Read-only verification for the CASH ZONE orchestration structure lock.
-- Run after migrations 20261205234948, 20261205235728 and 20261206000122.
begin;

do $$
declare
  table_name text;
  function_signature text;
begin
  foreach table_name in array array[
    'public.ai_agent_registry',
    'public.ai_agent_permission_grants',
    'public.ai_agent_assistant_links',
    'public.ai_permission_catalog',
    'public.owner_architecture_configs',
    'public.owner_architecture_config_revisions',
    'public.owner_agent_specialists',
    'public.owner_architecture_snapshots'
  ] loop
    if not has_table_privilege('service_role', table_name, 'SELECT') then
      raise exception 'service_role lost read access to %', table_name;
    end if;
    if has_table_privilege('service_role', table_name, 'INSERT')
       or has_table_privilege('service_role', table_name, 'UPDATE')
       or has_table_privilege('service_role', table_name, 'DELETE')
       or has_table_privilege('service_role', table_name, 'TRUNCATE') then
      raise exception 'service_role still has direct write access to %', table_name;
    end if;
    if has_table_privilege('authenticated', table_name, 'INSERT')
       or has_table_privilege('authenticated', table_name, 'UPDATE')
       or has_table_privilege('authenticated', table_name, 'DELETE')
       or has_table_privilege('anon', table_name, 'INSERT')
       or has_table_privilege('anon', table_name, 'UPDATE')
       or has_table_privilege('anon', table_name, 'DELETE') then
      raise exception 'API client role still has write access to %', table_name;
    end if;
  end loop;

  foreach function_signature in array array[
    'public.owner_save_architecture_config(uuid,uuid,bigint,jsonb)',
    'public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb)',
    'public.owner_sync_ai_agent_permissions_base(uuid,uuid,jsonb,jsonb)'
  ] loop
    if has_function_privilege('service_role', function_signature, 'EXECUTE') then
      raise exception 'service_role can still execute mutation function %', function_signature;
    end if;
  end loop;

  if not has_function_privilege('service_role', 'public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb)', 'EXECUTE') then
    raise exception 'service_role must retain the read-only inspector RPC';
  end if;
  if has_function_privilege('authenticated', 'public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb)', 'EXECUTE')
     or has_function_privilege('anon', 'public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb)', 'EXECUTE') then
    raise exception 'read-only inspector RPC must not be callable by API clients';
  end if;
end;
$$;

select set_config('request.jwt.claim.role', 'service_role', true);
select set_config('request.jwt.claims', '{"role":"service_role"}', true);

do $$
declare
  v_owner uuid;
  v_before integer;
  v_after integer;
  v_result jsonb;
begin
  select id into v_owner from public.profiles where role = 'OWNER' limit 1;
  if v_owner is not null then
    select count(*) into v_before from public.owner_agent_specialists;
    v_result := public.owner_architecture_inspect(v_owner, 'manual', null, '{}'::jsonb, '[]'::jsonb);
    select count(*) into v_after from public.owner_agent_specialists;
    if v_result->>'registry_mutated' <> 'false' then
      raise exception 'inspector did not report registry_mutated=false';
    end if;
    if v_after <> v_before then
      raise exception 'inspector modified the specialist roster';
    end if;
  end if;
end;
$$;

rollback;
