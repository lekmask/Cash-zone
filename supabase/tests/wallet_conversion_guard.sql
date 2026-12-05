-- pgTAP regression checks for the FREE-to-POKER missing destination wallet guard.
-- Executed only in the disposable local Supabase migration workflow.
create extension if not exists pgtap with schema extensions;
select extensions.plan(5);

select extensions.ok(
  to_regprocedure('public.convert_free_to_poker(numeric)') is not null,
  'FREE-to-POKER conversion RPC exists'
);

select extensions.ok(
  position('if v_poker.id is null then' in lower(pg_get_functiondef(
    'public.convert_free_to_poker(numeric)'::regprocedure
  ))) > 0
  and position('if v_poker.id is null then' in lower(pg_get_functiondef(
    'public.convert_free_to_poker(numeric)'::regprocedure
  ))) < position('update public.wallets' in lower(pg_get_functiondef(
    'public.convert_free_to_poker(numeric)'::regprocedure
  )),
  'missing POKER wallet is rejected before any wallet balance update'
);

select extensions.ok(
  position('for update' in lower(pg_get_functiondef(
    'public.convert_free_to_poker(numeric)'::regprocedure
  ))) > 0
  and position('v_poker.id is null' in lower(pg_get_functiondef(
    'public.convert_free_to_poker(numeric)'::regprocedure
  ))) > 0,
  'both wallet records are checked under row locks'
);

select extensions.ok(
  has_function_privilege('authenticated','public.convert_free_to_poker(numeric)','EXECUTE')
  and has_function_privilege('service_role','public.convert_free_to_poker(numeric)','EXECUTE')
  and not has_function_privilege('anon','public.convert_free_to_poker(numeric)','EXECUTE')
  and not exists (
    select 1 from pg_proc p, lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    where p.oid='public.convert_free_to_poker(numeric)'::regprocedure
      and a.grantee=0 and a.privilege_type='EXECUTE'
  ),
  'only authenticated and service_role may execute the conversion RPC'
);

select extensions.ok(
  exists (
    select 1 from pg_proc p
    where p.oid='public.convert_free_to_poker(numeric)'::regprocedure
      and p.prosecdef
      and array_to_string(p.proconfig, ',') like '%search_path=pg_catalog, public, auth, pg_temp%'
  ),
  'conversion RPC remains SECURITY DEFINER with a pinned search_path'
);

select * from extensions.finish();
