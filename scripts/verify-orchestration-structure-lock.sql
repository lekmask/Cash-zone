-- Read-only verification for the CASH ZONE orchestration structure lock.
-- Run after migrations 20261205234948_freeze_ai_orchestration_structure and 20261205235728_freeze_owner_specialist_roster.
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
    'public.owner_agent_specialists'
  ] loop
    if not has_table_privilege('service_role', table_name, 'SELECT') then
      raise exception 'service_role lost read access to %', table_name;
    end if;
    if has_table_privilege('service_role', table_name, 'INSERT')
       or has_table_privilege('service_role', table_name, 'UPDATE')
       or has_table_privilege('service_role', table_name, 'DELETE')
       or has_table_privilege('service_role', table_name, 'TRUNCATE') then
      raise exception 'service_role still has write access to %', table_name;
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
    'public.owner_sync_ai_agent_permissions_base(uuid,uuid,jsonb,jsonb)',
    'public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb)'
  ] loop
    if has_function_privilege('service_role', function_signature, 'EXECUTE') then
      raise exception 'service_role can still execute %', function_signature;
    end if;
  end loop;
end;
$$;
