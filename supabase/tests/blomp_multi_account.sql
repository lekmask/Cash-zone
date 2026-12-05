begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(14);

select extensions.ok(
  exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='memory_storage_accounts' and c.relrowsecurity),
  'Blomp account registry exists with RLS enabled'
);
select extensions.ok(
  exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='memory_storage_routes' and c.relrowsecurity),
  'logical namespace routing exists with RLS enabled'
);
select extensions.ok(
  not exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname in ('memory_storage_accounts','memory_storage_routes','memory_storage_accounts_audit')
      and (has_table_privilege('anon',c.oid,'SELECT') or has_table_privilege('anon',c.oid,'INSERT')
        or has_table_privilege('authenticated',c.oid,'SELECT') or has_table_privilege('authenticated',c.oid,'INSERT')
        or has_table_privilege('authenticated',c.oid,'UPDATE') or has_table_privilege('authenticated',c.oid,'DELETE'))
  ),
  'client roles cannot directly read or mutate Blomp account metadata'
);
select extensions.ok(
  not exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname in ('memory_storage_accounts','memory_storage_routes','memory_storage_accounts_audit')
      and (not has_table_privilege('service_role',c.oid,'SELECT') or not has_table_privilege('service_role',c.oid,'INSERT')
        or not has_table_privilege('service_role',c.oid,'UPDATE') or not has_table_privilege('service_role',c.oid,'DELETE'))
  ),
  'service_role retains required Blomp account metadata privileges'
);
select extensions.ok(
  has_function_privilege('service_role','public.owner_store_blomp_secret(text,text,text)','EXECUTE')
  and not has_function_privilege('authenticated','public.owner_store_blomp_secret(text,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.owner_store_blomp_secret(text,text,text)','EXECUTE'),
  'only service_role can create encrypted Blomp secrets'
);
select extensions.ok(
  has_function_privilege('service_role','public.owner_read_blomp_secret(uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.owner_read_blomp_secret(uuid)','EXECUTE')
  and not has_function_privilege('anon','public.owner_read_blomp_secret(uuid)','EXECUTE'),
  'only service_role can read decrypted Blomp credentials'
);
select extensions.ok(
  has_function_privilege('service_role','public.owner_set_blomp_storage_route(uuid,text,uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.owner_set_blomp_storage_route(uuid,text,uuid)','EXECUTE')
  and not has_function_privilege('anon','public.owner_set_blomp_storage_route(uuid,text,uuid)','EXECUTE'),
  'only service_role can change storage routes'
);
select extensions.ok(
  exists (select 1 from pg_constraint c
    where c.conrelid='public.memory_storage_routes'::regclass
      and c.conname='memory_storage_routes_pkey' and c.contype='p')
  and exists (select 1 from pg_indexes where schemaname='public' and indexname='memory_storage_routes_one_primary_idx'),
  'storage routing supports multiple accounts and one primary per namespace'
);
select extensions.ok(
  exists (select 1 from information_schema.columns where table_schema='public' and table_name='memory_storage_objects' and column_name='storage_account_id')
  and exists (select 1 from information_schema.columns where table_schema='public' and table_name='ai_memory_records' and column_name='storage_account_id'),
  'file and AI memory metadata retain the selected storage account'
);
select extensions.ok(
  exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='owner_store_blomp_secret' and p.prosecdef and p.proconfig @> array['search_path=pg_catalog, public, auth, pg_temp'])
  and exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='owner_read_blomp_secret' and p.prosecdef and p.proconfig @> array['search_path=pg_catalog, public, auth, pg_temp']),
  'Vault wrappers are SECURITY DEFINER with a pinned search_path'
);
select extensions.ok(
  not has_table_privilege('authenticated','vault.decrypted_secrets','SELECT')
  and not has_table_privilege('anon','vault.decrypted_secrets','SELECT'),
  'decrypted Vault view remains unavailable to client roles'
);
select extensions.ok(
  exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='memory_storage_settings' and c.relrowsecurity)
  and not has_table_privilege('authenticated','public.memory_storage_settings','SELECT')
  and has_table_privilege('service_role','public.memory_storage_settings','SELECT'),
  'storage write policy settings are private and service-role only'
);

select extensions.ok(
  exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='memory_storage_accounts_audit' and c.relrowsecurity),
  'Blomp account audit log exists with RLS enabled'
);
select extensions.ok(
  exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='owner_set_blomp_storage_route' and p.prosecdef
      and p.proconfig @> array['search_path=pg_catalog, public, auth, pg_temp']),
  'storage route RPC is SECURITY DEFINER with a pinned search_path'
);

select * from extensions.finish();
rollback;
