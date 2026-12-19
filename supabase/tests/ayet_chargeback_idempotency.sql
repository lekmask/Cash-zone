-- AYET chargeback idempotency and non-negative wallet contract.
-- These assertions run only against the disposable local Supabase database.
create extension if not exists pgtap with schema extensions;
select extensions.plan(20);

select extensions.ok(
  (select array_agg(a.attname::text order by k.ordinality) = array['transaction_id','callback_type']::text[]
   from pg_constraint c
   cross join lateral unnest(c.conkey) with ordinality as k(attnum,ordinality)
   join pg_attribute a on a.attrelid=c.conrelid and a.attnum=k.attnum
   where c.conrelid='public.ayet_reward_events'::regclass and c.contype='p'),
  'reward events are uniquely keyed by transaction and callback type'
);

select extensions.has_column('public','ayet_reward_events','recovery_due','chargeback recovery debt is tracked');
select extensions.has_column('public','ayet_reward_events','recovered_amount','recovered chargeback debt is tracked');

select extensions.ok(
  has_function_privilege('service_role','public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)','EXECUTE')
  and not has_function_privilege('authenticated','public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)','EXECUTE')
  and not has_function_privilege('anon','public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)','EXECUTE'),
  'reward mutation RPC is executable only by service_role'
);

select extensions.ok(
  (select prosecdef and array_to_string(proconfig,',') like '%search_path=pg_catalog, public, auth, pg_temp%'
   from pg_proc where oid='public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)'::regprocedure),
  'reward mutation RPC remains SECURITY DEFINER with a pinned search_path'
);

select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.ayet_reward_events'::regclass
    and contype='c' and pg_get_constraintdef(oid) like '%recovery_due%' and pg_get_constraintdef(oid) like '%>=%')
  and exists (select 1 from pg_constraint where conrelid='public.ayet_reward_events'::regclass
    and contype='c' and pg_get_constraintdef(oid) like '%recovered_amount%' and pg_get_constraintdef(oid) like '%>=%'),
  'recovery debt and recovered amount are constrained to non-negative values'
);

select extensions.ok(
  position('auth.jwt()' in lower(pg_get_functiondef('public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)'::regprocedure))) > 0
  and position('auth.role()' in lower(pg_get_functiondef('public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)'::regprocedure))) = 0,
  'service role validation uses the verified JWT role claim rather than deprecated auth.role()'
);

select extensions.ok(
  position('on conflict (transaction_id, callback_type) do nothing' in lower(pg_get_functiondef('public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)'::regprocedure))) > 0,
  'conversion and chargeback callbacks have separate idempotency keys'
);

select extensions.ok(
  position('original conversion not found' in lower(pg_get_functiondef('public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)'::regprocedure))) > 0
  and position('v_credit.user_id <> p_user_id' in lower(pg_get_functiondef('public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)'::regprocedure))) > 0,
  'chargebacks are bound to the original user and source conversion'
);

select extensions.ok(
  position('least(v_wallet.balance, abs(v_amount))' in lower(pg_get_functiondef('public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)'::regprocedure))) > 0
  and position('recovery_due' in lower(pg_get_functiondef('public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)'::regprocedure))) > 0,
  'chargebacks never overdraw FREE and uncovered reversals are recovered from future rewards'
);


-- Exercise real accounting against disposable synthetic Auth users and FREE wallets.
create temporary table ayet_chargeback_test_users (label text primary key, id uuid unique) on commit preserve rows;
do $fixture$
declare
  v_user_a uuid := gen_random_uuid();
  v_user_b uuid := gen_random_uuid();
begin
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values
    (v_user_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'ayet-test-a-' || v_user_a::text || '@example.invalid', '', now(),
     '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"AYET disposable A"}'::jsonb, now(), now()),
    (v_user_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'ayet-test-b-' || v_user_b::text || '@example.invalid', '', now(),
     '{"provider":"email","providers":["email"]}'::jsonb, '{"display_name":"AYET disposable B"}'::jsonb, now(), now());
  insert into ayet_chargeback_test_users(label,id) values ('user-a',v_user_a),('user-b',v_user_b);
  insert into public.wallets(user_id,wallet_type,balance)
    values (v_user_a,'FREE',5),(v_user_b,'FREE',0)
    on conflict (user_id,wallet_type) do update set balance=excluded.balance,updated_at=now();
end;
$fixture$;

select set_config('request.jwt.claim.role','service_role',false);
select set_config('request.jwt.claims','{"role":"service_role"}',false);

select extensions.ok(
  (select count(*)=2 from public.wallets w join ayet_chargeback_test_users u on u.id=w.user_id where w.wallet_type='FREE'),
  'synthetic Auth users have isolated FREE wallet fixtures'
);

select public.apply_ayet_reward('ayet-test-tx-0001',(select id from ayet_chargeback_test_users where label='user-a'),
  'offerwall','conversion',10,0.25,'slot-test','Test offer','{}'::jsonb);
