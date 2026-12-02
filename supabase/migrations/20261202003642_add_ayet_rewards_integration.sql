-- Recovered source snapshot for the already-applied production migration:
-- version 20261202003642 / add_ayet_rewards_integration.
-- This file documents the live schema state; do not reapply manually.
-- The matching version is already present in Supabase migration history.

create table if not exists public.ayet_reward_events (
  transaction_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('offerwall', 'rewarded_video')),
  callback_type text not null,
  amount numeric(18,4) not null default 0,
  payout_usd numeric(18,6),
  adslot_id text,
  offer_name text,
  wallet_delta numeric(18,4) not null default 0,
  created_at timestamptz not null default now(),
  payload jsonb not null default '{}'::jsonb
);

alter table public.ayet_reward_events enable row level security;
revoke all on public.ayet_reward_events from anon, authenticated;
grant all on public.ayet_reward_events to service_role;

create or replace function public.apply_ayet_reward(
  p_transaction_id text,
  p_user_id uuid,
  p_source text,
  p_callback_type text,
  p_amount numeric,
  p_payout_usd numeric default null,
  p_adslot_id text default null,
  p_offer_name text default null,
  p_payload jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_wallet public.wallets%rowtype;
  v_new_balance numeric(18,4);
  v_delta numeric(18,4);
  v_inserted integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if length(coalesce(p_transaction_id,'')) < 8 or length(p_transaction_id) > 200 then
    raise exception 'Invalid transaction id';
  end if;
  if p_source not in ('offerwall','rewarded_video') then raise exception 'Invalid source'; end if;
  if p_amount is null or abs(p_amount) > 1000000 then raise exception 'Invalid reward amount'; end if;
  if p_callback_type = 'chargeback' and p_amount > 0 then raise exception 'Invalid chargeback amount'; end if;
  if p_callback_type <> 'chargeback' and p_amount < 0 then raise exception 'Invalid reward amount'; end if;

  insert into public.ayet_reward_events
    (transaction_id,user_id,source,callback_type,amount,payout_usd,adslot_id,offer_name,payload)
  values
    (p_transaction_id,p_user_id,p_source,p_callback_type,p_amount,p_payout_usd,p_adslot_id,left(p_offer_name,250),coalesce(p_payload,'{}'::jsonb))
  on conflict (transaction_id) do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return jsonb_build_object('ok',true,'duplicate',true);
  end if;

  select * into v_wallet
  from public.wallets
  where user_id = p_user_id and wallet_type = 'FREE'
  for update;
  if not found then raise exception 'FREE wallet not found'; end if;

  v_new_balance := greatest(0, v_wallet.balance + p_amount);
  v_delta := v_new_balance - v_wallet.balance;

  if v_delta <> 0 then
    update public.wallets
      set balance = v_new_balance, updated_at = now()
      where id = v_wallet.id;

    insert into public.transactions
      (user_id,wallet_type,kind,amount,balance_after,reference,metadata)
    values
      (p_user_id,'FREE',
       case when v_delta < 0 then 'AYET_CHARGEBACK' else 'AYET_REWARD' end,
       v_delta,v_new_balance,'ayet-' || p_transaction_id,
       jsonb_build_object('source',p_source,'callback_type',p_callback_type,
         'payout_usd',p_payout_usd,'adslot_id',p_adslot_id,'offer_name',left(p_offer_name,250)));
  end if;

  update public.ayet_reward_events
    set wallet_delta = v_delta
    where transaction_id = p_transaction_id;

  return jsonb_build_object('ok',true,'duplicate',false,'wallet_delta',v_delta,'balance_after',v_new_balance);
end;
$function$;

revoke all on function public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)
  from public, anon, authenticated;
grant execute on function public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)
  to service_role;
