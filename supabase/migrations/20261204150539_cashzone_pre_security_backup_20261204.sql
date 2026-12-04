-- One-time in-database safety snapshot before the December 4 security hardening.
-- Captures public base-table rows plus function definitions, RLS policies,
-- and public-schema default ACLs. This is not a substitute for provider PITR
-- or an off-site backup, and does not include auth.users or Storage object bytes.

BEGIN;

CREATE SCHEMA cashzone_backup_20261204_01;
REVOKE ALL ON SCHEMA cashzone_backup_20261204_01 FROM PUBLIC, anon, authenticated;

CREATE TABLE cashzone_backup_20261204_01._manifest (
  captured_at timestamptz NOT NULL DEFAULT now(),
  source_schema text NOT NULL,
  source_table text NOT NULL,
  copied_rows bigint NOT NULL,
  source_total_bytes bigint NOT NULL
);

DO $backup$
DECLARE
  t record;
  copied bigint;
BEGIN
  FOR t IN
    SELECT c.relname, c.oid
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
    ORDER BY c.relname
  LOOP
    EXECUTE format(
      'CREATE TABLE cashzone_backup_20261204_01.%I AS TABLE public.%I',
      t.relname, t.relname
    );
    EXECUTE format(
      'SELECT count(*) FROM cashzone_backup_20261204_01.%I',
      t.relname
    ) INTO copied;
    INSERT INTO cashzone_backup_20261204_01._manifest
      (source_schema, source_table, copied_rows, source_total_bytes)
    VALUES
      ('public', t.relname, copied, pg_total_relation_size(t.oid));
  END LOOP;
END
$backup$;

CREATE TABLE cashzone_backup_20261204_01._functions AS
SELECT p.oid::regprocedure::text AS signature,
       pg_get_functiondef(p.oid) AS definition,
       p.prosecdef AS security_definer,
       p.proconfig AS function_settings
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public';

CREATE TABLE cashzone_backup_20261204_01._policies AS
SELECT * FROM pg_policies WHERE schemaname = 'public';

CREATE TABLE cashzone_backup_20261204_01._default_privileges AS
SELECT d.defaclrole::regrole::text AS creator_role,
       n.nspname AS schema_name,
       d.defaclobjtype AS object_type,
       d.defaclacl AS default_acl
FROM pg_default_acl d
LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace
WHERE n.nspname = 'public';

REVOKE ALL ON ALL TABLES IN SCHEMA cashzone_backup_20261204_01 FROM PUBLIC, anon, authenticated;

COMMIT;
