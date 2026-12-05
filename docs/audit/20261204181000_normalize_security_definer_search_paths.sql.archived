-- Normalize SECURITY DEFINER function search_path settings.
-- This changes execution name-resolution only; function bodies and business logic remain untouched.
-- Keep explicitly empty search_path functions unchanged.
DO $migration$
DECLARE
  v_function regprocedure;
BEGIN
  FOR v_function IN
    SELECT p.oid::regprocedure
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND NOT EXISTS (
        SELECT 1
        FROM unnest(coalesce(p.proconfig, ARRAY[]::text[])) AS setting
        WHERE setting = 'search_path=""'
           OR setting = 'search_path=pg_catalog, public, auth, pg_temp'
      )
  LOOP
    EXECUTE format(
      'ALTER FUNCTION %s SET search_path = pg_catalog, public, auth, pg_temp',
      v_function
    );
  END LOOP;
END
$migration$;

-- Regression assertion: every SECURITY DEFINER function must use an approved path.
DO $assertion$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND NOT EXISTS (
        SELECT 1
        FROM unnest(coalesce(p.proconfig, ARRAY[]::text[])) AS setting
        WHERE setting = 'search_path=""'
           OR setting = 'search_path=pg_catalog, public, auth, pg_temp'
      )
  ) THEN
    RAISE EXCEPTION 'Unapproved search_path remains on a public SECURITY DEFINER function';
  END IF;
END
$assertion$;
