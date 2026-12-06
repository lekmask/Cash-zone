-- Regression coverage for server-side idempotency and SECURITY DEFINER input guards.
-- This test runs only on the disposable local Supabase database.
create extension if not exists pgtap with schema extensions;

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('00000000-0000-4000-8000-00000000a301','authenticated','authenticated','cz-secdef-user-a@example.invalid','',now(),'{}'::jsonb,'{}'::jsonb,now(),now()),
  ('00000000-0000-4000-8000-00000000a302','authenticated','authenticated','cz-secdef-user-b@example.invalid','',now(),'{}'::jsonb,'{}'::jsonb,now(),now()),
  ('00000000-0000-4000-8000-00000000a303','authenticated','authenticated','cz-secdef-owner@example.invalid','',now(),'{}'::jsonb,'{}'::jsonb,now(),now())
on conflict (id) do nothing;

update public.profiles
set country_code='FR', age_verified=true, kyc_verified=true
where id='00000000-0000-4000-8000-00000000a301';

update public.profiles
set role='OWNER'
where id='00000000-0000-4000-8000-00000000a303';

insert into public.owner_account_members(owner_id,member_user_id)
values('00000000-0000-4000-8000-00000000a303','00000000-0000-4000-8000-00000000a303')
on conflict (member_user_id) do nothing;

insert into public.wallets(user_id,wallet_type,balance)
values
  ('00000000-0000-4000-8000-00000000a301','REWARD',100),
  ('00000000-0000-4000-8000-00000000a301','FREE',100),
  ('00000000-0000-4000-8000-00000000a302','REWARD',0)
on conflict (user_id,wallet_type) do update set balance=excluded.balance;

update public.compliance_settings
set legal_review_required=false, age_verification_required=true, kyc_required=true
where jurisdiction_code='FR';

insert into public.missions(id,title,description,mission_type,reward_free,active,conditions)
values('00000000-0000-4000-8000-00000000a401','SECDEF test mission','','TEST',0,true,'{}'::jsonb)
on conflict (id) do nothing;

insert into public.gift_catalogs(id,catalog_type,name,active)
values('00000000-0000-4000-8000-00000000a501','FREE','SECDEF test catalog',true)
on conflict (id) do nothing;

insert into public.gift_cards(id,catalog_id,name,value,cost,active,stock)
values
  ('00000000-0000-4000-8000-00000000a511','00000000-0000-4000-8000-00000000a501','SECDEF test card',10,5,true,1),
  ('00000000-0000-4000-8000-00000000a512','00000000-0000-4000-8000-00000000a501','SECDEF alternate card',10,5,true,1)
on conflict (id) do nothing;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000a301',false);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-00000000a301","role":"authenticated","aal":"aal1"}',false);

create temporary table secdef_withdrawal_ids(first_id uuid, second_id uuid);
insert into secdef_withdrawal_ids(first_id) values (
  public.request_withdrawal(10,'00000000-0000-4000-8000-00000000a601')
);
update secdef_withdrawal_ids
set second_id=public.request_withdrawal(10,'00000000-0000-4000-8000-00000000a601');

create temporary table secdef_gift_order_ids(first_id uuid, second_id uuid);
insert into secdef_gift_order_ids(first_id) values (
  public.purchase_gift_card(
    '00000000-0000-4000-8000-00000000a511',
    '00000000-0000-4000-8000-00000000a611'
  )
);
update secdef_gift_order_ids
set second_id=public.purchase_gift_card(
  '00000000-0000-4000-8000-00000000a511',
  '00000000-0000-4000-8000-00000000a611'
);

select extensions.plan(28);

select extensions.ok(
  to_regprocedure('public.request_withdrawal(numeric,uuid)') is not null
  and to_regprocedure('public.request_withdrawal(numeric)') is null,
  'withdrawal RPC requires the idempotency key'
);

