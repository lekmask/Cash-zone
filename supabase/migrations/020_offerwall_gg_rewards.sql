-- Offerwall.GG rewards: signed server callbacks, idempotent credits and reversals.
create table if not exists public.offerwall_reward_events (
  transaction_id text not null,
  status text not null check (status in ('credited','reversed')),
  user_id uuid not null references auth.users(id) on delete restrict,
  currency_amount numeric(20,4) not null,
  payout_usd numeric(20,6),
  offer_id text,
  offer_name text,
  wallet_delta numeric(20,4) not null default 0,
  debt_delta numeric(20,4) not null default 0,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (transaction_id, status),
  check ((status = 'credited' and currency_amount > 0) or (status = 'reversed' and currency_amount < 0))
);
create table if not exists public.offerwall_user_debts (
  user_id uuid primary key references auth.users(id) on delete restrict,
  amount numeric(20,4) not null default 0 check (amount >= 0),
  updated_at timestamptz not null default now()
);
alter table public.offerwall_reward_events enable row level security;
alter table public.offerwall_user_debts enable row level security;
revoke all on public.offerwall_reward_events from anon, authenticated;
revoke all on public.offerwall_user_debts from anon, authenticated;
grant select, insert, update on public.offerwall_reward_events to service_role;
grant select, insert, update on public.offerwall_user_debts to service_role;

create or replace function public.apply_offerwall_reward(
  p_transaction_id text, p_status text, p_user_id uuid, p_currency_amount numeric,
  p_payout_usd numeric default null, p_offer_id text default null,
  p_offer_name text default null, p_payload jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_wallet public.wallets%rowtype;
  v_original public.offerwall_reward_events%rowtype;
  v_debt numeric(20,4);
  v_wallet_delta numeric(20,4) := 0;
  v_debt_delta numeric(20,4) := 0;
  v_new_balance numeric(20,4);
  v_inserted integer;
  v_amount numeric(20,4);
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Service role required'; end if;
  if p_transaction_id is null or length(p_transaction_id) < 8 or length(p_transaction_id) > 64 then raise exception 'Invalid transaction id'; end if;
  if p_status not in ('credited','reversed') then raise exception 'Invalid status'; end if;
  if p_user_id is null or p_currency_amount is null or abs(p_currency_amount) > 1000000 then raise exception 'Invalid reward'; end if;
  v_amount := round(p_currency_amount, 4);
  if (p_status = 'credited' and v_amount <= 0) or (p_status = 'reversed' and v_amount >= 0) then raise exception 'Invalid reward sign'; end if;
  if p_status = 'credited' and exists (select 1 from public.offerwall_reward_events e where e.transaction_id = p_transaction_id and e.status = 'reversed') then
    raise exception 'Conversion already reversed';
  end if;
  if p_status = 'reversed' then
    select * into v_original from public.offerwall_reward_events e
    where e.transaction_id = p_transaction_id and e.status = 'credited' and e.user_id = p_user_id;
    if not found then raise exception 'Original credited conversion not found'; end if;
    if v_amount <> -v_original.currency_amount then raise exception 'Reversal amount mismatch'; end if;
  end if;
  insert into public.offerwall_reward_events(transaction_id,status,user_id,currency_amount,payout_usd,offer_id,offer_name,payload)
  values (p_transaction_id,p_status,p_user_id,v_amount,p_payout_usd,left(p_offer_id,120),left(p_offer_name,250),coalesce(p_payload,'{}'::jsonb))
  on conflict (transaction_id,status) do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then return jsonb_build_object('ok',true,'duplicate',true); end if;

  select * into v_wallet from public.wallets where user_id = p_user_id and wallet_type = 'FREE' for update;
  if not found then raise exception 'FREE wallet not found'; end if;
  insert into public.offerwall_user_debts(user_id,amount) values (p_user_id,0) on conflict (user_id) do nothing;
  select amount into v_debt from public.offerwall_user_debts where user_id = p_user_id for update;

  if p_status = 'credited' then
    v_debt_delta := least(v_debt, v_amount);
    v_wallet_delta := v_amount - v_debt_delta;
    update public.offerwall_user_debts set amount = amount - v_debt_delta, updated_at = now() where user_id = p_user_id;
  else
    v_wallet_delta := -least(v_wallet.balance, abs(v_amount));
    v_debt_delta := abs(v_amount) - abs(v_wallet_delta);
    update public.offerwall_user_debts set amount = amount + v_debt_delta, updated_at = now() where user_id = p_user_id;
  end if;

  v_new_balance := v_wallet.balance + v_wallet_delta;
  if v_wallet_delta <> 0 then
    update public.wallets set balance = v_new_balance, updated_at = now() where id = v_wallet.id;
    insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference,metadata)
    values (p_user_id,'FREE',case when p_status = 'reversed' then 'OFFERWALL_REVERSAL' else 'OFFERWALL_REWARD' end,
      v_wallet_delta,v_new_balance,'offerwall-' || p_transaction_id || '-' || p_status,
      jsonb_build_object('provider','Offerwall.GG','transaction_id',p_transaction_id,'status',p_status,
        'offer_id',p_offer_id,'offer_name',left(p_offer_name,250),'payout_usd',p_payout_usd,'debt_delta',v_debt_delta));
  end if;
  update public.offerwall_reward_events set wallet_delta = v_wallet_delta, debt_delta = v_debt_delta
  where transaction_id = p_transaction_id and status = p_status;
  return jsonb_build_object('ok',true,'duplicate',false,'wallet_delta',v_wallet_delta,'debt_delta',v_debt_delta,'balance_after',v_new_balance);
end;
$function$;
revoke all on function public.apply_offerwall_reward(text,text,uuid,numeric,numeric,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.apply_offerwall_reward(text,text,uuid,numeric,numeric,text,text,jsonb) to service_role;
