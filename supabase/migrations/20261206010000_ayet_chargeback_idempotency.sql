-- AYET chargebacks must be independently idempotent from their original conversion.
-- Additive correction to the historical transaction_id-only primary key.
-- Never apply this migration to production without a reviewed backup and explicit release approval.

alter table public.ayet_reward_events
  drop constraint if exists ayet_reward_events_pkey;

alter table public.ayet_reward_events
  add constraint ayet_reward_events_pkey primary key (transaction_id, callback_type);

alter table public.ayet_reward_events
  add column if not exists recovery_due numeric(18,4) not null default 0 check (recovery_due >= 0),
  add column if not exists recovered_amount numeric(18,4) not null default 0 check (recovered_amount >= 0);

-- Recover any shortfall already recorded by the historical clamping implementation.
-- Chargebacks that collided with the old transaction_id-only key were never stored;
-- those require provider-report reconciliation and are deliberately not guessed here.
update public.ayet_reward_events
set recovery_due = greatest(0, abs(amount) - abs(wallet_delta)),
    recovered_amount = 0
where callback_type = 'chargeback'
  and amount < 0
  and recovery_due = 0;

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
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_wallet public.wallets%rowtype;
  v_credit public.ayet_reward_events%rowtype;
  v_original_transaction_id text;
  v_debt record;
  v_amount numeric(18,4);
  v_delta numeric(18,4) := 0;
  v_remaining numeric(18,4) := 0;
  v_take numeric(18,4) := 0;
  v_due numeric(18,4) := 0;
  v_recovered numeric(18,4) := 0;
  v_inserted integer := 0;
  v_new_balance numeric(18,4);
begin
  if coalesce(auth.jwt()->>'role', '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_transaction_id is null or length(p_transaction_id) < 8 or length(p_transaction_id) > 200 then
    raise exception 'Invalid transaction id';
  end if;
  if p_user_id is null or p_source is null or p_source not in ('offerwall','rewarded_video') then
    raise exception 'Invalid reward identity';
  end if;
  if p_callback_type is null or p_callback_type not in ('conversion','chargeback') then
    raise exception 'Invalid callback type';
  end if;
  if p_amount is null or abs(p_amount) > 1000000 then
    raise exception 'Invalid reward amount';
  end if;

  v_amount := round(p_amount, 4);
  if (p_callback_type = 'conversion' and v_amount <= 0)
     or (p_callback_type = 'chargeback' and v_amount >= 0) then
    raise exception 'Invalid reward amount sign';
  end if;

  insert into public.ayet_reward_events
    (transaction_id,user_id,source,callback_type,amount,payout_usd,adslot_id,offer_name,payload)
  values
    (p_transaction_id,p_user_id,p_source,p_callback_type,v_amount,p_payout_usd,p_adslot_id,
     left(p_offer_name,250),coalesce(p_payload,'{}'::jsonb))
  on conflict (transaction_id, callback_type) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    return jsonb_build_object('ok',true,'duplicate',true,'callback_type',p_callback_type);
  end if;

  -- Serialize all reward and reversal operations for this user's FREE wallet.
  select * into v_wallet
  from public.wallets
  where user_id = p_user_id and wallet_type = 'FREE'
  for update;
  if not found then
    raise exception 'FREE wallet not found';
  end if;

  -- ayeT-Studios documents reversal IDs with an r- prefix. Keep the
  -- provider reversal ID as the idempotency key, but resolve its original
  -- conversion ID before validating ownership and amount.
  v_original_transaction_id := case
    when p_callback_type = 'chargeback' and left(p_transaction_id, 2) = 'r-'
      then substring(p_transaction_id from 3)
    else p_transaction_id
  end;
  if p_callback_type = 'chargeback' and length(v_original_transaction_id) < 8 then
    raise exception 'Invalid original conversion transaction id';
  end if;

  if p_callback_type = 'conversion' then
    v_remaining := v_amount;
    -- Recover earlier chargebacks before crediting new spendable points.
    for v_debt in
      select transaction_id,recovery_due
      from public.ayet_reward_events
      where user_id = p_user_id and callback_type = 'chargeback' and recovery_due > 0
      order by created_at,transaction_id
      for update
    loop
      exit when v_remaining <= 0;
      v_take := least(v_remaining,v_debt.recovery_due);
      update public.ayet_reward_events
        set recovery_due = recovery_due - v_take,
            recovered_amount = recovered_amount + v_take
        where transaction_id = v_debt.transaction_id and callback_type = 'chargeback';
      v_remaining := v_remaining - v_take;
      v_recovered := v_recovered + v_take;
    end loop;
    v_delta := v_remaining;
  else
    -- A chargeback must refer to the same user's original conversion and amount.
    select * into v_credit
    from public.ayet_reward_events
    where transaction_id = v_original_transaction_id and callback_type = 'conversion'
    for update;
    if not found or v_credit.user_id <> p_user_id or v_credit.source <> p_source then
      raise exception 'Original conversion not found for this user and source';
    end if;
    if v_credit.amount <> abs(v_amount) then
      raise exception 'Chargeback amount does not match original conversion';
    end if;
    v_take := least(v_wallet.balance, abs(v_amount));
    v_delta := -v_take;
    v_due := abs(v_amount) - v_take;
  end if;

  if v_delta <> 0 then
    v_new_balance := v_wallet.balance + v_delta;
    if v_new_balance < 0 then
      raise exception 'FREE wallet balance cannot become negative';
    end if;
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
         'payout_usd',p_payout_usd,'adslot_id',p_adslot_id,'offer_name',left(p_offer_name,250),
         'recovered_previous_chargebacks',v_recovered,'recovery_due',v_due));
  else
    v_new_balance := v_wallet.balance;
  end if;

  update public.ayet_reward_events
    set wallet_delta = v_delta,
        recovery_due = v_due,
        recovered_amount = v_recovered
    where transaction_id = p_transaction_id and callback_type = p_callback_type;

  return jsonb_build_object('ok',true,'duplicate',false,'callback_type',p_callback_type,
    'wallet_delta',v_delta,'balance_after',v_new_balance,
    'recovery_due',v_due,'recovered_previous_chargebacks',v_recovered);
end;
$function$;

revoke all on function public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)
  from public, anon, authenticated;
grant execute on function public.apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb)
  to service_role;
