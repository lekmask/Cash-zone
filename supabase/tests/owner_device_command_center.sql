-- pgTAP regression checks for the server-only OWNER device command ledger.
-- Executed only by the disposable local Supabase migration workflow.

create extension if not exists pgtap with schema extensions;
select extensions.plan(3);

select extensions.ok(
  exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'owner_device_commands'
      and c.relrowsecurity
      and c.relforcerowsecurity
  ),
  'owner_device_commands has RLS and FORCE RLS enabled'
);

select extensions.ok(
  not has_table_privilege('anon', 'public.owner_device_commands', 'SELECT')
  and not has_table_privilege('authenticated', 'public.owner_device_commands', 'SELECT')
  and not has_table_privilege('anon', 'public.owner_device_commands', 'INSERT')
  and not has_table_privilege('authenticated', 'public.owner_device_commands', 'INSERT')
  and not has_table_privilege('anon', 'public.owner_device_commands', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.owner_device_commands', 'UPDATE')
  and not has_table_privilege('anon', 'public.owner_device_commands', 'DELETE')
  and not has_table_privilege('authenticated', 'public.owner_device_commands', 'DELETE'),
  'anon and authenticated have no direct table privileges'
);

select extensions.ok(
  has_table_privilege('service_role', 'public.owner_device_commands', 'SELECT')
  and has_table_privilege('service_role', 'public.owner_device_commands', 'INSERT')
  and has_table_privilege('service_role', 'public.owner_device_commands', 'UPDATE')
  and has_table_privilege('service_role', 'public.owner_device_commands', 'DELETE'),
  'service_role retains required server-side table privileges'
);

select * from extensions.finish();
