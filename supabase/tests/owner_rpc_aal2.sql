-- Structural regression tests for the sensitive OWNER RPC AAL2 migration.
-- This file runs only in the disposable local Supabase test database.
-- Runtime AAL1/AAL2 tests with an authenticated OWNER fixture remain a
-- separate acceptance requirement; these assertions do not replace them.

create extension if not exists pgtap with schema extensions;
select extensions.plan(7);

select extensions.ok(
  to_regprocedure('public.is_owner_aal2()') is not null,
  'the AAL2 OWNER guard exists'
);

select extensions.ok(
  has_function_privilege('authenticated', 'public.is_owner_aal2()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.is_owner_aal2()', 'EXECUTE'),
  'authenticated can execute the AAL2 helper while anon is denied'
);

select extensions.ok(
  (
    select count(*) = 16
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and p.proname = any(array[
        'approve_mission','configure_wheel','owner_adjust_wallet',
        'owner_delete_gift_card','owner_delete_mission','owner_list_users',
        'owner_list_withdrawals','owner_review_mission','owner_review_withdrawal',
        'owner_save_gift_card','owner_save_mission','owner_set_catalog_active',
        'owner_set_user_role','owner_set_user_suspended','record_referral_commission',
        'set_user_jurisdiction'
      ])
      and position('public.is_owner_aal2()' in pg_get_functiondef(p.oid)) > 0
  ),
  'all 16 targeted SECURITY DEFINER RPCs enforce the AAL2 OWNER guard'
);

select extensions.ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.oid = 'public.is_owner_aal2()'::regprocedure
      and p.prosecdef
      and p.provolatile = 's'
  ),
  'the AAL2 helper is SECURITY DEFINER and STABLE'
);

select extensions.ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    cross join lateral unnest(coalesce(p.proconfig, '{}'::text[])) cfg
    where n.nspname = 'public'
      and p.oid = 'public.is_owner_aal2()'::regprocedure
      and cfg like 'search_path=%'
      and btrim(replace(split_part(cfg, '=', 2), '"', '')) = ''
  ),
  'the AAL2 helper has an empty search_path'
);

select extensions.ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.oid = 'public.is_owner_aal2()'::regprocedure
      and position('auth.uid()' in pg_get_functiondef(p.oid)) > 0
      and position('auth.jwt()' in pg_get_functiondef(p.oid)) > 0
      and position('aal2' in pg_get_functiondef(p.oid)) > 0
  ),
  'the AAL2 helper checks the authenticated user and JWT assurance level'
);

select extensions.ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.oid = 'public.is_owner_aal2()'::regprocedure
      and position('public.profiles' in pg_get_functiondef(p.oid)) > 0
      and position('OWNER' in pg_get_functiondef(p.oid)) > 0
  ),
  'the AAL2 helper verifies the OWNER role in public.profiles'
);

select * from extensions.finish();
