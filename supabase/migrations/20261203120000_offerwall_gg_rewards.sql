-- Offerwall.GG integration: isolated identity mapping, signed callbacks, idempotency and non-negative FREE wallet.
-- Additive only. Do not apply to production until migration history is reconciled and staging restore is verified.
create table if not exists public.offerwall_gg_user_refs (
  ref uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.offerwall_gg_user_refs enable row level security;
revoke all on public.offerwall_gg_user_refs from public, anon, authenticated;
grant all on public.offerwall_gg_user_refs to service_role;

create or replace function public.get_offerwall_gg_user_ref()
returns uuid language plpgsql security definer set search_path = pg_catalog, public, auth, pg_temp as $function$
declare v_ref uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  insert into public.offerwall_gg_user_refs(user_id) values(auth.uid()) on conflict(user_id) do nothing;
  select ref into v_ref from public.offerwall_gg_user_refs where user_id=auth.uid();
  if v_ref is null then raise exception 'Offerwall identity unavailable'; end if;
  return v_ref;
end;
$function$;
revoke all on function public.get_offerwall_gg_user_ref() from public, anon;
grant execute on function public.get_offerwall_gg_user_ref() to authenticated;

create table if not exists public.offerwall_gg_reward_events (
  id uuid primary key default gen_random_uuid(),
  transaction_id text not null,
  event_status text not null check (event_status in ('credited','reversed')),
  user_id uuid not null references auth.users(id) on delete cascade,
  currency_amount numeric(20,6) not null,
  wallet_delta numeric(20,6) not null default 0,
  recovered_amount numeric(20,6) not null default 0,
  recovery_due numeric(20,6) not null default 0,
  offer_id text, offer_name text, goal_id text, currency_name text,
  created_at timestamptz not null default now(),
  unique(transaction_id,event_status),
  check (event_status='credited' or wallet_delta<=0),
  check (recovery_due>=0 and recovered_amount>=0)
);
create index if not exists idx_offerwall_gg_events_user_created on public.offerwall_gg_reward_events(user_id,created_at);
alter table public.offerwall_gg_reward_events enable row level security;
revoke all on public.offerwall_gg_reward_events from public, anon, authenticated;
grant all on public.offerwall_gg_reward_events to service_role;

create table if not exists public.offerwall_gg_recovery_allocations (
  id uuid primary key default gen_random_uuid(),
  reversal_event_id uuid not null references public.offerwall_gg_reward_events(id),
  credit_event_id uuid not null references public.offerwall_gg_reward_events(id),
  amount numeric(20,6) not null check(amount>0),
  restored_at timestamptz,
  created_at timestamptz not null default now(),
  unique(reversal_event_id,credit_event_id)
);
alter table public.offerwall_gg_recovery_allocations enable row level security;
revoke all on public.offerwall_gg_recovery_allocations from public, anon, authenticated;
grant all on public.offerwall_gg_recovery_allocations to service_role;

create or replace function public.apply_offerwall_gg_reward(
  p_user_ref uuid, p_transaction_id text, p_status text, p_currency_amount numeric,
  p_offer_id text default null, p_offer_name text default null, p_goal_id text default null,
  p_currency_name text default null
) returns jsonb language plpgsql security definer set search_path = pg_catalog, public, auth, pg_temp as $function$
declare
  v_user_id uuid; v_wallet public.wallets%rowtype; v_credit public.offerwall_gg_reward_events%rowtype;
  v_debt record; v_event_id uuid; v_inserted integer;
  v_remaining numeric(20,6); v_take numeric(20,6); v_delta numeric(20,6);
  v_recovered numeric(20,6):=0; v_due numeric(20,6):=0;
begin
  if coalesce(auth.role(),'')<>'service_role' then raise exception 'Service role required'; end if;
  if p_user_ref is null or length(coalesce(p_transaction_id,''))<8 or length(p_transaction_id)>128 then raise exception 'Invalid callback identity'; end if;
  if p_status is null or p_status not in ('credited','reversed') then raise exception 'Invalid callback status'; end if;
  if p_currency_amount is null or abs(p_currency_amount)>1000000 then raise exception 'Invalid callback amount'; end if;
  if (p_status='credited' and p_currency_amount<=0) or (p_status='reversed' and p_currency_amount>=0) then raise exception 'Callback amount sign does not match status'; end if;
  select user_id into v_user_id from public.offerwall_gg_user_refs where ref=p_user_ref;
  if v_user_id is null then raise exception 'Unknown Offerwall user reference'; end if;

  insert into public.offerwall_gg_reward_events(transaction_id,event_status,user_id,currency_amount,offer_id,offer_name,goal_id,currency_name)
  values(p_transaction_id,p_status,v_user_id,p_currency_amount,left(p_offer_id,120),left(p_offer_name,250),left(p_goal_id,120),left(p_currency_name,40))
  on conflict(transaction_id,event_status) do nothing;
  get diagnostics v_inserted=row_count;
  if v_inserted=0 then return jsonb_build_object('ok',true,'duplicate',true,'status',p_status); end if;

  select * into v_wallet from public.wallets where user_id=v_user_id and wallet_type='FREE' for update;
  if not found then raise exception 'FREE wallet not found'; end if;
  select id into v_event_id from public.offerwall_gg_reward_events where transaction_id=p_transaction_id and event_status=p_status;

  if p_status='credited' then
    v_remaining:=p_currency_amount;
    for v_debt in
      select id,recovery_due from public.offerwall_gg_reward_events
      where user_id=v_user_id and event_status='reversed' and recovery_due>0
      order by created_at,id for update
    loop
      exit when v_remaining<=0;
      v_take:=least(v_remaining,v_debt.recovery_due);
      update public.offerwall_gg_reward_events set recovery_due=recovery_due-v_take,recovered_amount=recovered_amount+v_take where id=v_debt.id;
      insert into public.offerwall_gg_recovery_allocations(reversal_event_id,credit_event_id,amount) values(v_debt.id,v_event_id,v_take);
      v_remaining:=v_remaining-v_take; v_recovered:=v_recovered+v_take;
    end loop;
    v_delta:=v_remaining;
    if v_delta>0 then
      update public.wallets set balance=balance+v_delta,updated_at=now() where id=v_wallet.id;
      insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference,metadata)
      values(v_user_id,'FREE','OFFERWALL_GG_REWARD',v_delta,v_wallet.balance+v_delta,
        'offerwall-gg-'||p_transaction_id||'-credited',
        jsonb_build_object('provider','Offerwall.GG','offer_id',p_offer_id,'offer_name',left(p_offer_name,250),'goal_id',p_goal_id,'recovered_previous_reversal',v_recovered));
    end if;
    update public.offerwall_gg_reward_events set wallet_delta=v_delta,recovered_amount=v_recovered where id=v_event_id;
    return jsonb_build_object('ok',true,'duplicate',false,'status',p_status,'wallet_delta',v_delta,'recovered_previous_reversal',v_recovered);
  end if;

  select * into v_credit from public.offerwall_gg_reward_events where transaction_id=p_transaction_id and event_status='credited' for update;
  if not found or v_credit.user_id<>v_user_id then raise exception 'Original credited conversion not found'; end if;
  if abs(p_currency_amount)<>v_credit.currency_amount then raise exception 'Reversal amount mismatch'; end if;

  for v_debt in
    select id,reversal_event_id,amount from public.offerwall_gg_recovery_allocations
    where credit_event_id=v_credit.id and restored_at is null order by created_at,id for update
  loop
    update public.offerwall_gg_reward_events set recovery_due=recovery_due+v_debt.amount,recovered_amount=greatest(0,recovered_amount-v_debt.amount) where id=v_debt.reversal_event_id;
    update public.offerwall_gg_recovery_allocations set restored_at=now() where id=v_debt.id;
    v_recovered:=v_recovered+v_debt.amount;
  end loop;

  v_delta:=least(v_wallet.balance,v_credit.wallet_delta);
  v_due:=v_credit.wallet_delta-v_delta;
  if v_delta>0 then
    update public.wallets set balance=balance-v_delta,updated_at=now() where id=v_wallet.id;
    insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference,metadata)
    values(v_user_id,'FREE','OFFERWALL_GG_REVERSAL',-v_delta,v_wallet.balance-v_delta,
      'offerwall-gg-'||p_transaction_id||'-reversed',
      jsonb_build_object('provider','Offerwall.GG','transaction_id',p_transaction_id,'unrecovered_wallet_amount',v_due,'restored_previous_recovery',v_recovered));
  end if;
  update public.offerwall_gg_reward_events set wallet_delta=-v_delta,recovery_due=v_due,recovered_amount=v_recovered where id=v_event_id;
  return jsonb_build_object('ok',true,'duplicate',false,'status',p_status,'wallet_delta',-v_delta,'recovery_due',v_due,'restored_previous_recovery',v_recovered);
end;
$function$;
revoke all on function public.apply_offerwall_gg_reward(uuid,text,text,numeric,text,text,text,text) from public,anon,authenticated;
grant execute on function public.apply_offerwall_gg_reward(uuid,text,text,numeric,text,text,text,text) to service_role;