select extensions.ok(
  exists(select 1 from pg_indexes where schemaname='public' and indexname='withdrawals_user_request_id_uidx'),
  'withdrawal idempotency key is unique per user'
);

select extensions.is(
  (select first_id from secdef_withdrawal_ids),
  (select second_id from secdef_withdrawal_ids),
  'replaying the same withdrawal key returns the original withdrawal id'
);

select extensions.is(
  (select count(*)::integer from public.withdrawals where user_id='00000000-0000-4000-8000-00000000a301' and request_id='00000000-0000-4000-8000-00000000a601'),
  1,
  'same withdrawal key creates one withdrawal row'
);

select extensions.is(
  (select count(*)::integer from public.transactions where reference='withdraw-'||(select first_id::text from secdef_withdrawal_ids)),
  1,
  'same withdrawal key creates one ledger row'
);

select extensions.is(
  (select balance from public.wallets where user_id='00000000-0000-4000-8000-00000000a301' and wallet_type='REWARD'),
  90::numeric,
  'withdrawal retry debits the wallet once'
);

select extensions.throws_ok(
  $$select public.request_withdrawal(11,'00000000-0000-4000-8000-00000000a601')$$,
  'P0001',
  'Clé idempotence déjà utilisée avec un montant différent',
  'withdrawal key cannot be reused with a different amount'
);

select extensions.ok(
  to_regprocedure('public.purchase_gift_card(uuid,uuid)') is not null
  and to_regprocedure('public.purchase_gift_card(uuid)') is null,
  'gift purchase RPC requires the idempotency key'
);

select extensions.ok(
  exists(select 1 from pg_indexes where schemaname='public' and indexname='gift_orders_user_purchase_id_uidx'),
  'gift purchase idempotency key is unique per user'
);

select extensions.is(
  (select first_id from secdef_gift_order_ids),
  (select second_id from secdef_gift_order_ids),
  'replaying the same gift purchase key returns the original order id'
);

select extensions.is(
  (select count(*)::integer from public.gift_orders where user_id='00000000-0000-4000-8000-00000000a301' and purchase_id='00000000-0000-4000-8000-00000000a611'),
  1,
  'same gift purchase key creates one order'
);

select extensions.is(
  (select count(*)::integer from public.transactions where reference='gift-'||(select first_id::text from secdef_gift_order_ids)),
  1,
  'same gift purchase key creates one ledger row'
);

select extensions.is(
  (select stock from public.gift_cards where id='00000000-0000-4000-8000-00000000a511'),
  0,
  'gift stock decrements once for an idempotent purchase'
);

select extensions.is(
  (select balance from public.wallets where user_id='00000000-0000-4000-8000-00000000a301' and wallet_type='FREE'),
  95::numeric,
  'gift purchase retry debits the wallet once'
);

select extensions.throws_ok(
  $$select public.purchase_gift_card('00000000-0000-4000-8000-00000000a512','00000000-0000-4000-8000-00000000a611')$$,
  'P0001',
  'Clé idempotence déjà utilisée pour une autre carte',
  'gift purchase key cannot be reused for another card'
);

select extensions.ok(
  has_function_privilege('authenticated','public.request_withdrawal(numeric,uuid)','EXECUTE')
  and has_function_privilege('service_role','public.request_withdrawal(numeric,uuid)','EXECUTE')
  and not has_function_privilege('anon','public.request_withdrawal(numeric,uuid)','EXECUTE'),
  'withdrawal RPC preserves authenticated and service_role access only'
);

select extensions.ok(
  has_function_privilege('authenticated','public.purchase_gift_card(uuid,uuid)','EXECUTE')
  and has_function_privilege('service_role','public.purchase_gift_card(uuid,uuid)','EXECUTE')
  and not has_function_privilege('anon','public.purchase_gift_card(uuid,uuid)','EXECUTE'),
  'gift purchase RPC preserves authenticated and service_role access only'
);

