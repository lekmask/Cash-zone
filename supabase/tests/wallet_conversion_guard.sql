-- pgTAP regression checks for the FREE-to-POKER missing destination wallet guard.
-- Executed only in the disposable local Supabase migration workflow.
create extension if not exists pgtap with schema extensions;
select extensions.plan(13);

select extensions.ok(
  to_regprocedure('public.convert_free_to_poker(numeric)') is not null,
  'FREE-to-POKER conversion RPC exists'
);

select extensions.ok(
  (
    select position('if v_poker.id is null then' in lower(definition)) > 0
       and position('if v_poker.id is null then' in lower(definition))
           < position('update public.wallets' in lower(definition))
    from (
      select pg_get_functiondef(
        'public.convert_free_to_poker(numeric)'::regprocedure
      ) as definition
    ) as function_source
  ),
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




-- Runtime fixtures: one account deliberately lacks POKER; another has both wallets.
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('00000000-0000-4000-8000-00000000a203','00000000-0000-0000-0000-000000000000',
   'authenticated','authenticated','wallet-conversion-missing@example.invalid','',now(),
   '{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now()),
  ('00000000-0000-4000-8000-00000000a204','00000000-0000-0000-0000-000000000000',
   'authenticated','authenticated','wallet-conversion-valid@example.invalid','',now(),
   '{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now())
on conflict (id) do nothing;

insert into public.wallets(user_id,wallet_type,balance)
values
  ('00000000-0000-4000-8000-00000000a203','FREE',100),
  ('00000000-0000-4000-8000-00000000a204','FREE',100),
  ('00000000-0000-4000-8000-00000000a204','POKER',0)
on conflict (user_id,wallet_type)
do update set balance=excluded.balance,updated_at=now();

delete from public.wallets
where user_id='00000000-0000-4000-8000-00000000a203'
  and wallet_type='POKER';

select extensions.ok(
  exists(select 1 from public.wallets
    where user_id='00000000-0000-4000-8000-00000000a203'
      and wallet_type='FREE' and balance=100)
  and not exists(select 1 from public.wallets
    where user_id='00000000-0000-4000-8000-00000000a203'
      and wallet_type='POKER'),
  'missing-wallet fixture has FREE balance and no POKER destination'
);

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000a203',false);
select set_config('request.jwt.claim.role','authenticated',false);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-00000000a203","role":"authenticated","aal":"aal1"}',false);

select extensions.throws_ok(
  $$select public.convert_free_to_poker(20)$$,
  'P0001',
  'Portefeuille POKER indisponible : conversion annulée',
  'conversion is rejected when the destination POKER wallet is missing'
);

select extensions.ok(
  (select balance=100 from public.wallets
   where user_id='00000000-0000-4000-8000-00000000a203' and wallet_type='FREE'),
  'FREE balance is unchanged after the rejected conversion'
);

select extensions.is(
  (select count(*)::integer from public.transactions
   where user_id='00000000-0000-4000-8000-00000000a203'
     and kind in ('CONVERSION_TO_POKER','CONVERSION_FROM_FREE')),
  0,
  'no conversion ledger rows are written when POKER is missing'
);

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000a204',false);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-00000000a204","role":"authenticated","aal":"aal1"}',false);

select extensions.lives_ok(
  $$select public.convert_free_to_poker(20)$$,
  'valid 2:1 conversion succeeds when both wallets exist'
);

select extensions.ok(
  (select balance=80 from public.wallets
   where user_id='00000000-0000-4000-8000-00000000a204' and wallet_type='FREE'),
  'valid conversion debits exactly 20 FREE points'
);

select extensions.ok(
  (select balance=10 from public.wallets
   where user_id='00000000-0000-4000-8000-00000000a204' and wallet_type='POKER'),
  'valid conversion credits exactly 10 POKER points at the 2:1 ratio'
);

select extensions.ok(
  (select count(*)=2
     and count(*) filter(where kind='CONVERSION_TO_POKER' and wallet_type='FREE'
       and amount=-20 and balance_after=80)=1
     and count(*) filter(where kind='CONVERSION_FROM_FREE' and wallet_type='POKER'
       and amount=10 and balance_after=10)=1
   from public.transactions
   where user_id='00000000-0000-4000-8000-00000000a204'),
  'valid conversion writes exactly two matching ledger entries'
);

select set_config('request.jwt.claim.sub','',false);
select set_config('request.jwt.claim.role','',false);
select set_config('request.jwt.claims','{}',false);

delete from auth.users
where id in (
  '00000000-0000-4000-8000-00000000a203',
  '00000000-0000-4000-8000-00000000a204'
);

select * from extensions.finish();
