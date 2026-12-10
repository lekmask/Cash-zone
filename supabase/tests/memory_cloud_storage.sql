-- pgTAP contract tests for the backend-only Memory Cloud metadata schema.
-- This file runs only against the disposable local Supabase stack in CI.
create extension if not exists pgtap with schema extensions;
select extensions.plan(10);

select extensions.ok(
  to_regclass('public.memory_storage_objects') is not null
  and to_regclass('public.memory_storage_audit') is not null,
  'both Memory Cloud metadata tables exist'
);

select extensions.ok(
  (select relrowsecurity from pg_class where oid='public.memory_storage_objects'::regclass)
  and (select relrowsecurity from pg_class where oid='public.memory_storage_audit'::regclass),
  'RLS is enabled on both Memory Cloud tables'
);

select extensions.ok(
  not has_table_privilege('authenticated','public.memory_storage_objects','SELECT')
  and not has_table_privilege('authenticated','public.memory_storage_objects','INSERT')
  and not has_table_privilege('authenticated','public.memory_storage_objects','UPDATE')
  and not has_table_privilege('authenticated','public.memory_storage_objects','DELETE')
  and not has_table_privilege('authenticated','public.memory_storage_audit','SELECT')
  and not has_table_privilege('authenticated','public.memory_storage_audit','INSERT')
  and not has_table_privilege('authenticated','public.memory_storage_audit','UPDATE')
  and not has_table_privilege('authenticated','public.memory_storage_audit','DELETE'),
  'authenticated clients have no direct privileges on Memory Cloud tables'
);

select extensions.ok(
  not has_table_privilege('anon','public.memory_storage_objects','SELECT')
  and not has_table_privilege('anon','public.memory_storage_objects','INSERT')
  and not has_table_privilege('anon','public.memory_storage_audit','SELECT')
  and not has_table_privilege('anon','public.memory_storage_audit','INSERT'),
  'anonymous clients have no direct privileges on Memory Cloud tables'
);

select extensions.ok(
  has_table_privilege('service_role','public.memory_storage_objects','SELECT')
  and has_table_privilege('service_role','public.memory_storage_objects','INSERT')
  and has_table_privilege('service_role','public.memory_storage_objects','UPDATE')
  and has_table_privilege('service_role','public.memory_storage_objects','DELETE')
  and has_table_privilege('service_role','public.memory_storage_audit','SELECT')
  and has_table_privilege('service_role','public.memory_storage_audit','INSERT'),
  'service_role retains required server-side table privileges'
);

select extensions.ok(
  not exists (
    select 1 from pg_policy
    where polrelid in (
      'public.memory_storage_objects'::regclass,
      'public.memory_storage_audit'::regclass
    )
  ),
  'Memory Cloud tables have no client-facing RLS policies'
);

select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.memory_storage_objects'::regclass and conname='memory_storage_objects_key_format_check')
  and exists (select 1 from pg_constraint where conrelid='public.memory_storage_objects'::regclass and conname='memory_storage_objects_key_namespace_check')
  and exists (select 1 from pg_constraint where conrelid='public.memory_storage_objects'::regclass and pg_get_constraintdef(oid) like '%4194304%'),
  'object key namespace and 4 MiB size constraints exist'
);

select extensions.ok(
  exists (select 1 from pg_indexes where schemaname='public' and indexname='memory_storage_objects_owner_created_idx')
  and exists (select 1 from pg_indexes where schemaname='public' and indexname='memory_storage_objects_space_idx')
  and exists (select 1 from pg_indexes where schemaname='public' and indexname='memory_storage_audit_owner_created_idx'),
  'Memory Cloud lookup and audit indexes exist'
);

select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.memory_storage_audit'::regclass and conname='memory_storage_audit_action_check')
  and exists (select 1 from pg_constraint where conrelid='public.memory_storage_audit'::regclass and conname='memory_storage_audit_outcome_check')
  and exists (select 1 from pg_indexes where schemaname='public' and indexname='memory_storage_objects_account_object_key_key')
  and exists (select 1 from pg_indexes where schemaname='public' and indexname='memory_storage_objects_legacy_provider_object_key_key'),
  'audit action/outcome allowlists and account-scoped object uniqueness indexes exist'
);

select extensions.ok(
  not has_table_privilege('authenticated','public.memory_storage_objects','TRUNCATE')
  and not has_table_privilege('authenticated','public.memory_storage_objects','REFERENCES')
  and not has_table_privilege('authenticated','public.memory_storage_objects','TRIGGER')
  and not has_table_privilege('authenticated','public.memory_storage_audit','TRUNCATE')
  and not has_table_privilege('authenticated','public.memory_storage_audit','REFERENCES')
  and not has_table_privilege('authenticated','public.memory_storage_audit','TRIGGER'),
  'authenticated clients cannot truncate or alter Memory Cloud table behavior'
);

select * from extensions.finish();
