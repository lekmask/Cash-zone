-- Runtime regression tests for FREE -> POKER conversion.
-- This test runs only against the disposable local Supabase database in CI.
-- It creates and removes a synthetic Auth user; it never touches hosted balances.

create extension if not exists pgtap with schema extensions;
select extensions.plan(15);

create temporary table wallet_conversion_test_users (
  id uuid primary key
) on commit preserve rows;

do $fixture$
declare
  v_user uuid := gen_random_uuid();
begin
  insert into auth.users(
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values (
    v_user, '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'wallet-conversion-' || v_user::text || '@example.invalid',
    '', now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb, now(), now()
  );

  insert into wallet_conversion_test_users(id) values (v_user);

  -- The auth trigger normally creates all wallet types. Normalize this isolated
  -- fixture to known balances before removing the destination for the first test.
  insert into public.wallets(user_id, wallet_type, balance)
  values (v_user, 'FREE', 10), (v_user, 'POKER', 1)
  on conflict (user_id, wallet_type)
  do update set balance = excluded.balance, updated_at = now();

  delete from public.wallets
  where user_id = v_user and wallet_type = 'POKER';
end;
$fixture$;

select extensions.ok(
  (select count(*) = 1 from public.wallets
   where user_id = (select id from wallet_conversion_test_users) and wallet_type = 'FREE')
  and not exists (select 1 from public.wallets
    where user_id = (select id from wallet_conversion_test_users) and wallet_type = 'POKER'),
  'fixture has FREE wallet and deliberately missing POKER destination'
);

select set_config('request.jwt.claim.sub',
  (select id::text from wallet_conversion_test_users), false);
select set_config('request.jwt.claim.role', 'authenticated', false);
select set_config('request.jwt.claims',
  json_build_object('sub', (select id::text from wallet_conversion_test_users),
                    'role', 'authenticated')::text, false);

select extensions.throws_ok(
  $query$ select public.convert_free_to_poker(2) $query$,
  'P0001',
  'Portefeuille POKER indisponible : conversion annulée',
  'missing POKER wallet aborts the conversion'
);
select extensions.is(
  (select balance from public.wallets
   where user_id = (select id from wallet_conversion_test_users) and wallet_type = 'FREE'),
  10::numeric,
  'missing POKER wallet leaves FREE balance unchanged'
);
select extensions.is(
  (select count(*)::integer from public.transactions
   where user_id = (select id from wallet_conversion_test_users)),
  0,
  'missing POKER wallet writes no transaction rows'
);

delete from public.wallets
where user_id = (select id from wallet_conversion_test_users) and wallet_type = 'FREE';
insert into public.wallets(user_id, wallet_type, balance)
values ((select id from wallet_conversion_test_users), 'POKER', 0)
on conflict (user_id, wallet_type) do update set balance = excluded.balance, updated_at = now();

select extensions.throws_ok(
  $query$ select public.convert_free_to_poker(2) $query$,
  'P0001',
  'Solde FREE insuffisant',
  'missing FREE wallet aborts the conversion'
);
select extensions.is(
  (select balance from public.wallets
   where user_id = (select id from wallet_conversion_test_users) and wallet_type = 'POKER'),
  0::numeric,
  'missing FREE wallet leaves POKER balance unchanged'
);

insert into public.wallets(user_id, wallet_type, balance)
values ((select id from wallet_conversion_test_users), 'FREE', 1)
on conflict (user_id, wallet_type) do update set balance = excluded.balance, updated_at = now();

select extensions.throws_ok(
  $query$ select public.convert_free_to_poker(2) $query$,
  'P0001',
  'Solde FREE insuffisant',
  'insufficient FREE balance aborts the conversion'
);
select extensions.is(
  (select balance from public.wallets
   where user_id = (select id from wallet_conversion_test_users) and wallet_type = 'FREE'),
  1::numeric,
  'insufficient balance leaves FREE unchanged'
);
select extensions.is(
  (select balance from public.wallets
   where user_id = (select id from wallet_conversion_test_users) and wallet_type = 'POKER'),
  0::numeric,
  'insufficient balance leaves POKER unchanged'
);

update public.wallets set balance = 10, updated_at = now()
where user_id = (select id from wallet_conversion_test_users) and wallet_type = 'FREE';

select extensions.lives_ok(
  $query$ select public.convert_free_to_poker(4) $query$,
  'valid 4 FREE conversion completes'
);
select extensions.is(
  (select balance from public.wallets
   where user_id = (select id from wallet_conversion_test_users) and wallet_type = 'FREE'),
  6::numeric,
  'valid conversion debits exactly 4 FREE'
);
select extensions.is(
  (select balance from public.wallets
   where user_id = (select id from wallet_conversion_test_users) and wallet_type = 'POKER'),
  2::numeric,
  'valid conversion credits exactly 2 POKER at the 2:1 ratio'
);
select extensions.is(
  (select count(*)::integer from public.transactions
   where user_id = (select id from wallet_conversion_test_users)),
  2,
  'valid conversion writes exactly two ledger entries'
);
select extensions.ok(
  (select count(*) = 2
   from public.transactions
   where user_id = (select id from wallet_conversion_test_users)
     and ((wallet_type = 'FREE' and kind = 'CONVERSION_TO_POKER' and amount = -4 and balance_after = 6)
       or (wallet_type = 'POKER' and kind = 'CONVERSION_FROM_FREE' and amount = 2 and balance_after = 2))),
  'ledger records both sides with matching post-conversion balances'
);
select extensions.ok(
  (select count(distinct reference) = 2
   from public.transactions where user_id = (select id from wallet_conversion_test_users)),
  'both ledger entries have distinct idempotency references'
);

delete from auth.users where id = (select id from wallet_conversion_test_users);
drop table wallet_conversion_test_users;
select set_config('request.jwt.claim.sub', '', false);
select set_config('request.jwt.claim.role', '', false);
select set_config('request.jwt.claims', '{}', false);

select * from extensions.finish();
