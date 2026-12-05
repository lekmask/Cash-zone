-- pgTAP regression checks for the FREE-to-POKER destination wallet guard.
-- Executed only against the disposable local Supabase database in CI.
create extension if not exists pgtap with schema extensions;
select extensions.plan(3);

select extensions.ok(
  to_regprocedure('public.convert_free_to_poker(numeric)') is not null,
  'conversion RPC exists'
);

select extensions.ok(
  position('if v_poker.id is null then' in lower(pg_get_functiondef(
    'public.convert_free_to_poker(numeric)'::regprocedure
  ))) > 0
  and position('if v_poker.id is null then' in lower(pg_get_functiondef(
    'public.convert_free_to_poker(numeric)'::regprocedure
  ))) < position('update public.wallets' in lower(pg_get_functiondef(
    'public.convert_free_to_poker(numeric)'::regprocedure
  ))),
  'missing POKER wallet is rejected before the first balance update'
);

select extensions.ok(
  has_function_privilege('authenticated','public.convert_free_to_poker(numeric)','EXECUTE')
  and not has_function_privilege('anon','public.convert_free_to_poker(numeric)','EXECUTE')
  and not exists (
    select 1
    from pg_proc p, lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    where p.oid='public.convert_free_to_poker(numeric)'::regprocedure
      and a.grantee=0 and a.privilege_type='EXECUTE'
  ),
  'only authenticated callers retain the conversion RPC grant'
);

select * from extensions.finish();
