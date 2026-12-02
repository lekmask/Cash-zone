-- AYET: allow a chargeback callback to reuse the original conversion transaction_id.
-- Keep each callback type idempotent while preserving the original conversion event.
-- Apply in preproduction first; do not run against production without validation.

alter table public.ayet_reward_events
  drop constraint if exists ayet_reward_events_pkey;

create unique index if not exists ayet_reward_events_transaction_callback_uidx
  on public.ayet_reward_events (transaction_id, callback_type);

alter table public.ayet_reward_events
  add constraint ayet_reward_events_pkey
  primary key using index ayet_reward_events_transaction_callback_uidx;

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
  if p_source not in ('offerwall','rewarded_video') then
    raise exception 'Invalid source';
  end if;
  if p_callback_type not in ('conversion','chargeback') then
    raise exception 'Invalid callback type';
  end if;
  if p_amount is null or abs(p_amount) > 1000000 then
    raise exception 'Invalid reward amount';
  end if;
  if p_callback_type = 'chargeback' and p_amount > 0 then
    raise exception 'Invalid chargeback amount';
  end if;
  if p_callback_type = 'conversion' and p_amount < 0 then
    raise exception 'Invalid conversion amount';
  end if;

  insert into public.ayet_reward_events
    (transaction_id,user_id,source,callback_type,amount,payout_usd,adslot_id,offer_name,payload)
  values
    (p_transaction_id,p_user_id,p_source,p_callback_type,p_amount,p_payout_usd,
     p_adslot_id,left(p_offer_name,250),coalesce(p_payload,'{}'::jsonb))
  on conflict (transaction_id, callback_type) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    return jsonb_build_object('ok',true,'duplicate',true,'callback_type',p_callback_type);
  end if;

  select * into v_wallet
  from public.wallets
  where user_id = p_user_id and wallet_type = 'FREE'
  for update;
  if not found then
    raise exception 'FREE wallet not found';
  end if;

  -- Never allow a negative wallet. The event retains the requested amount;
  -- wallet_delta records the amount actually applied.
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
       case when p_callback_type = 'chargeback' then 'AYET_CHARGEBACK' else 'AYET_REWARD' end,
       v_delta,v_new_balance,
       'ayet-' || p_transaction_id || '-' || p_callback_type,
       jsonb_build_object('source',p_source,'callback_type',p_callback_type,
         'payout_usd',p_payout_usd,'adslot_id',p_adslot_id,'offer_name',left(p_offer_name,250)));
  end if;

  update public.ayet_reward_events
    set wallet_delta = v_delta
    where transaction_id = p_transaction_id
      and callback_type = p_callback_type;

  return jsonb_build_object('ok',true,'duplicate',false,
    'callback_type',p_callback_type,'wallet_delta',v_delta,'balance_after',v_new_balance);
end;
$function$;

revoke all on function public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)
  from public, anon, authenticated;
grant execute on function public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)
  to service_role;