select extensions.lives_ok(
  $$select public.submit_mission('00000000-0000-4000-8000-00000000a401','{}'::jsonb)$$,
  'empty object evidence remains accepted for the current client'
);

select extensions.throws_ok(
  $$select public.submit_mission('00000000-0000-4000-8000-00000000a401','[]'::jsonb)$$,
  'P0001',
  'Preuve de mission invalide : objet JSON de 16 Kio maximum requis',
  'mission evidence arrays are rejected'
);

select extensions.throws_ok(
  $$select public.submit_mission('00000000-0000-4000-8000-00000000a401',jsonb_build_object('payload',repeat('x',17000)))$$,
  'P0001',
  'Preuve de mission invalide : objet JSON de 16 Kio maximum requis',
  'mission evidence larger than 16 KiB is rejected'
);

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000a303',false);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-00000000a303","role":"authenticated","aal":"aal2"}',false);

select extensions.lives_ok(
  $$select public.set_user_jurisdiction('00000000-0000-4000-8000-00000000a301',' fr ')$$,
  'configured ISO alpha-2 jurisdiction is normalized and accepted'
);

select extensions.is(
  (select country_code from public.profiles where id='00000000-0000-4000-8000-00000000a301'),
  'FR',
  'jurisdiction code is stored in uppercase'
);

select extensions.throws_ok(
  $$select public.set_user_jurisdiction('00000000-0000-4000-8000-00000000a301','ZZ')$$,
  'P0001',
  'Juridiction non configurée',
  'unconfigured ISO code is rejected'
);

select extensions.throws_ok(
  $$select public.set_user_jurisdiction('00000000-0000-4000-8000-00000000a399','FR')$$,
  'P0001',
  'Profil introuvable',
  'missing target profile is rejected'
);

select extensions.throws_ok(
  $$select public.credit_free('00000000-0000-4000-8000-00000000a301','NaN'::numeric,'TEST','secdef-credit-nan')$$,
  'P0001',
  'Montant ou référence de crédit invalide',
  'credit_free rejects NaN amounts'
);

select public.credit_free('00000000-0000-4000-8000-00000000a301',1.123456,'TEST','secdef-credit-idempotency');
select public.credit_free('00000000-0000-4000-8000-00000000a301',1.123456,'TEST','secdef-credit-idempotency');

select extensions.is(
  (select balance from public.wallets where user_id='00000000-0000-4000-8000-00000000a301' and wallet_type='FREE'),
  96.123456::numeric,
  'credit_free retry credits the wallet once'
);

select extensions.throws_ok(
  $$select public.credit_free('00000000-0000-4000-8000-00000000a301',2,'TEST','secdef-credit-idempotency')$$,
  'P0001',
  'Référence de crédit déjà utilisée avec des paramètres différents',
  'credit_free reference cannot be reused with different parameters'
);

select extensions.throws_ok(
  $$select public.record_referral_commission('00000000-0000-4000-8000-00000000a301','00000000-0000-4000-8000-00000000a302','NaN'::numeric,5,'secdef-referral-nan')$$,
  'P0001',
  'Valeurs de commission invalides',
  'referral commission rejects NaN gross revenue'
);

select public.record_referral_commission(
  '00000000-0000-4000-8000-00000000a301',
  '00000000-0000-4000-8000-00000000a302',
  100,
  5,
  'secdef-referral-idempotency'
);
select public.record_referral_commission(
  '00000000-0000-4000-8000-00000000a301',
  '00000000-0000-4000-8000-00000000a302',
  100,
  5,
  'secdef-referral-idempotency'
);

select extensions.is(
  (select balance from public.wallets where user_id='00000000-0000-4000-8000-00000000a301' and wallet_type='REWARD'),
  95::numeric,
  'referral commission retry credits the wallet once'
);

select extensions.is(
  (select count(*)::integer from public.referral_commissions where reference='secdef-referral-idempotency'),
  1,
  'referral commission retry creates one commission row'
);

select * from extensions.finish();