select extensions.ok(
  (select balance=15 from public.wallets where user_id=(select id from ayet_chargeback_test_users where label='user-a') and wallet_type='FREE'),
  'a conversion credits the expected FREE wallet amount'
);

select extensions.ok(
  (select (public.apply_ayet_reward('ayet-test-tx-0001',(select id from ayet_chargeback_test_users where label='user-a'),
    'offerwall','conversion',10,0.25,'slot-test','Test offer','{}'::jsonb)->>'duplicate')::boolean)
  and (select balance=15 from public.wallets where user_id=(select id from ayet_chargeback_test_users where label='user-a') and wallet_type='FREE'),
  'a repeated conversion callback is idempotent'
);

select public.apply_ayet_reward('r-ayet-test-tx-0001',(select id from ayet_chargeback_test_users where label='user-a'),
  'offerwall','chargeback',-10,0.25,'slot-test','Test offer','{}'::jsonb);
select extensions.ok(
  (select balance=5 from public.wallets where user_id=(select id from ayet_chargeback_test_users where label='user-a') and wallet_type='FREE'),
  'a chargeback with the same transaction ID is processed separately from the conversion'
);

select extensions.ok(
  (select (public.apply_ayet_reward('r-ayet-test-tx-0001',(select id from ayet_chargeback_test_users where label='user-a'),
    'offerwall','chargeback',-10,0.25,'slot-test','Test offer','{}'::jsonb)->>'duplicate')::boolean)
  and (select balance=5 from public.wallets where user_id=(select id from ayet_chargeback_test_users where label='user-a') and wallet_type='FREE'),
  'a repeated chargeback callback cannot debit twice'
);

select public.apply_ayet_reward('ayet-test-tx-0002',(select id from ayet_chargeback_test_users where label='user-a'),
  'rewarded_video','conversion',10,0.10,'video-test','Test video','{}'::jsonb);
update public.wallets set balance=2, updated_at=now()
  where user_id=(select id from ayet_chargeback_test_users where label='user-a') and wallet_type='FREE';
select public.apply_ayet_reward('r-ayet-test-tx-0002',(select id from ayet_chargeback_test_users where label='user-a'),
  'rewarded_video','chargeback',-10,0.10,'video-test','Test video','{}'::jsonb);
select extensions.ok(
  (select balance=0 from public.wallets where user_id=(select id from ayet_chargeback_test_users where label='user-a') and wallet_type='FREE')
  and (select recovery_due=8 from public.ayet_reward_events where transaction_id='r-ayet-test-tx-0002' and callback_type='chargeback'),
  'a chargeback never overdraws FREE and records the uncovered amount as recovery debt'
);

select public.apply_ayet_reward('ayet-test-tx-0003',(select id from ayet_chargeback_test_users where label='user-a'),
  'offerwall','conversion',5,0.10,'slot-test','Recovery one','{}'::jsonb);
select extensions.ok(
  (select balance=0 from public.wallets where user_id=(select id from ayet_chargeback_test_users where label='user-a') and wallet_type='FREE')
  and (select recovery_due=3 and recovered_amount=5 from public.ayet_reward_events where transaction_id='r-ayet-test-tx-0002' and callback_type='chargeback'),
  'the next reward is applied to outstanding chargeback debt before becoming spendable'
);

select public.apply_ayet_reward('ayet-test-tx-0004',(select id from ayet_chargeback_test_users where label='user-a'),
  'offerwall','conversion',4,0.10,'slot-test','Recovery two','{}'::jsonb);
select extensions.ok(
  (select balance=1 from public.wallets where user_id=(select id from ayet_chargeback_test_users where label='user-a') and wallet_type='FREE')
  and (select recovery_due=0 and recovered_amount=8 from public.ayet_reward_events where transaction_id='r-ayet-test-tx-0002' and callback_type='chargeback'),
  'remaining chargeback debt is fully recovered before the surplus reward is credited'
);

select public.apply_ayet_reward('ayet-test-tx-0005',(select id from ayet_chargeback_test_users where label='user-a'),
  'offerwall','conversion',3,0.10,'slot-test','Identity test','{}'::jsonb);
select extensions.throws_ok(
  $query$ select public.apply_ayet_reward('r-ayet-test-tx-0005',(select id from ayet_chargeback_test_users where label='user-b'),
    'offerwall','chargeback',-3,0.10,'slot-test','Identity test','{}'::jsonb) $query$,
  'P0001','Original conversion not found for this user and source',
  'a chargeback cannot be redirected to another user'
);
select extensions.throws_ok(
  $query$ select public.apply_ayet_reward('r-ayet-test-tx-0005',(select id from ayet_chargeback_test_users where label='user-a'),
    'offerwall','chargeback',-2,0.10,'slot-test','Identity test','{}'::jsonb) $query$,
  'P0001','Chargeback amount does not match original conversion',
  'a partial or inflated chargeback cannot silently alter the original conversion'
);

delete from auth.users where id in (select id from ayet_chargeback_test_users);
drop table ayet_chargeback_test_users;
select set_config('request.jwt.claim.role','',false);
select set_config('request.jwt.claims','{}',false);

select * from extensions.finish();
