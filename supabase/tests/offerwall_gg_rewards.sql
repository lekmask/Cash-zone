-- Offerwall.GG reward accounting contract.
-- Runs only on the disposable local Supabase database created by CI.
create extension if not exists pgtap with schema extensions;
select extensions.plan(26);

select extensions.ok(
  exists (select 1 from pg_constraint where conrelid='public.offerwall_gg_reward_events'::regclass
    and contype='u' and pg_get_constraintdef(oid) like '%transaction_id%event_status%'),
  'credit and reversal events have independent idempotency keys'
);
select extensions.ok(
  (select relrowsecurity from pg_class where oid='public.offerwall_gg_reward_events'::regclass),
  'reward event table has RLS enabled'
);
select extensions.ok(
  (select relrowsecurity from pg_class where oid='public.offerwall_gg_user_refs'::regclass),
  'partner identity mapping has RLS enabled'
);
select extensions.ok(
  has_function_privilege('service_role','public.apply_offerwall_gg_reward(uuid,text,text,numeric,text,text,text,text)','EXECUTE')
  and not has_function_privilege('authenticated','public.apply_offerwall_gg_reward(uuid,text,text,numeric,text,text,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.apply_offerwall_gg_reward(uuid,text,text,numeric,text,text,text,text)','EXECUTE'),
  'reward mutation RPC is executable only by service_role'
);
select extensions.ok(
  (select prosecdef and array_to_string(proconfig,',') like '%search_path=pg_catalog, public, auth%'
   from pg_proc where oid='public.apply_offerwall_gg_reward(uuid,text,text,numeric,text,text,text,text)'::regprocedure),
  'reward mutation RPC is SECURITY DEFINER with a pinned search_path'
);

create temporary table offerwall_test_users(label text primary key,id uuid unique) on commit preserve rows;
do $fixture$
declare
  v_a uuid:=gen_random_uuid();
  v_b uuid:=gen_random_uuid();
