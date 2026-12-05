-- SQL regression checks for the server-only OWNER device command ledger.
begin;

do $$
declare
  v_rls boolean;
  v_force_rls boolean;
begin
  select c.relrowsecurity, c.relforcerowsecurity
    into v_rls, v_force_rls
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'owner_device_commands';

  if coalesce(v_rls, false) is not true or coalesce(v_force_rls, false) is not true then
    raise exception 'owner_device_commands must have RLS and FORCE RLS enabled';
  end if;

  if has_table_privilege('anon', 'public.owner_device_commands', 'SELECT')
     or has_table_privilege('authenticated', 'public.owner_device_commands', 'SELECT')
     or has_table_privilege('anon', 'public.owner_device_commands', 'INSERT')
     or has_table_privilege('authenticated', 'public.owner_device_commands', 'INSERT') then
    raise exception 'mobile roles must not have direct table access';
  end if;

  if not has_table_privilege('service_role', 'public.owner_device_commands', 'SELECT')
     or not has_table_privilege('service_role', 'public.owner_device_commands', 'INSERT') then
    raise exception 'service_role must have server-side table access';
  end if;
end
$$;

rollback;
