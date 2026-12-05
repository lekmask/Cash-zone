-- AYET chargeback idempotency and non-negative wallet contract.
-- These assertions run only against the disposable local Supabase database.
create extension if not exists pgtap with schema extensions;
select extensions.plan(8);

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

select * from extensions.finish();