begin
  insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,
    raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  values
    (v_a,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',
     'offerwall-a-'||v_a::text||'@example.invalid','',now(),
     '{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now()),
    (v_b,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',
     'offerwall-b-'||v_b::text||'@example.invalid','',now(),
     '{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now());
  insert into offerwall_test_users values ('user-a',v_a),('user-b',v_b);
  insert into public.wallets(user_id,wallet_type,balance) values (v_a,'FREE',5),(v_b,'FREE',0)
    on conflict (user_id,wallet_type) do update set balance=excluded.balance,updated_at=now();
  insert into public.offerwall_gg_user_refs(user_id) values (v_a),(v_b);
end;
$fixture$;

select set_config('request.jwt.claim.role','service_role',false);
select set_config('request.jwt.claims','{"role":"service_role"}',false);

select extensions.ok(
  (select count(*)=2 from public.wallets w join offerwall_test_users u on u.id=w.user_id where w.wallet_type='FREE')
  and (select count(*)=2 from public.offerwall_gg_user_refs r join offerwall_test_users u on u.id=r.user_id),
  'disposable Auth users have isolated FREE wallets and opaque partner references'
);

select extensions.ok(
  (public.apply_offerwall_gg_reward((select ref from public.offerwall_gg_user_refs where user_id=(select id from offerwall_test_users where label='user-a')),
    'ow-test-tx-0001','credited',10,'offer-1','Test offer','goal-1','Points')->>'wallet_delta')::numeric=10,
  'a valid conversion credits the expected wallet delta'
);
select extensions.ok(
  (select balance=15 from public.wallets where user_id=(select id from offerwall_test_users where label='user-a') and wallet_type='FREE'),
  'a valid conversion updates the FREE wallet once'
);
select extensions.ok(
  (select offer_name='Test offer' and currency_name='Points'
   from public.offerwall_gg_reward_events where transaction_id='ow-test-tx-0001' and event_status='credited'),
  'the conversion event retains bounded partner metadata'
);
select extensions.ok(
  (public.apply_offerwall_gg_reward((select ref from public.offerwall_gg_user_refs where user_id=(select id from offerwall_test_users where label='user-a')),
    'ow-test-tx-0001','credited',10,'offer-1','Test offer','goal-1','Points')->>'duplicate')::boolean,
  'a repeated conversion callback is marked duplicate'
);
select extensions.ok(
  (select balance=15 from public.wallets where user_id=(select id from offerwall_test_users where label='user-a') and wallet_type='FREE'),
  'a repeated conversion cannot credit the wallet twice'
);

update public.wallets set balance=2,updated_at=now()
where user_id=(select id from offerwall_test_users where label='user-a') and wallet_type='FREE';
select extensions.ok(
  (public.apply_offerwall_gg_reward((select ref from public.offerwall_gg_user_refs where user_id=(select id from offerwall_test_users where label='user-a')),
    'ow-test-tx-0001','reversed',-10,'offer-1','Test offer','goal-1','Points')->>'recovery_due')::numeric=8,
  'a reversal debits only the remaining wallet balance and records the uncovered debt'
);
select extensions.ok(
  (select balance=0 from public.wallets where user_id=(select id from offerwall_test_users where label='user-a') and wallet_type='FREE'),
  'a reversal never drives the FREE wallet below zero'
);
select extensions.ok(
  (public.apply_offerwall_gg_reward((select ref from public.offerwall_gg_user_refs where user_id=(select id from offerwall_test_users where label='user-a')),
    'ow-test-tx-0001','reversed',-10,'offer-1','Test offer','goal-1','Points')->>'duplicate')::boolean,
  'a repeated reversal is marked duplicate'
);
select extensions.ok(
  (select recovery_due=8 from public.offerwall_gg_reward_events where transaction_id='ow-test-tx-0001' and event_status='reversed'),
  'a repeated reversal does not change the recorded debt'
);

select extensions.ok(
  (public.apply_offerwall_gg_reward((select ref from public.offerwall_gg_user_refs where user_id=(select id from offerwall_test_users where label='user-a')),
    'ow-test-tx-0002','credited',5,'offer-2','Recovery offer','goal-1','Points')->>'recovered_previous_reversal')::numeric=5,
  'a future conversion first recovers part of the outstanding reversal debt'
);
select extensions.ok(
  (select balance=0 from public.wallets where user_id=(select id from offerwall_test_users where label='user-a') and wallet_type='FREE')
  and (select recovery_due=3 and recovered_amount=5 from public.offerwall_gg_reward_events where transaction_id='ow-test-tx-0001' and event_status='reversed')
  and (select sum(amount)=5 from public.offerwall_gg_recovery_allocations where credit_event_id=(select id from public.offerwall_gg_reward_events where transaction_id='ow-test-tx-0002' and event_status='credited')),
  'recovery allocations are auditable and the remaining debt is correct'
);

select extensions.ok(
  (public.apply_offerwall_gg_reward((select ref from public.offerwall_gg_user_refs where user_id=(select id from offerwall_test_users where label='user-a')),
    'ow-test-tx-0002','reversed',-5,'offer-2','Recovery offer','goal-1','Points')->>'restored_previous_recovery')::numeric=5,
  'reversing a recovery conversion restores the previously recovered debt'
);
select extensions.ok(
  (select recovery_due=8 and recovered_amount=0 from public.offerwall_gg_reward_events where transaction_id='ow-test-tx-0001' and event_status='reversed')
  and (select count(*)=1 from public.offerwall_gg_recovery_allocations where restored_at is not null),
  'recovered debt is restored exactly once and the allocation is marked restored'
);

select extensions.ok(
  (public.apply_offerwall_gg_reward((select ref from public.offerwall_gg_user_refs where user_id=(select id from offerwall_test_users where label='user-a')),
    'ow-test-tx-0003','credited',10,'offer-3','Final recovery','goal-1','Points')->>'recovered_previous_reversal')::numeric=8,
  'a later conversion clears the remaining debt before releasing the surplus'
);
select extensions.ok(
  (select balance=2 from public.wallets where user_id=(select id from offerwall_test_users where label='user-a') and wallet_type='FREE'),
  'only the surplus after recovery becomes spendable'
);
select extensions.ok(
  (select recovery_due=0 and recovered_amount=8 from public.offerwall_gg_reward_events where transaction_id='ow-test-tx-0001' and event_status='reversed'),
  'the reversal debt is fully recovered and auditable'
);

select extensions.throws_ok(
  $query$ select public.apply_offerwall_gg_reward((select ref from public.offerwall_gg_user_refs where user_id=(select id from offerwall_test_users where label='user-a')),
    'ow-test-tx-0003','reversed',-9,null,null,null,null) $query$,
  'P0001','Reversal amount mismatch',
  'a reversal amount must match its original conversion'
);
select extensions.throws_ok(
  $query$ select public.apply_offerwall_gg_reward((select ref from public.offerwall_gg_user_refs where user_id=(select id from offerwall_test_users where label='user-b')),
    'ow-test-tx-0003','reversed',-10,null,null,null,null) $query$,
  'P0001','Original credited conversion not found',
  'a reversal cannot be redirected to another user'
);
select extensions.throws_ok(
  $query$ select public.apply_offerwall_gg_reward(gen_random_uuid(),'ow-test-tx-0004','credited',1,null,null,null,null) $query$,
  'P0001','Unknown Offerwall user reference',
  'an unknown partner reference is rejected'
);

select set_config('request.jwt.claim.role','authenticated',false);
select set_config('request.jwt.claims','{"role":"authenticated"}',false);
select extensions.throws_ok(
  $query$ select public.apply_offerwall_gg_reward(gen_random_uuid(),'ow-test-tx-unauth','credited',1,null,null,null,null) $query$,
  'P0001','Service role required',
  'authenticated users cannot call the reward mutation RPC'
);
select set_config('request.jwt.claim.role','service_role',false);
select set_config('request.jwt.claims','{"role":"service_role"}',false);

delete from public.offerwall_gg_recovery_allocations
where reversal_event_id in (select id from public.offerwall_gg_reward_events where user_id in (select id from offerwall_test_users))
   or credit_event_id in (select id from public.offerwall_gg_reward_events where user_id in (select id from offerwall_test_users));
delete from auth.users where id in (select id from offerwall_test_users);
drop table offerwall_test_users;
select set_config('request.jwt.claim.role','',false);
select set_config('request.jwt.claims','{}',false);
select * from extensions.finish();
