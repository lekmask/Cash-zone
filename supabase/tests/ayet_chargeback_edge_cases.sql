-- AYET callback negative-path coverage.
-- Runs only on the disposable local Supabase database created by CI.
create extension if not exists pgtap with schema extensions;
select extensions.plan(9);

select extensions.ok(
  has_function_privilege('service_role','public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)','EXECUTE')
  and not has_function_privilege('authenticated','public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)','EXECUTE')
  and not has_function_privilege('anon','public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)','EXECUTE'),
  'AYET reward mutation RPC is executable only by service_role'
);

create temporary table ayet_edge_users(id uuid primary key) on commit preserve rows;
do $fixture$
declare v_user uuid:=gen_random_uuid();
begin
  insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,
    raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
  values(v_user,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',
    'ayet-edge-'||v_user::text||'@example.invalid','',now(),
    '{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now());
  insert into ayet_edge_users values(v_user);
  insert into public.wallets(user_id,wallet_type,balance) values(v_user,'FREE',0)
    on conflict (user_id,wallet_type) do nothing;
end;
$fixture$;

select set_config('request.jwt.claim.role','service_role',false);
select set_config('request.jwt.claims','{"role":"service_role"}',false);

select extensions.ok(
  (select count(*)=1 from public.wallets where user_id=(select id from ayet_edge_users) and wallet_type='FREE'),
  'AYET negative-path fixture uses one disposable FREE wallet'
);
select extensions.throws_ok(
  $query$ select public.apply_ayet_reward('ayet-edge-negative-01',(select id from ayet_edge_users),
    'offerwall','conversion',-1,null,null,null,'{}'::jsonb) $query$,
  'P0001','Invalid reward amount sign',
  'a conversion callback cannot carry a negative amount'
);
select extensions.throws_ok(
  $query$ select public.apply_ayet_reward('ayet-edge-positive-02',(select id from ayet_edge_users),
    'offerwall','chargeback',1,null,null,null,'{}'::jsonb) $query$,
  'P0001','Invalid reward amount sign',
  'a chargeback callback cannot carry a positive amount'
);
select extensions.throws_ok(
  $query$ select public.apply_ayet_reward('ayet-edge-type-003',(select id from ayet_edge_users),
    'offerwall','refund',-1,null,null,null,'{}'::jsonb) $query$,
  'P0001','Invalid callback type',
  'an unknown AYET callback type is rejected'
);
select extensions.throws_ok(
  $query$ select public.apply_ayet_reward('ayet-edge-source-04',(select id from ayet_edge_users),
    'unknown','conversion',1,null,null,null,'{}'::jsonb) $query$,
  'P0001','Invalid reward identity',
  'an unknown AYET source is rejected'
);
select extensions.throws_ok(
  $query$ select public.apply_ayet_reward('ayet-edge-missing-05',(select id from ayet_edge_users),
    'offerwall','chargeback',-1,null,null,null,'{}'::jsonb) $query$,
  'P0001','Original conversion not found for this user and source',
  'a chargeback without its original conversion is rejected'
);

select public.apply_ayet_reward('ayet-edge-source-06',(select id from ayet_edge_users),
  'offerwall','conversion',5,null,null,'Edge test','{}'::jsonb);
select extensions.throws_ok(
  $query$ select public.apply_ayet_reward('ayet-edge-source-06',(select id from ayet_edge_users),
    'rewarded_video','chargeback',-5,null,null,'Edge test','{}'::jsonb) $query$,
  'P0001','Original conversion not found for this user and source',
  'a chargeback cannot change the original source'
);

select set_config('request.jwt.claim.role','authenticated',false);
select set_config('request.jwt.claims','{"role":"authenticated"}',false);
select extensions.throws_ok(
  $query$ select public.apply_ayet_reward('ayet-edge-unauth-07',(select id from ayet_edge_users),
    'offerwall','conversion',1,null,null,null,'{}'::jsonb) $query$,
  'P0001','Service role required',
  'authenticated users cannot call the AYET reward mutation RPC'
);
select set_config('request.jwt.claim.role','service_role',false);
select set_config('request.jwt.claims','{"role":"service_role"}',false);

delete from auth.users where id in (select id from ayet_edge_users);
drop table ayet_edge_users;
select set_config('request.jwt.claim.role','',false);
select set_config('request.jwt.claims','{}',false);
select * from extensions.finish();
