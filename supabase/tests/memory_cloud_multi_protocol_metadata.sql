begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(15);

select extensions.ok(
  exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='memory_storage_accounts' and c.relrowsecurity),
  'storage account registry remains protected by RLS'
);
select extensions.ok(
  not has_table_privilege('anon','public.memory_storage_accounts','SELECT')
  and not has_table_privilege('authenticated','public.memory_storage_accounts','SELECT')
  and has_table_privilege('service_role','public.memory_storage_accounts','SELECT'),
  'account metadata remains server-only'
);
select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.memory_storage_accounts'::regclass
    and conname='memory_storage_accounts_protocol_provider_check'),
  'account provider and protocol are constrained together'
);
select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.memory_storage_accounts'::regclass
    and conname='memory_storage_accounts_host_key_fingerprint_check'),
  'SFTP host key fingerprint has a strict SHA256 format constraint'
);
select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.memory_storage_accounts'::regclass
    and conname='memory_storage_accounts_remote_root_check'),
  'remote roots reject traversal and duplicate separators'
);
select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.memory_storage_accounts'::regclass
    and conname='memory_storage_accounts_capabilities_check'),
  'provider capabilities are stored as a JSON object'
);
select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.memory_storage_objects'::regclass
    and conname='memory_storage_objects_provider_check'
    and pg_get_constraintdef(oid) like '%sftp%' and pg_get_constraintdef(oid) like '%ftps%'),
  'object index accepts only the explicitly supported provider identifiers'
);
select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.memory_storage_audit'::regclass
    and conname='memory_storage_audit_provider_check'
    and pg_get_constraintdef(oid) like '%sftp%' and pg_get_constraintdef(oid) like '%ftps%'),
  'audit registry accepts the same provider identifiers'
);
select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.memory_storage_accounts'::regclass
    and conname='memory_storage_accounts_protocol_provider_check'
    and pg_get_constraintdef(oid) like '%storage.blomp.com%'
    and pg_get_constraintdef(oid) like '%us-east-1%'),
  'legacy Blomp S3 endpoint and region remain enforced'
);
select extensions.ok(
  not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='memory_storage_accounts'
      and column_name in ('password','secret','private_key','access_key','secret_access_key')
  ),
  'provider secrets are not stored in account metadata columns'
);
select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.memory_storage_accounts'::regclass
    and conname='memory_storage_accounts_active_secret_check'),
  'ACTIVE accounts still require a Vault secret reference'
);
select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.memory_storage_routes'::regclass
    and conname='memory_storage_routes_owner_id_storage_account_id_fkey'),
  'existing owner-scoped routing foreign key is preserved'
);

select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.memory_storage_objects'::regclass
    and conname='memory_storage_objects_account_provider_fkey'),
  'object provider must match its referenced storage account'
);
select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.memory_storage_audit'::regclass
    and conname='memory_storage_audit_account_provider_fkey'),
  'audit provider must match its referenced storage account'
);
select extensions.ok(
  exists (select 1 from pg_indexes where schemaname='public'
    and indexname='memory_storage_objects_account_object_key_key')
  and exists (select 1 from pg_indexes where schemaname='public'
    and indexname='memory_storage_objects_legacy_provider_object_key_key'),
  'object uniqueness is scoped to account while preserving legacy rows'
);
select * from extensions.finish();
rollback;
