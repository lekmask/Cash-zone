-- Cash Zone initial database setup
-- Run once in Supabase Dashboard > SQL Editor on an empty project schema.
-- The transaction ensures a failed migration leaves no partial schema.
begin;
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  statements text[],
  name text
);

-- ===== 001_cash_zone.sql =====
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'USER'
    check (role in ('USER','OWNER','ADMIN','MODERATOR','SUPPORT','SYSTEM')),
  referral_code text unique not null default substr(replace(gen_random_uuid()::text,'-',''),1,12),
  referred_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  wallet_type text not null check (wallet_type in ('FREE','POKER','REWARD')),
  balance numeric(20,6) not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now(),
  unique(user_id,wallet_type)
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  wallet_type text not null check (wallet_type in ('FREE','POKER','REWARD','EUR')),
  kind text not null,
  amount numeric(20,6) not null,
  balance_after numeric(20,6),
  reference text unique,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.missions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  mission_type text not null,
  reward_free numeric(20,6) not null default 0,
  active boolean not null default true,
  conditions jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mission_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  status text not null check (status in ('PENDING','APPROVED','REJECTED')),
  evidence jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(user_id,mission_id)
);

create table if not exists public.advertisements (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  provider text,
  active boolean not null default true,
  metadata jsonb not null default '{}'::jsonb
);

create table if not exists public.ad_views (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  advertisement_id uuid not null references public.advertisements(id),
  verified boolean not null default false,
  view_token text unique,
  reward_free numeric(20,6) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.wheel_rewards (
  id uuid primary key default gen_random_uuid(),
  wheel_type text not null check (wheel_type in ('FREE','POKER')),
  name text not null,
  amount numeric(20,6) not null,
  probability numeric(5,2) not null check (probability >= 0 and probability <= 100),
  active boolean not null default true
);

create table if not exists public.wheel_configurations (
  id text primary key,
  wheel_type text not null unique check (wheel_type in ('FREE','POKER')),
  daily_limit integer not null default 1 check (daily_limit >= 1),
  timezone text not null default 'UTC',
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.wheel_spins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  wheel_type text not null check (wheel_type in ('FREE','POKER')),
  reward_id uuid references public.wheel_rewards(id),
  amount numeric(20,6) not null,
  created_at timestamptz not null default now()
);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users(id) on delete cascade,
  referred_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(referred_id)
);

create table if not exists public.referral_commissions (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users(id) on delete cascade,
  referred_id uuid not null references auth.users(id) on delete cascade,
  gross_revenue numeric(20,6) not null,
  commission numeric(20,6) not null,
  reference text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.owner_bonuses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  gross_revenue numeric(20,6) not null,
  bonus_amount numeric(20,6) not null,
  accounting_kind text not null default 'PLATFORM_CHARGE',
  reference text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.partner_revenues (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  gross_amount numeric(20,6) not null,
  eligible_for_owner_bonus boolean not null default false,
  reference text unique,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.compliance_settings (
  jurisdiction_code text primary key,
  jurisdiction_name text not null,
  real_money_poker_enabled boolean not null default false,
  withdrawal_currency text not null default 'EUR',
  legal_review_required boolean not null default true,
  age_verification_required boolean not null default false,
  kyc_required boolean not null default false,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_eur numeric(20,6) not null check (amount_eur > 0),
  status text not null default 'PENDING'
    check (status in ('PENDING','APPROVED','PAID','REJECTED','CANCELLED')),
  proof jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gift_catalogs (
  id uuid primary key default gen_random_uuid(),
  catalog_type text not null check (catalog_type in ('FREE','REWARD')),
  name text not null,
  active boolean not null default true
);

create table if not exists public.gift_cards (
  id uuid primary key default gen_random_uuid(),
  catalog_id uuid not null references public.gift_catalogs(id) on delete cascade,
  name text not null,
  value numeric(20,6) not null,
  cost numeric(20,6) not null,
  active boolean not null default true,
  stock integer
);

create table if not exists public.gift_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  gift_card_id uuid not null references public.gift_cards(id),
  status text not null default 'PENDING'
    check (status in ('PENDING','FULFILLED','CANCELLED','FAILED')),
  delivery jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.poker_tables (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mode text not null check (mode in ('FREE','REAL')),
  max_players integer not null default 9 check (max_players between 2 and 9),
  is_private boolean not null default false,
  active boolean not null default true,
  real_money_authorized boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.poker_games (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.poker_tables(id),
  mode text not null check (mode in ('FREE','REAL')),
  state text not null default 'WAITING',
  created_at timestamptz not null default now()
);

create table if not exists public.poker_players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.poker_games(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  seat integer not null,
  unique(game_id,user_id),
  unique(game_id,seat)
);

create table if not exists public.poker_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('FREE','REAL')),
  amount numeric(20,6) not null,
  kind text not null,
  reference text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null default '',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id),
  action text not null,
  target_type text,
  target_id text,
  changes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.wallets alter column user_id set not null;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id,display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name','Utilisateur'));
  insert into public.wallets(user_id,wallet_type,balance)
  select new.id, t, 0 from (values ('FREE'),('POKER'),('REWARD')) v(t)
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users for each row execute procedure public.handle_new_user();

create or replace function public.is_privileged()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id=auth.uid() and role in ('OWNER','ADMIN','MODERATOR','SUPPORT','SYSTEM')
  );
$$;

create or replace function public.convert_free_to_poker(p_free numeric)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_free public.wallets%rowtype;
  v_poker public.wallets%rowtype;
  v_poker_amount numeric(20,6);
begin
  if p_free <= 0 then raise exception 'Montant invalide'; end if;
  v_poker_amount := p_free / 2;
  select * into v_free from public.wallets
    where user_id=auth.uid() and wallet_type='FREE' for update;
  if v_free.id is null or v_free.balance < p_free then raise exception 'Solde FREE insuffisant'; end if;
  select * into v_poker from public.wallets
    where user_id=auth.uid() and wallet_type='POKER' for update;
  update public.wallets set balance=balance-p_free,updated_at=now()
    where id=v_free.id;
  update public.wallets set balance=balance+v_poker_amount,updated_at=now()
    where id=v_poker.id;
  insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference)
  values
    (auth.uid(),'FREE','CONVERSION_TO_POKER',-p_free,v_free.balance-p_free,'conv-free-'||gen_random_uuid()),
    (auth.uid(),'POKER','CONVERSION_FROM_FREE',v_poker_amount,v_poker.balance+v_poker_amount,'conv-poker-'||gen_random_uuid());
end $$;

create or replace function public.credit_free(p_user uuid,p_amount numeric,p_kind text,p_reference text,p_metadata jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_wallet public.wallets%rowtype;
begin
  if auth.uid() is distinct from p_user and not public.is_privileged() then
    raise exception 'Accès refusé';
  end if;
  if p_amount <= 0 then raise exception 'Montant invalide'; end if;
  if exists(select 1 from public.transactions where reference=p_reference) then
    return;
  end if;
  select * into v_wallet from public.wallets
    where user_id=p_user and wallet_type='FREE' for update;
  update public.wallets set balance=balance+p_amount,updated_at=now()
    where id=v_wallet.id;
  insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference,metadata)
  values(p_user,'FREE',p_kind,p_amount,v_wallet.balance+p_amount,p_reference,p_metadata);
end $$;

create or replace function public.submit_mission(p_mission uuid,p_evidence jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  insert into public.mission_completions(user_id,mission_id,status,evidence)
  values(auth.uid(),p_mission,'PENDING',p_evidence)
  on conflict(user_id,mission_id) do update set evidence=excluded.evidence
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.approve_mission(p_completion uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_completion public.mission_completions%rowtype; v_mission public.missions%rowtype;
begin
  if not public.is_privileged() then raise exception 'Accès refusé'; end if;
  select * into v_completion from public.mission_completions where id=p_completion for update;
  select * into v_mission from public.missions where id=v_completion.mission_id;
  if v_completion.status='APPROVED' then return; end if;
  update public.mission_completions set status='APPROVED' where id=p_completion;
  perform public.credit_free(v_completion.user_id,v_mission.reward_free,'MISSION_APPROVED','mission-'||p_completion::text,jsonb_build_object('mission_id',v_mission.id));
end $$;

create or replace function public.spin_wheel(p_wheel text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_config public.wheel_configurations%rowtype;
  v_reward public.wheel_rewards%rowtype;
  v_today integer;
  v_wallet public.wallets%rowtype;
  v_roll numeric(8,6);
  v_cumulative numeric(8,6) := 0;
  v_candidate public.wheel_rewards%rowtype;
begin
  if p_wheel not in ('FREE','POKER') then raise exception 'Roues invalides'; end if;
  select * into v_config from public.wheel_configurations where wheel_type=p_wheel;
  if v_config.id is null then raise exception 'Configuration de roue inexistante'; end if;
  select count(*) into v_today from public.wheel_spins
    where user_id=auth.uid() and wheel_type=p_wheel
      and created_at >= date_trunc('day',now() at time zone v_config.timezone);
  if v_today >= v_config.daily_limit then raise exception 'Limite quotidienne atteinte'; end if;
  if (select coalesce(sum(probability),0) from public.wheel_rewards where wheel_type=p_wheel and active) <> 100 then
    raise exception 'Les probabilités doivent totaliser 100';
  end if;
  v_roll := random()*100;
  for v_candidate in
    select * from public.wheel_rewards
    where wheel_type=p_wheel and active
    order by id
  loop
    v_cumulative := v_cumulative + v_candidate.probability;
    if v_roll <= v_cumulative then
      v_reward := v_candidate;
      exit;
    end if;
  end loop;
  if v_reward.id is null then raise exception 'Aucune récompense configurée'; end if;
  insert into public.wheel_spins(user_id,wheel_type,reward_id,amount)
  values(auth.uid(),p_wheel,v_reward.id,v_reward.amount);
  if p_wheel='FREE' then
    perform public.credit_free(auth.uid(),v_reward.amount,'WHEEL_FREE','wheel-free-'||gen_random_uuid(),jsonb_build_object('reward_id',v_reward.id));
  else
    select * into v_wallet from public.wallets
      where user_id=auth.uid() and wallet_type='POKER' for update;
    update public.wallets set balance=balance+v_reward.amount,updated_at=now() where id=v_wallet.id;
    insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference)
    values(auth.uid(),'POKER','WHEEL_POKER',v_reward.amount,v_wallet.balance+v_reward.amount,'wheel-poker-'||gen_random_uuid());
  end if;
  return jsonb_build_object('wheel',p_wheel,'reward',v_reward.name,'amount',v_reward.amount);
end $$;

create or replace function public.request_withdrawal(p_amount numeric)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_wallet public.wallets%rowtype; v_id uuid;
begin
  select * into v_wallet from public.wallets
    where user_id=auth.uid() and wallet_type='REWARD' for update;
  if v_wallet.id is null or v_wallet.balance < p_amount then raise exception 'Solde insuffisant'; end if;
  insert into public.withdrawals(user_id,amount_eur) values(auth.uid(),p_amount) returning id into v_id;
  update public.wallets set balance=balance-p_amount,updated_at=now() where id=v_wallet.id;
  insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference)
  values(auth.uid(),'REWARD','WITHDRAWAL_REQUEST',-p_amount,v_wallet.balance-p_amount,'withdraw-'||v_id::text);
  return v_id;
end $$;

create or replace function public.configure_wheel(
  p_wheel text,
  p_daily_limit integer,
  p_timezone text,
  p_rewards jsonb
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_probability_sum numeric;
  v_reward jsonb;
begin
  if not public.is_privileged() then raise exception 'Accès refusé'; end if;
  if p_wheel not in ('FREE','POKER') then raise exception 'Roues invalides'; end if;
  if p_daily_limit < 1 then raise exception 'Fréquence invalide'; end if;
  select coalesce(sum((item->>'probability')::numeric),0)
  into v_probability_sum
  from jsonb_array_elements(p_rewards) item;
  if v_probability_sum <> 100 then raise exception 'Les probabilités doivent totaliser 100'; end if;

  update public.wheel_configurations
  set daily_limit=p_daily_limit, timezone=p_timezone, updated_by=auth.uid(), updated_at=now()
  where wheel_type=p_wheel;
  if not found then
    insert into public.wheel_configurations(id,wheel_type,daily_limit,timezone,updated_by)
    values (p_wheel||'-wheel',p_wheel,p_daily_limit,p_timezone,auth.uid());
  end if;

  delete from public.wheel_rewards where wheel_type=p_wheel;
  for v_reward in select * from jsonb_array_elements(p_rewards)
  loop
    insert into public.wheel_rewards(wheel_type,name,amount,probability,active)
    values(
      p_wheel,
      v_reward->>'name',
      (v_reward->>'amount')::numeric,
      (v_reward->>'probability')::numeric,
      coalesce((v_reward->>'active')::boolean,true)
    );
  end loop;

  insert into public.admin_logs(actor_id,action,target_type,changes)
  values(auth.uid(),'CONFIGURE_WHEEL','wheel_configurations',
         jsonb_build_object('wheel',p_wheel,'daily_limit',p_daily_limit,'timezone',p_timezone,'rewards',p_rewards));
end $$;

create or replace function public.record_referral_commission(
  p_referrer uuid,
  p_referred uuid,
  p_gross numeric,
  p_rate numeric,
  p_reference text
)
returns void language plpgsql security definer set search_path = public as $$
declare v_commission numeric(20,6); v_wallet public.wallets%rowtype;
begin
  if not public.is_privileged() then raise exception 'Accès refusé'; end if;
  if p_gross < 0 or p_rate < 0 or p_rate > 100 then raise exception 'Valeurs de commission invalides'; end if;
  if exists(select 1 from public.referral_commissions where reference=p_reference) then return; end if;
  v_commission := p_gross * p_rate / 100;
  insert into public.referral_commissions(referrer_id,referred_id,gross_revenue,commission,reference)
  values(p_referrer,p_referred,p_gross,v_commission,p_reference);
  select * into v_wallet from public.wallets
    where user_id=p_referrer and wallet_type='REWARD' for update;
  update public.wallets set balance=balance+v_commission,updated_at=now() where id=v_wallet.id;
  insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference)
  values(p_referrer,'REWARD','REFERRAL_COMMISSION',v_commission,v_wallet.balance+v_commission,p_reference);
end $$;

create or replace function public.record_owner_bonus(
  p_gross numeric,
  p_reference text,
  p_source text
)
returns void language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_bonus numeric(20,6);
begin
  select id into v_owner from public.profiles
  where id=auth.uid() and role='OWNER';
  if v_owner is null then raise exception 'Réservé au compte OWNER'; end if;
  if p_gross < 0 then raise exception 'Revenu brut invalide'; end if;
  if exists(select 1 from public.owner_bonuses where reference=p_reference) then return; end if;
  v_bonus := p_gross * 0.30;
  insert into public.partner_revenues(source,gross_amount,eligible_for_owner_bonus,reference,metadata)
  values(p_source,p_gross,true,p_reference,jsonb_build_object('accounting_kind','PLATFORM_CHARGE'));
  insert into public.owner_bonuses(owner_id,gross_revenue,bonus_amount,accounting_kind,reference)
  values(v_owner,p_gross,v_bonus,'PLATFORM_CHARGE',p_reference);
  insert into public.admin_logs(actor_id,action,target_type,changes)
  values(v_owner,'RECORD_OWNER_BONUS','owner_bonuses',
         jsonb_build_object('gross',p_gross,'bonus',v_bonus,'source',p_source,'reference',p_reference));
end $$;

create or replace function public.verify_ad_view(p_view_token text,p_advertisement uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_view public.ad_views%rowtype;
begin
  select * into v_view from public.ad_views
  where view_token=p_view_token and advertisement_id=p_advertisement and user_id=auth.uid()
  for update;
  if v_view.id is null then raise exception 'Vue publicitaire invalide'; end if;
  if v_view.verified then return; end if;
  update public.ad_views set verified=true where id=v_view.id;
  perform public.credit_free(auth.uid(),v_view.reward_free,'AD_VIEW_VERIFIED','ad-view-'||v_view.id::text,
                            jsonb_build_object('advertisement_id',p_advertisement));
end $$;

create or replace function public.purchase_gift_card(p_gift_card uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_card public.gift_cards%rowtype;
  v_catalog public.gift_catalogs%rowtype;
  v_wallet public.wallets%rowtype;
  v_wallet_type text;
  v_order uuid;
begin
  select * into v_card from public.gift_cards where id=p_gift_card and active for update;
  if v_card.id is null then raise exception 'Carte cadeau indisponible'; end if;
  if v_card.stock is not null and v_card.stock < 1 then raise exception 'Stock épuisé'; end if;
  select * into v_catalog from public.gift_catalogs where id=v_card.catalog_id;
  v_wallet_type := case v_catalog.catalog_type when 'FREE' then 'FREE' else 'REWARD' end;
  select * into v_wallet from public.wallets
  where user_id=auth.uid() and wallet_type=v_wallet_type for update;
  if v_wallet.balance < v_card.cost then raise exception 'Solde insuffisant'; end if;
  update public.wallets set balance=balance-v_card.cost,updated_at=now() where id=v_wallet.id;
  if v_card.stock is not null then
    update public.gift_cards set stock=stock-1 where id=v_card.id;
  end if;
  insert into public.gift_orders(user_id,gift_card_id,status)
  values(auth.uid(),v_card.id,'PENDING') returning id into v_order;
  insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference)
  values(auth.uid(),v_wallet_type,'GIFT_CARD_PURCHASE',-v_card.cost,v_wallet.balance-v_card.cost,'gift-'||v_order::text);
  return v_order;
end $$;

create or replace function public.join_poker_table(p_table uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_table public.poker_tables%rowtype;
begin
  select * into v_table from public.poker_tables where id=p_table and active;
  if v_table.id is null then raise exception 'Table indisponible'; end if;
  if v_table.mode='REAL' then
    raise exception 'Poker réel non autorisé sans configuration locale validée';
  end if;
  return v_table.id;
end $$;

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.transactions enable row level security;
alter table public.missions enable row level security;
alter table public.mission_completions enable row level security;
alter table public.advertisements enable row level security;
alter table public.ad_views enable row level security;
alter table public.wheel_rewards enable row level security;
alter table public.wheel_configurations enable row level security;
alter table public.wheel_spins enable row level security;
alter table public.referrals enable row level security;
alter table public.referral_commissions enable row level security;
alter table public.owner_bonuses enable row level security;
alter table public.partner_revenues enable row level security;
alter table public.withdrawals enable row level security;
alter table public.gift_catalogs enable row level security;
alter table public.gift_cards enable row level security;
alter table public.gift_orders enable row level security;
alter table public.poker_tables enable row level security;
alter table public.poker_games enable row level security;
alter table public.poker_players enable row level security;
alter table public.poker_transactions enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_logs enable row level security;
alter table public.compliance_settings enable row level security;

create policy "own profile" on public.profiles for all using (id=auth.uid()) with check (id=auth.uid());
create policy "privileged profiles" on public.profiles for select using (public.is_privileged());
create policy "own wallets" on public.wallets for select using (user_id=auth.uid());
create policy "privileged wallets" on public.wallets for select using (public.is_privileged());
create policy "own transactions" on public.transactions for select using (user_id=auth.uid());
create policy "privileged transactions" on public.transactions for select using (public.is_privileged());
create policy "read missions" on public.missions for select using (active);
create policy "own completions" on public.mission_completions for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "privileged completions" on public.mission_completions for all using (public.is_privileged());
create policy "read advertisements" on public.advertisements for select using (active);
create policy "own ad views" on public.ad_views for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "read wheel rewards" on public.wheel_rewards for select using (active);
create policy "read wheel config" on public.wheel_configurations for select using (true);
create policy "own spins" on public.wheel_spins for select using (user_id=auth.uid());
create policy "own referrals" on public.referrals for select using (referrer_id=auth.uid() or referred_id=auth.uid());
create policy "own commissions" on public.referral_commissions for select using (referrer_id=auth.uid());
create policy "privileged referrals" on public.referrals for all using (public.is_privileged());
create policy "privileged commissions" on public.referral_commissions for all using (public.is_privileged());
create policy "own owner bonuses" on public.owner_bonuses for select using (owner_id=auth.uid());
create policy "privileged owner bonuses" on public.owner_bonuses for all using (public.is_privileged());
create policy "privileged partner revenue" on public.partner_revenues for all using (public.is_privileged());
create policy "own withdrawals" on public.withdrawals for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "privileged withdrawals" on public.withdrawals for all using (public.is_privileged());
create policy "read free catalogs" on public.gift_catalogs for select using (active);
create policy "read gift cards" on public.gift_cards for select using (active);
create policy "own gift orders" on public.gift_orders for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "read free poker tables" on public.poker_tables for select using (mode='FREE' and active);
create policy "no real poker public access" on public.poker_tables for select using (mode='REAL' and real_money_authorized=true and public.is_privileged());
create policy "read poker games" on public.poker_games for select using (mode='FREE');
create policy "own poker players" on public.poker_players for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "own poker transactions" on public.poker_transactions for select using (user_id=auth.uid());
create policy "own notifications" on public.notifications for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "privileged admin logs" on public.admin_logs for all using (public.is_privileged());

create policy "privileged manage missions" on public.missions for all using (public.is_privileged()) with check (public.is_privileged());
create policy "privileged manage advertisements" on public.advertisements for all using (public.is_privileged()) with check (public.is_privileged());
create policy "privileged manage wheel rewards" on public.wheel_rewards for all using (public.is_privileged()) with check (public.is_privileged());
create policy "privileged manage wheel config" on public.wheel_configurations for all using (public.is_privileged()) with check (public.is_privileged());
create policy "privileged manage gift catalogs" on public.gift_catalogs for all using (public.is_privileged()) with check (public.is_privileged());
create policy "privileged manage gift cards" on public.gift_cards for all using (public.is_privileged()) with check (public.is_privileged());
create policy "privileged manage gift orders" on public.gift_orders for all using (public.is_privileged()) with check (public.is_privileged());
create policy "manage free poker tables" on public.poker_tables for all using (public.is_privileged()) with check (public.is_privileged());
create policy "privileged manage poker games" on public.poker_games for all using (public.is_privileged()) with check (public.is_privileged());
create policy "read compliance settings" on public.compliance_settings for select using (true);
create policy "privileged manage compliance settings" on public.compliance_settings for all using (public.is_privileged()) with check (public.is_privileged());

insert into supabase_migrations.schema_migrations (version, name)
values ('001', 'cash_zone')
on conflict (version) do nothing;

-- ===== 002_global_compliance_allowlist.sql =====
alter table public.profiles
  add column if not exists country_code text,
  add column if not exists age_verified boolean not null default false,
  add column if not exists kyc_verified boolean not null default false;

alter table public.compliance_settings
  drop constraint if exists compliance_settings_jurisdiction_check;

alter table public.compliance_settings
  alter column jurisdiction_code set not null,
  alter column real_money_poker_enabled set default false,
  alter column legal_review_required set default true,
  alter column age_verification_required set default true,
  alter column kyc_required set default true;

insert into public.compliance_settings(
  jurisdiction_code,
  jurisdiction_name,
  real_money_poker_enabled,
  withdrawal_currency,
  legal_review_required,
  age_verification_required,
  kyc_required
) values ('FR','France',false,'EUR',true,true,true)
on conflict (jurisdiction_code) do update
set jurisdiction_name=excluded.jurisdiction_name,
    real_money_poker_enabled=false,
    legal_review_required=true,
    age_verification_required=true,
    kyc_required=true,
    updated_at=now();

create or replace function public.join_poker_table(p_table uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_table public.poker_tables%rowtype;
  v_profile public.profiles%rowtype;
  v_compliance public.compliance_settings%rowtype;
begin
  select * into v_table
  from public.poker_tables
  where id=p_table and active;

  if v_table.id is null then
    raise exception 'Table indisponible';
  end if;

  if v_table.mode='FREE' then
    return v_table.id;
  end if;

  select * into v_profile
  from public.profiles
  where id=auth.uid();

  if v_profile.country_code is null then
    raise exception 'Juridiction utilisateur non définie';
  end if;

  select * into v_compliance
  from public.compliance_settings
  where jurisdiction_code=v_profile.country_code;

  if v_compliance.jurisdiction_code is null then
    raise exception 'Poker réel non autorisé dans cette juridiction';
  end if;

  if coalesce(v_compliance.real_money_poker_enabled,false)=false
     or v_compliance.legal_review_required=true
     or v_table.real_money_authorized=false then
    raise exception 'Poker réel non autorisé dans cette juridiction';
  end if;

  if coalesce(v_compliance.age_verification_required,false)
     and coalesce(v_profile.age_verified,false)=false then
    raise exception 'Vérification d’âge requise';
  end if;

  if coalesce(v_compliance.kyc_required,false)
     and coalesce(v_profile.kyc_verified,false)=false then
    raise exception 'Vérification d’identité requise';
  end if;

  return v_table.id;
end $$;

create or replace function public.set_user_jurisdiction(p_user uuid,p_country_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_privileged() then
    raise exception 'Modification de juridiction réservée à l’administration';
  end if;
  if p_country_code is null or length(trim(p_country_code))<>2 then
    raise exception 'Code pays ISO 3166-1 alpha-2 invalide';
  end if;

  update public.profiles
  set country_code=upper(trim(p_country_code)),
      updated_at=now()
  where id=p_user;
end $$;

insert into supabase_migrations.schema_migrations (version, name)
values ('002', 'global_compliance_allowlist')
on conflict (version) do nothing;

-- ===== 003_poker_whitelabel.sql =====
create table if not exists public.poker_provider_settings (
  id text primary key,
  provider_name text not null default 'not_configured',
  environment text not null default 'sandbox'
    check (environment in ('sandbox','production')),
  api_base_url text,
  real_money_enabled boolean not null default false,
  free_play_enabled boolean not null default true,
  kyc_enabled boolean not null default false,
  wallet_enabled boolean not null default false,
  configuration jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

insert into public.poker_provider_settings(
  id,
  provider_name,
  environment,
  real_money_enabled,
  free_play_enabled
) values ('default','not_configured','sandbox',false,true)
on conflict (id) do update
set real_money_enabled=false,
    free_play_enabled=true,
    updated_at=now();

alter table public.poker_provider_settings enable row level security;

create policy "privileged read poker provider" on public.poker_provider_settings
for select using (public.is_privileged());

create policy "privileged manage poker provider" on public.poker_provider_settings
for all using (public.is_privileged()) with check (public.is_privileged());

create or replace function public.open_free_poker_session(p_table uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_table public.poker_tables%rowtype;
  v_provider public.poker_provider_settings%rowtype;
begin
  select * into v_table
  from public.poker_tables
  where id=p_table and active;

  if v_table.id is null then
    raise exception 'Table indisponible';
  end if;
  if v_table.mode<> 'FREE' then
    raise exception 'Cette fonction ouvre uniquement une table gratuite';
  end if;

  select * into v_provider
  from public.poker_provider_settings
  where id='default';

  if v_provider.provider_name='not_configured'
     or coalesce(v_provider.free_play_enabled,false)=false then
    raise exception 'Prestataire whitelabel gratuit non configuré';
  end if;

  return v_table.id;
end $$;

insert into supabase_migrations.schema_migrations (version, name)
values ('003', 'poker_whitelabel')
on conflict (version) do nothing;

-- ===== 004_owner_only_area.sql =====
create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles
    where id=auth.uid() and role='OWNER'
  );
$$;

drop policy if exists "privileged owner bonuses" on public.owner_bonuses;
create policy "owner only bonuses" on public.owner_bonuses
for all using (public.is_owner() and owner_id=auth.uid())
with check (public.is_owner() and owner_id=auth.uid());

drop policy if exists "own owner bonuses" on public.owner_bonuses;
create policy "owner own bonuses" on public.owner_bonuses
for select using (public.is_owner() and owner_id=auth.uid());

drop policy if exists "privileged partner revenue" on public.partner_revenues;
create policy "owner partner revenue" on public.partner_revenues
for all using (public.is_owner())
with check (public.is_owner());

drop policy if exists "privileged admin logs" on public.admin_logs;
create policy "owner admin logs" on public.admin_logs
for all using (public.is_owner())
with check (public.is_owner());

drop policy if exists "privileged read poker provider" on public.poker_provider_settings;
create policy "owner read poker provider" on public.poker_provider_settings
for select using (public.is_owner());

drop policy if exists "privileged manage poker provider" on public.poker_provider_settings;
create policy "owner manage poker provider" on public.poker_provider_settings
for all using (public.is_owner())
with check (public.is_owner());

insert into supabase_migrations.schema_migrations (version, name)
values ('004', 'owner_only_area')
on conflict (version) do nothing;

-- ===== 005_owner_agent_tasks.sql =====
create table if not exists public.owner_agent_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  prompt text not null,
  category text not null
    check (category in ('CONTENU','APPARENCE','ERREUR','FONCTIONNALITE','GENERAL')),
  status text not null default 'REQUESTED'
    check (status in ('REQUESTED','PROCESSING','COMPLETED','CANCELLED','FAILED')),
  result text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.owner_agent_tasks enable row level security;

create policy "owner manage agent tasks" on public.owner_agent_tasks
for all using (
  public.is_owner()
  and owner_id=auth.uid()
)
with check (
  public.is_owner()
  and owner_id=auth.uid()
);

insert into supabase_migrations.schema_migrations (version, name)
values ('005', 'owner_agent_tasks')
on conflict (version) do nothing;

-- ===== 006_single_owner_account.sql =====
create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles
    where id=auth.uid() and role='OWNER'
  );
$$;

insert into supabase_migrations.schema_migrations (version, name)
values ('006', 'single_owner_account')
on conflict (version) do nothing;

-- ===== 007_activate_referrals_and_missions.sql =====
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_referrer uuid;
begin
  select id into v_referrer
  from public.profiles
  where referral_code=trim(coalesce(new.raw_user_meta_data->>'referral_code',''))
    and id<>new.id;

  insert into public.profiles(id,display_name,referred_by)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name','Utilisateur'),
    v_referrer
  )
  on conflict (id) do nothing;

  insert into public.wallets(user_id,wallet_type,balance)
  select new.id, t, 0
  from (values ('FREE'),('POKER'),('REWARD')) v(t)
  on conflict do nothing;

  if v_referrer is not null then
    insert into public.referrals(referrer_id,referred_id)
    values(v_referrer,new.id)
    on conflict (referred_id) do nothing;
  end if;

  return new;
end $$;

create or replace function public.submit_mission(p_mission uuid,p_evidence jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if not exists (
    select 1 from public.missions
    where id=p_mission and active=true
  ) then
    raise exception 'Mission indisponible';
  end if;

  insert into public.mission_completions(user_id,mission_id,status,evidence)
  values(auth.uid(),p_mission,'PENDING',p_evidence)
  on conflict(user_id,mission_id) do update
    set evidence=excluded.evidence,status='PENDING'
    where public.mission_completions.status<>'APPROVED'
  returning id into v_id;

  if v_id is null then
    raise exception 'Cette mission est déjà validée';
  end if;

  return v_id;
end $$;

insert into supabase_migrations.schema_migrations (version, name)
values ('007', 'activate_referrals_and_missions')
on conflict (version) do nothing;

-- ===== 008_simulated_poker_deposits.sql =====
create or replace function public.simulate_poker_deposit(p_amount numeric)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.wallets%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise';
  end if;

  if p_amount is null or p_amount not in (100, 500, 1000) then
    raise exception 'Montant de démonstration invalide';
  end if;

  select * into v_wallet
  from public.wallets
  where user_id=auth.uid() and wallet_type='POKER'
  for update;

  if v_wallet.id is null then
    raise exception 'Portefeuille de démonstration indisponible';
  end if;

  update public.wallets
  set balance=balance+p_amount, updated_at=now()
  where id=v_wallet.id;

  insert into public.transactions(
    user_id, wallet_type, kind, amount, balance_after, reference, metadata
  ) values (
    auth.uid(),
    'POKER',
    'SIMULATED_DEPOSIT',
    p_amount,
    v_wallet.balance+p_amount,
    'simulated-poker-deposit-'||gen_random_uuid(),
    jsonb_build_object('simulation', true, 'payment_processed', false)
  );
end
$$;

revoke all on function public.simulate_poker_deposit(numeric) from public, anon;
grant execute on function public.simulate_poker_deposit(numeric) to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
values ('008', 'simulated_poker_deposits')
on conflict (version) do nothing;

-- ===== 009_demo_slots.sql =====
create or replace function public.play_demo_slots()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.wallets%rowtype;
  v_symbols text[];
  v_bet constant numeric := 10;
  v_payout numeric := 0;
  v_net_change numeric;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise';
  end if;

  select * into v_wallet
  from public.wallets
  where user_id=auth.uid() and wallet_type='POKER'
  for update;

  if v_wallet.id is null or v_wallet.balance < v_bet then
    raise exception 'Il faut au moins 10 jetons de démonstration pour jouer';
  end if;

  v_symbols := array[
    (array['7','BAR','CLOVER','BELL','LEMON','STAR'])[floor(random()*6)::integer+1],
    (array['7','BAR','CLOVER','BELL','LEMON','STAR'])[floor(random()*6)::integer+1],
    (array['7','BAR','CLOVER','BELL','LEMON','STAR'])[floor(random()*6)::integer+1]
  ];

  if v_symbols[1]=v_symbols[2] and v_symbols[2]=v_symbols[3] then
    v_payout := 50;
  end if;

  v_net_change := v_payout-v_bet;

  update public.wallets
  set balance=balance+v_net_change, updated_at=now()
  where id=v_wallet.id;

  insert into public.transactions(
    user_id, wallet_type, kind, amount, balance_after, reference, metadata
  ) values (
    auth.uid(),
    'POKER',
    'SIMULATED_SLOTS_ROUND',
    v_net_change,
    v_wallet.balance+v_net_change,
    'simulated-slots-'||gen_random_uuid(),
    jsonb_build_object(
      'simulation', true,
      'payment_processed', false,
      'bet', v_bet,
      'payout', v_payout,
      'symbols', to_jsonb(v_symbols)
    )
  );

  return jsonb_build_object(
    'symbols', to_jsonb(v_symbols),
    'bet', v_bet,
    'payout', v_payout,
    'net_change', v_net_change
  );
end
$$;

revoke all on function public.play_demo_slots() from public, anon;
grant execute on function public.play_demo_slots() to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
values ('009', 'demo_slots')
on conflict (version) do nothing;

-- ===== 010_telegram_accounts.sql =====
create table if not exists public.telegram_accounts (
  telegram_id text primary key check (telegram_id ~ '^[0-9]{1,20}$'),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.telegram_accounts enable row level security;
revoke all on public.telegram_accounts from anon, authenticated;
grant all on public.telegram_accounts to service_role;

insert into supabase_migrations.schema_migrations (version, name)
values ('010', 'telegram_accounts')
on conflict (version) do nothing;

-- ===== 011_owner_console.sql =====
create or replace function public.is_privileged()
returns boolean language sql stable security definer set search_path = pg_catalog, public, auth as $$
  select public.is_owner();
$$;

drop policy if exists "own profile" on public.profiles;
drop policy if exists "privileged profiles" on public.profiles;
create policy "read own or owner profiles" on public.profiles
for select using (id=auth.uid() or public.is_owner());
create policy "update own profile name" on public.profiles
for update using (id=auth.uid()) with check (id=auth.uid());

revoke insert, delete on public.profiles from authenticated;
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

drop policy if exists "own withdrawals" on public.withdrawals;
drop policy if exists "privileged withdrawals" on public.withdrawals;
create policy "read own withdrawals" on public.withdrawals
for select using (user_id=auth.uid());
create policy "owner read withdrawals" on public.withdrawals
for select using (public.is_owner());
revoke insert, update, delete on public.withdrawals from authenticated;

drop policy if exists "privileged admin logs" on public.admin_logs;
create policy "owner read admin logs" on public.admin_logs
for select using (public.is_owner());
revoke insert, update, delete on public.admin_logs from authenticated;

revoke insert, update, delete on public.missions from authenticated;
revoke insert, update, delete on public.wheel_rewards from authenticated;
revoke insert, update, delete on public.wheel_configurations from authenticated;
revoke insert, update, delete on public.gift_catalogs from authenticated;
revoke insert, update, delete on public.gift_cards from authenticated;

create or replace function public.owner_list_users(p_search text default '')
returns table (
  user_id uuid,
  email text,
  display_name text,
  role text,
  created_at timestamptz,
  suspended boolean
)
language plpgsql stable security definer set search_path = pg_catalog, public, auth as $$
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if length(trim(coalesce(p_search,''))) > 120 then raise exception 'Recherche trop longue'; end if;

  return query
  select u.id, u.email::text, p.display_name, p.role, p.created_at,
         coalesce(u.banned_until > now(), false)
  from auth.users as u
  join public.profiles as p on p.id=u.id
  where length(trim(coalesce(p_search,'')))=0
     or position(lower(trim(p_search)) in lower(coalesce(u.email,''))) > 0
     or position(lower(trim(p_search)) in lower(coalesce(p.display_name,''))) > 0
  order by p.created_at desc
  limit 200;
end
$$;

create or replace function public.owner_set_user_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_old_role text;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_user=auth.uid() then raise exception 'Le rôle de votre propre compte ne peut pas être modifié ici'; end if;
  if p_role is null or p_role not in ('USER','SUPPORT','MODERATOR') then raise exception 'Rôle non autorisé'; end if;

  select role into v_old_role from public.profiles where id=p_user for update;
  if not found then raise exception 'Utilisateur introuvable'; end if;
  if v_old_role in ('OWNER','ADMIN','SYSTEM') then raise exception 'Ce rôle protégé ne peut pas être modifié ici'; end if;

  update public.profiles set role=p_role, updated_at=now() where id=p_user;
  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(auth.uid(),'SET_USER_ROLE','profiles',p_user::text,
         jsonb_build_object('from',v_old_role,'to',p_role));
end
$$;

create or replace function public.owner_set_user_suspended(p_user uuid, p_suspended boolean, p_reason text)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_role text;
  v_old_banned_until timestamptz;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_user=auth.uid() then raise exception 'Vous ne pouvez pas suspendre votre propre compte'; end if;
  if p_suspended is null then raise exception 'État de suspension invalide'; end if;
  if length(trim(coalesce(p_reason,''))) < 5 or length(trim(p_reason)) > 500 then
    raise exception 'Le motif doit contenir entre 5 et 500 caractères';
  end if;

  select role into v_role from public.profiles where id=p_user for update;
  if not found then raise exception 'Utilisateur introuvable'; end if;
  if v_role in ('OWNER','ADMIN','SYSTEM') then raise exception 'Ce compte protégé ne peut pas être suspendu ici'; end if;

  select banned_until into v_old_banned_until from auth.users where id=p_user for update;
  if not found then raise exception 'Utilisateur introuvable'; end if;

  update auth.users
  set banned_until=case when p_suspended then now() + interval '100 years' else null end
  where id=p_user;

  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(auth.uid(),case when p_suspended then 'SUSPEND_USER' else 'REACTIVATE_USER' end,
         'auth.users',p_user::text,
         jsonb_build_object('reason',trim(p_reason),'was_suspended',coalesce(v_old_banned_until > now(),false)));
end
$$;

create or replace function public.owner_save_mission(
  p_mission uuid,
  p_title text,
  p_description text,
  p_reward numeric,
  p_active boolean
)
returns uuid language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_id uuid;
  v_old public.missions%rowtype;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if length(trim(coalesce(p_title,''))) not between 1 and 120 then raise exception 'Titre invalide'; end if;
  if length(coalesce(p_description,'')) > 2000 then raise exception 'Description trop longue'; end if;
  if p_reward is null or p_reward < 0 or p_reward > 1000000000 then raise exception 'Récompense invalide'; end if;
  if p_active is null then raise exception 'État de publication invalide'; end if;

  if p_mission is null then
    insert into public.missions(title,description,reward_free,mission_type,active)
    values(trim(p_title),trim(coalesce(p_description,'')),p_reward,'GENERAL',coalesce(p_active,true))
    returning id into v_id;
    insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
    values(auth.uid(),'CREATE_MISSION','missions',v_id::text,
           jsonb_build_object('title',trim(p_title),'reward_free',p_reward,'active',coalesce(p_active,true)));
  else
    select * into v_old from public.missions where id=p_mission for update;
    if not found then raise exception 'Mission introuvable'; end if;
    update public.missions
    set title=trim(p_title),description=trim(coalesce(p_description,'')),
        reward_free=p_reward,active=coalesce(p_active,false),updated_at=now()
    where id=p_mission returning id into v_id;
    insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
    values(auth.uid(),'UPDATE_MISSION','missions',v_id::text,
           jsonb_build_object('before',to_jsonb(v_old),
             'after',jsonb_build_object('title',trim(p_title),'description',trim(coalesce(p_description,'')),
                                        'reward_free',p_reward,'active',coalesce(p_active,false))));
  end if;
  return v_id;
end
$$;

create or replace function public.owner_delete_mission(p_mission uuid)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_mission public.missions%rowtype;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  select * into v_mission from public.missions where id=p_mission for update;
  if not found then raise exception 'Mission introuvable'; end if;
  if exists(select 1 from public.mission_completions where mission_id=p_mission) then
    raise exception 'Cette mission a un historique; désactivez-la plutôt que de la supprimer';
  end if;
  delete from public.missions where id=p_mission;
  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(auth.uid(),'DELETE_MISSION','missions',p_mission::text,to_jsonb(v_mission));
end
$$;

create or replace function public.owner_save_gift_card(
  p_card uuid,
  p_catalog_type text,
  p_catalog_name text,
  p_name text,
  p_value numeric,
  p_cost numeric,
  p_stock integer,
  p_active boolean
)
returns uuid language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_card_id uuid;
  v_catalog_id uuid;
  v_old public.gift_cards%rowtype;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_catalog_type not in ('FREE','REWARD') then raise exception 'Type de catalogue invalide'; end if;
  if length(trim(coalesce(p_catalog_name,''))) not between 1 and 120 then raise exception 'Nom de catalogue invalide'; end if;
  if length(trim(coalesce(p_name,''))) not between 1 and 120 then raise exception 'Nom de carte invalide'; end if;
  if p_value is null or p_cost is null or p_value::text='NaN' or p_cost::text='NaN'
     or p_value <= 0 or p_cost <= 0 or p_value > 1000000000 or p_cost > 1000000000 then
    raise exception 'Valeur ou coût invalide';
  end if;
  if p_stock is not null and p_stock < 0 then raise exception 'Stock invalide'; end if;
  if p_active is null then raise exception 'État de publication invalide'; end if;

  select id into v_catalog_id
  from public.gift_catalogs
  where catalog_type=p_catalog_type
  order by active desc, name
  limit 1
  for update;
  if v_catalog_id is null then
    insert into public.gift_catalogs(catalog_type,name,active)
    values(p_catalog_type,trim(p_catalog_name),true)
    returning id into v_catalog_id;
  else
    update public.gift_catalogs set name=trim(p_catalog_name) where id=v_catalog_id;
  end if;

  if p_card is null then
    insert into public.gift_cards(catalog_id,name,value,cost,stock,active)
    values(v_catalog_id,trim(p_name),p_value,p_cost,p_stock,coalesce(p_active,true))
    returning id into v_card_id;
    insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
    values(auth.uid(),'CREATE_GIFT_CARD','gift_cards',v_card_id::text,
           jsonb_build_object('catalog_id',v_catalog_id,'name',trim(p_name),'value',p_value,
                              'cost',p_cost,'stock',p_stock,'active',coalesce(p_active,true)));
  else
    select * into v_old from public.gift_cards where id=p_card for update;
    if not found then raise exception 'Carte cadeau introuvable'; end if;
    update public.gift_cards
    set catalog_id=v_catalog_id,name=trim(p_name),value=p_value,cost=p_cost,
        stock=p_stock,active=coalesce(p_active,false)
    where id=p_card returning id into v_card_id;
    insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
    values(auth.uid(),'UPDATE_GIFT_CARD','gift_cards',v_card_id::text,
           jsonb_build_object('before',to_jsonb(v_old),
             'after',jsonb_build_object('catalog_id',v_catalog_id,'name',trim(p_name),
                                        'value',p_value,'cost',p_cost,'stock',p_stock,
                                        'active',coalesce(p_active,false))));
  end if;
  return v_card_id;
end
$$;

create or replace function public.owner_delete_gift_card(p_card uuid)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_card public.gift_cards%rowtype;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  select * into v_card from public.gift_cards where id=p_card for update;
  if not found then raise exception 'Carte cadeau introuvable'; end if;
  if exists(select 1 from public.gift_orders where gift_card_id=p_card) then
    raise exception 'Cette carte a un historique de commandes; désactivez-la plutôt que de la supprimer';
  end if;
  delete from public.gift_cards where id=p_card;
  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(auth.uid(),'DELETE_GIFT_CARD','gift_cards',p_card::text,to_jsonb(v_card));
end
$$;

create or replace function public.owner_set_catalog_active(p_catalog uuid, p_active boolean)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_catalog public.gift_catalogs%rowtype;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_active is null then raise exception 'État de publication invalide'; end if;
  select * into v_catalog from public.gift_catalogs where id=p_catalog for update;
  if not found then raise exception 'Catalogue introuvable'; end if;
  update public.gift_catalogs set active=p_active where id=p_catalog;
  if not p_active then
    update public.gift_cards set active=false where catalog_id=p_catalog;
  end if;
  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(auth.uid(),'SET_GIFT_CATALOG_ACTIVE','gift_catalogs',p_catalog::text,
         jsonb_build_object('from',v_catalog.active,'to',p_active));
end
$$;

create or replace function public.owner_list_withdrawals(p_status text default null)
returns table (
  withdrawal_id uuid,
  user_id uuid,
  email text,
  display_name text,
  amount_eur numeric,
  status text,
  created_at timestamptz
)
language plpgsql stable security definer set search_path = pg_catalog, public, auth as $$
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_status is not null and p_status not in ('PENDING','APPROVED','PAID','REJECTED','CANCELLED') then
    raise exception 'Statut de retrait invalide';
  end if;
  return query
  select w.id,w.user_id,u.email::text,p.display_name,w.amount_eur,w.status,w.created_at
  from public.withdrawals as w
  join auth.users as u on u.id=w.user_id
  left join public.profiles as p on p.id=w.user_id
  where p_status is null or w.status=p_status
  order by w.created_at desc
  limit 200;
end
$$;

create or replace function public.owner_review_withdrawal(p_withdrawal uuid, p_decision text, p_reason text)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_withdrawal public.withdrawals%rowtype;
  v_wallet public.wallets%rowtype;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_decision is null or p_decision not in ('APPROVED','REJECTED') then raise exception 'Décision invalide'; end if;
  if length(trim(coalesce(p_reason,''))) < 5 or length(trim(p_reason)) > 500 then
    raise exception 'Le motif doit contenir entre 5 et 500 caractères';
  end if;

  select * into v_withdrawal from public.withdrawals where id=p_withdrawal for update;
  if not found then raise exception 'Demande de retrait introuvable'; end if;
  if v_withdrawal.status <> 'PENDING' then raise exception 'Cette demande a déjà été traitée'; end if;

  if p_decision='REJECTED' then
    select * into v_wallet from public.wallets
    where user_id=v_withdrawal.user_id and wallet_type='REWARD'
    for update;
    if not found then raise exception 'Portefeuille de remboursement introuvable'; end if;
    update public.wallets
    set balance=balance+v_withdrawal.amount_eur,updated_at=now()
    where id=v_wallet.id;
    insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference,metadata)
    values(v_withdrawal.user_id,'REWARD','WITHDRAWAL_REFUND',v_withdrawal.amount_eur,
           v_wallet.balance+v_withdrawal.amount_eur,
           'withdraw-refund-'||v_withdrawal.id::text,
           jsonb_build_object('withdrawal_id',v_withdrawal.id,'reason',trim(p_reason)));
  end if;

  update public.withdrawals
  set status=p_decision,updated_at=now()
  where id=p_withdrawal;
  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(auth.uid(),'REVIEW_WITHDRAWAL','withdrawals',p_withdrawal::text,
         jsonb_build_object('from',v_withdrawal.status,'to',p_decision,
                            'user_id',v_withdrawal.user_id,'amount',v_withdrawal.amount_eur,
                            'reason',trim(p_reason)));
end
$$;

create or replace function public.owner_adjust_wallet(
  p_user uuid,
  p_wallet_type text,
  p_amount numeric,
  p_reason text
)
returns uuid language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_wallet public.wallets%rowtype;
  v_transaction uuid;
  v_reference text;
  v_balance numeric(20,6);
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_user=auth.uid() then raise exception 'Une correction du portefeuille propriétaire est interdite'; end if;
  if p_wallet_type not in ('FREE','POKER','REWARD') then raise exception 'Type de portefeuille interdit'; end if;
  if p_amount is null or p_amount=0 or abs(p_amount)>1000000000 then raise exception 'Montant de correction invalide'; end if;
  if p_amount::text='NaN' or p_amount<>round(p_amount,6) then raise exception 'Le montant doit avoir au plus six décimales'; end if;
  if length(trim(coalesce(p_reason,''))) < 5 or length(trim(p_reason)) > 500 then
    raise exception 'Le motif doit contenir entre 5 et 500 caractères';
  end if;
  if exists(select 1 from public.profiles where id=p_user and role in ('OWNER','ADMIN','SYSTEM')) then
    raise exception 'Ce compte protégé ne peut pas être ajusté depuis cette console';
  end if;

  select * into v_wallet from public.wallets
  where user_id=p_user and wallet_type=p_wallet_type
  for update;
  if not found then raise exception 'Portefeuille introuvable'; end if;
  v_balance := v_wallet.balance + p_amount;
  if v_balance < 0 then raise exception 'La correction ne peut pas rendre le solde négatif'; end if;

  update public.wallets set balance=v_balance,updated_at=now() where id=v_wallet.id;
  v_reference := 'owner-adjust-'||gen_random_uuid()::text;
  insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference,metadata)
  values(p_user,p_wallet_type,'OWNER_ADJUSTMENT',p_amount,v_balance,v_reference,
         jsonb_build_object('actor_id',auth.uid(),'reason',trim(p_reason)))
  returning id into v_transaction;
  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(auth.uid(),'ADJUST_WALLET','wallets',v_wallet.id::text,
         jsonb_build_object('user_id',p_user,'wallet_type',p_wallet_type,'amount',p_amount,
                            'balance_after',v_balance,'reason',trim(p_reason)));
  return v_transaction;
end
$$;

create or replace function public.configure_wheel(
  p_wheel text,
  p_daily_limit integer,
  p_timezone text,
  p_rewards jsonb
)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_probability_sum numeric;
  v_amount numeric;
  v_probability numeric;
  v_name text;
  v_active boolean;
  v_reward jsonb;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_wheel is null or p_wheel not in ('FREE','POKER') then raise exception 'Roue invalide'; end if;
  if p_daily_limit is null or p_daily_limit < 1 then raise exception 'Fréquence invalide'; end if;
  if jsonb_typeof(p_rewards) <> 'array' or jsonb_array_length(p_rewards)=0 then
    raise exception 'Au moins une récompense est requise';
  end if;
  if length(trim(coalesce(p_timezone,''))) not between 1 and 80 then
    raise exception 'Fuseau horaire invalide';
  end if;
  if not exists(select 1 from pg_catalog.pg_timezone_names where name=trim(p_timezone)) then
    raise exception 'Fuseau horaire inconnu';
  end if;
  v_probability_sum := 0;
  for v_reward in select * from jsonb_array_elements(p_rewards)
  loop
    if jsonb_typeof(v_reward) <> 'object' then raise exception 'Récompense invalide'; end if;
    v_name := trim(coalesce(v_reward->>'name',''));
    v_amount := (v_reward->>'amount')::numeric;
    v_probability := (v_reward->>'probability')::numeric;
    v_active := coalesce((v_reward->>'active')::boolean,true);
    if length(v_name) not between 1 and 80 or v_amount is null or v_probability is null
       or v_amount::text='NaN' or v_probability::text='NaN'
       or v_amount < 0 or v_amount > 1000000000 or v_probability < 0 or v_probability > 100 then
      raise exception 'Nom, montant ou probabilité de récompense invalide';
    end if;
    if v_active then v_probability_sum := v_probability_sum + v_probability; end if;
  end loop;
  if v_probability_sum <> 100 then raise exception 'Les probabilités doivent totaliser 100'; end if;

  update public.wheel_configurations
  set daily_limit=p_daily_limit,timezone=p_timezone,updated_by=auth.uid(),updated_at=now()
  where wheel_type=p_wheel;
  if not found then
    insert into public.wheel_configurations(id,wheel_type,daily_limit,timezone,updated_by)
    values(p_wheel||'-wheel',p_wheel,p_daily_limit,p_timezone,auth.uid());
  end if;

  update public.wheel_rewards
  set active=false
  where wheel_type=p_wheel and active=true;
  for v_reward in select * from jsonb_array_elements(p_rewards)
  loop
    insert into public.wheel_rewards(wheel_type,name,amount,probability,active)
    values(p_wheel,trim(v_reward->>'name'),(v_reward->>'amount')::numeric,
           (v_reward->>'probability')::numeric,coalesce((v_reward->>'active')::boolean,true));
  end loop;

  insert into public.admin_logs(actor_id,action,target_type,changes)
  values(auth.uid(),'CONFIGURE_WHEEL','wheel_configurations',
         jsonb_build_object('wheel',p_wheel,'daily_limit',p_daily_limit,'timezone',p_timezone,'rewards',p_rewards));
end
$$;

revoke all on function public.owner_list_users(text) from public, anon;
revoke all on function public.owner_set_user_role(uuid,text) from public, anon;
revoke all on function public.owner_set_user_suspended(uuid,boolean,text) from public, anon;
revoke all on function public.owner_save_mission(uuid,text,text,numeric,boolean) from public, anon;
revoke all on function public.owner_delete_mission(uuid) from public, anon;
revoke all on function public.owner_save_gift_card(uuid,text,text,text,numeric,numeric,integer,boolean) from public, anon;
revoke all on function public.owner_delete_gift_card(uuid) from public, anon;
revoke all on function public.owner_set_catalog_active(uuid,boolean) from public, anon;
revoke all on function public.owner_list_withdrawals(text) from public, anon;
revoke all on function public.owner_review_withdrawal(uuid,text,text) from public, anon;
revoke all on function public.owner_adjust_wallet(uuid,text,numeric,text) from public, anon;
revoke all on function public.configure_wheel(text,integer,text,jsonb) from public, anon;
grant execute on function public.owner_list_users(text) to authenticated;
grant execute on function public.owner_set_user_role(uuid,text) to authenticated;
grant execute on function public.owner_set_user_suspended(uuid,boolean,text) to authenticated;
grant execute on function public.owner_save_mission(uuid,text,text,numeric,boolean) to authenticated;
grant execute on function public.owner_delete_mission(uuid) to authenticated;
grant execute on function public.owner_save_gift_card(uuid,text,text,text,numeric,numeric,integer,boolean) to authenticated;
grant execute on function public.owner_delete_gift_card(uuid) to authenticated;
grant execute on function public.owner_set_catalog_active(uuid,boolean) to authenticated;
grant execute on function public.owner_list_withdrawals(text) to authenticated;
grant execute on function public.owner_review_withdrawal(uuid,text,text) to authenticated;
grant execute on function public.owner_adjust_wallet(uuid,text,numeric,text) to authenticated;
grant execute on function public.configure_wheel(text,integer,text,jsonb) to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
values ('011', 'owner_console')
on conflict (version) do nothing;

-- ===== 012_prediction_agent_quota.sql =====
create table if not exists public.prediction_agent_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  request_count smallint not null default 0 check (request_count between 0 and 10),
  primary key (user_id, usage_date)
);

alter table public.prediction_agent_usage enable row level security;
revoke all on table public.prediction_agent_usage from public, anon, authenticated;

create or replace function public.consume_prediction_agent_quota()
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentification requise';
  end if;

  insert into public.prediction_agent_usage(user_id, usage_date, request_count)
  values (v_user_id, (now() at time zone 'UTC')::date, 1)
  on conflict (user_id, usage_date)
  do update
    set request_count = public.prediction_agent_usage.request_count + 1
    where public.prediction_agent_usage.request_count < 10;

  return found;
end
$$;

revoke all on function public.consume_prediction_agent_quota() from public, anon;
grant execute on function public.consume_prediction_agent_quota() to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
values ('012', 'prediction_agent_quota')
on conflict (version) do nothing;

-- ===== 013_private_chat_quota.sql =====
create table if not exists public.private_chat_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  request_count smallint not null default 0 check (request_count between 0 and 30),
  primary key (user_id, usage_date)
);

alter table public.private_chat_usage enable row level security;
revoke all on table public.private_chat_usage from public, anon, authenticated;

create or replace function public.consume_private_chat_quota()
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or lower(coalesce(auth.jwt()->>'email', '')) <> 'krs93bangbang@gmail.com' then
    raise exception 'Accès réservé au compte autorisé';
  end if;

  insert into public.private_chat_usage(user_id, usage_date, request_count)
  values (v_user_id, (now() at time zone 'UTC')::date, 1)
  on conflict (user_id, usage_date)
  do update
    set request_count = public.private_chat_usage.request_count + 1
    where public.private_chat_usage.request_count < 30;

  return found;
end
$$;

revoke all on function public.consume_private_chat_quota() from public, anon;
grant execute on function public.consume_private_chat_quota() to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
values ('013', 'private_chat_quota')
on conflict (version) do nothing;

-- ===== 014_lock_down_client_mutations.sql =====
drop policy if exists "own ad views" on public.ad_views;
create policy "read own ad views" on public.ad_views
for select using (user_id=auth.uid());
revoke insert, update, delete on public.ad_views from anon, authenticated;

create index if not exists wheel_spins_user_type_created_at_idx
on public.wheel_spins(user_id,wheel_type,created_at);

drop policy if exists "own completions" on public.mission_completions;
create policy "read own completions" on public.mission_completions
for select using (user_id=auth.uid());
revoke insert, update, delete on public.mission_completions from anon, authenticated;

drop policy if exists "own gift orders" on public.gift_orders;
create policy "read own gift orders" on public.gift_orders
for select using (user_id=auth.uid());
revoke insert, update, delete on public.gift_orders from anon, authenticated;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.credit_free(uuid,numeric,text,text,jsonb) from public, anon, authenticated;
revoke all on function public.approve_mission(uuid) from public, anon, authenticated;
revoke all on function public.verify_ad_view(text,uuid) from public, anon, authenticated;
revoke all on function public.record_referral_commission(uuid,uuid,numeric,numeric,text) from public, anon, authenticated;
revoke all on function public.record_owner_bonus(numeric,text,text) from public, anon, authenticated;
revoke all on function public.join_poker_table(uuid) from public, anon, authenticated;
revoke all on function public.open_free_poker_session(uuid) from public, anon, authenticated;
revoke all on function public.set_user_jurisdiction(uuid,text) from public, anon, authenticated;
grant execute on function public.join_poker_table(uuid) to authenticated;
grant execute on function public.open_free_poker_session(uuid) to authenticated;
grant execute on function public.set_user_jurisdiction(uuid,text) to authenticated;

revoke all on function public.convert_free_to_poker(numeric) from public, anon;
grant execute on function public.convert_free_to_poker(numeric) to authenticated;
revoke all on function public.submit_mission(uuid,jsonb) from public, anon;
grant execute on function public.submit_mission(uuid,jsonb) to authenticated;
revoke all on function public.spin_wheel(text) from public, anon;
grant execute on function public.spin_wheel(text) to authenticated;
revoke all on function public.request_withdrawal(numeric) from public, anon;
grant execute on function public.request_withdrawal(numeric) to authenticated;
revoke all on function public.configure_wheel(text,integer,text,jsonb) from public, anon;
grant execute on function public.configure_wheel(text,integer,text,jsonb) to authenticated;
revoke all on function public.purchase_gift_card(uuid) from public, anon;
grant execute on function public.purchase_gift_card(uuid) to authenticated;

create or replace function public.spin_wheel(p_wheel text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_config public.wheel_configurations%rowtype;
  v_reward public.wheel_rewards%rowtype;
  v_wallet public.wallets%rowtype;
  v_candidate public.wheel_rewards%rowtype;
  v_local_day timestamp without time zone;
  v_day_start timestamptz;
  v_day_end timestamptz;
  v_today integer;
  v_roll numeric(8,6);
  v_cumulative numeric(8,6) := 0;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise';
  end if;
  if p_wheel is null or p_wheel not in ('FREE','POKER') then
    raise exception 'Roue invalide';
  end if;

  select * into v_config
  from public.wheel_configurations
  where wheel_type=p_wheel
  for share;
  if not found then
    raise exception 'Configuration de roue inexistante';
  end if;

  select * into v_wallet
  from public.wallets
  where user_id=auth.uid() and wallet_type=p_wheel
  for update;
  if not found then
    raise exception 'Portefeuille indisponible';
  end if;

  v_local_day := date_trunc('day', now() at time zone v_config.timezone);
  v_day_start := v_local_day at time zone v_config.timezone;
  v_day_end := (v_local_day + interval '1 day') at time zone v_config.timezone;

  select count(*) into v_today
  from public.wheel_spins
  where user_id=auth.uid()
    and wheel_type=p_wheel
    and created_at >= v_day_start
    and created_at < v_day_end;
  if v_today >= v_config.daily_limit then
    raise exception 'Limite quotidienne atteinte';
  end if;

  if (
    select coalesce(sum(probability),0)
    from public.wheel_rewards
    where wheel_type=p_wheel and active
  ) <> 100 then
    raise exception 'Les probabilités doivent totaliser 100';
  end if;

  v_roll := random()*100;
  for v_candidate in
    select * from public.wheel_rewards
    where wheel_type=p_wheel and active
    order by id
  loop
    v_cumulative := v_cumulative + v_candidate.probability;
    if v_roll < v_cumulative then
      v_reward := v_candidate;
      exit;
    end if;
  end loop;
  if v_reward.id is null then
    raise exception 'Aucune récompense configurée';
  end if;

  insert into public.wheel_spins(user_id,wheel_type,reward_id,amount)
  values(auth.uid(),p_wheel,v_reward.id,v_reward.amount);

  if v_reward.amount > 0 and p_wheel='FREE' then
    perform public.credit_free(
      auth.uid(),
      v_reward.amount,
      'WHEEL_FREE',
      'wheel-free-'||gen_random_uuid(),
      jsonb_build_object('reward_id',v_reward.id)
    );
  elsif v_reward.amount > 0 then
    update public.wallets
    set balance=balance+v_reward.amount,updated_at=now()
    where id=v_wallet.id;
    insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference)
    values(
      auth.uid(),
      'POKER',
      'WHEEL_POKER',
      v_reward.amount,
      v_wallet.balance+v_reward.amount,
      'wheel-poker-'||gen_random_uuid()
    );
  end if;

  return jsonb_build_object('wheel',p_wheel,'reward',v_reward.name,'amount',v_reward.amount);
end
$$;

create or replace function public.owner_review_mission(
  p_completion uuid,
  p_decision text,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_completion public.mission_completions%rowtype;
begin
  if not public.is_owner() then
    raise exception 'Accès réservé au propriétaire';
  end if;
  if p_decision is null or p_decision not in ('APPROVED','REJECTED') then
    raise exception 'Décision invalide';
  end if;
  if length(trim(coalesce(p_reason,''))) < 5 or length(trim(p_reason)) > 500 then
    raise exception 'Le motif doit contenir entre 5 et 500 caractères';
  end if;

  select * into v_completion
  from public.mission_completions
  where id=p_completion
  for update;
  if not found then
    raise exception 'Demande de mission introuvable';
  end if;
  if v_completion.status <> 'PENDING' then
    raise exception 'Cette demande a déjà été traitée';
  end if;

  if p_decision='APPROVED' then
    perform public.approve_mission(p_completion);
  else
    update public.mission_completions
    set status='REJECTED'
    where id=p_completion;
  end if;

  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(
    auth.uid(),
    case when p_decision='APPROVED' then 'APPROVE_MISSION' else 'REJECT_MISSION' end,
    'mission_completions',
    p_completion::text,
    jsonb_build_object(
      'user_id',v_completion.user_id,
      'mission_id',v_completion.mission_id,
      'reason',trim(p_reason)
    )
  );
end
$$;

revoke all on function public.owner_review_mission(uuid,text,text) from public, anon;
grant execute on function public.owner_review_mission(uuid,text,text) to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
values ('014', 'lock_down_client_mutations')
on conflict (version) do nothing;

-- ===== 015_api_role_grants.sql =====
grant usage on schema public to anon, authenticated;

grant select on table
  public.profiles,
  public.wallets,
  public.transactions,
  public.missions,
  public.mission_completions,
  public.advertisements,
  public.ad_views,
  public.wheel_rewards,
  public.wheel_configurations,
  public.wheel_spins,
  public.referrals,
  public.referral_commissions,
  public.owner_bonuses,
  public.partner_revenues,
  public.compliance_settings,
  public.withdrawals,
  public.gift_catalogs,
  public.gift_cards,
  public.gift_orders,
  public.poker_tables,
  public.poker_games,
  public.poker_players,
  public.poker_transactions,
  public.notifications,
  public.admin_logs,
  public.poker_provider_settings,
  public.owner_agent_tasks
to anon, authenticated;

grant update (display_name) on table public.profiles to authenticated;
grant insert on table public.owner_agent_tasks to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
values ('015', 'api_role_grants')
on conflict (version) do nothing;

-- ===== 016_validate_wallet_amounts.sql =====
create or replace function public.convert_free_to_poker(p_free numeric)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_free public.wallets%rowtype;
  v_poker public.wallets%rowtype;
  v_poker_amount numeric(20,6);
begin
  if auth.uid() is null then
    raise exception 'Connexion requise';
  end if;
  if p_free is null
     or p_free::text in ('NaN','Infinity','-Infinity')
     or p_free <= 0
     or p_free <> round(p_free,6)
     or p_free > 99999999999999.999999 then
    raise exception 'Montant invalide : utilise un montant positif avec six décimales maximum';
  end if;

  v_poker_amount := p_free / 2;
  select * into v_free from public.wallets
  where user_id=auth.uid() and wallet_type='FREE'
  for update;
  if v_free.id is null or v_free.balance < p_free then
    raise exception 'Solde FREE insuffisant';
  end if;
  select * into v_poker from public.wallets
  where user_id=auth.uid() and wallet_type='POKER'
  for update;

  update public.wallets
  set balance=balance-p_free,updated_at=now()
  where id=v_free.id;
  update public.wallets
  set balance=balance+v_poker_amount,updated_at=now()
  where id=v_poker.id;
  insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference)
  values
    (auth.uid(),'FREE','CONVERSION_TO_POKER',-p_free,v_free.balance-p_free,'conv-free-'||gen_random_uuid()),
    (auth.uid(),'POKER','CONVERSION_FROM_FREE',v_poker_amount,v_poker.balance+v_poker_amount,'conv-poker-'||gen_random_uuid());
end
$$;

create or replace function public.request_withdrawal(p_amount numeric)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_wallet public.wallets%rowtype;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise';
  end if;
  if p_amount is null
     or p_amount::text in ('NaN','Infinity','-Infinity')
     or p_amount <= 0
     or p_amount <> round(p_amount,6)
     or p_amount > 99999999999999.999999 then
    raise exception 'Montant invalide : utilise un montant positif avec six décimales maximum';
  end if;

  select * into v_wallet from public.wallets
  where user_id=auth.uid() and wallet_type='REWARD'
  for update;
  if v_wallet.id is null or v_wallet.balance < p_amount then
    raise exception 'Solde insuffisant';
  end if;
  insert into public.withdrawals(user_id,amount_eur)
  values(auth.uid(),p_amount)
  returning id into v_id;
  update public.wallets
  set balance=balance-p_amount,updated_at=now()
  where id=v_wallet.id;
  insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference)
  values(
    auth.uid(),
    'REWARD',
    'WITHDRAWAL_REQUEST',
    -p_amount,
    v_wallet.balance-p_amount,
    'withdraw-'||v_id::text
  );
  return v_id;
end
$$;

insert into supabase_migrations.schema_migrations (version, name)
values ('016', 'validate_wallet_amounts')
on conflict (version) do nothing;

-- ===== 017_repair_existing_accounts.sql =====
insert into public.profiles (id, display_name)
select
  u.id,
  coalesce(
    nullif(btrim(u.raw_user_meta_data->>'display_name'), ''),
    nullif(split_part(coalesce(u.email,''), '@', 1), ''),
    'Utilisateur'
  )
from auth.users as u
where not exists (
  select 1 from public.profiles as p where p.id=u.id
)
on conflict (id) do nothing;

insert into public.wallets (user_id, wallet_type, balance)
select u.id, wallet_type, 0
from auth.users as u
cross join (values ('FREE'),('POKER'),('REWARD')) as wallet_types(wallet_type)
where not exists (
  select 1
  from public.wallets as w
  where w.user_id=u.id and w.wallet_type=wallet_types.wallet_type
)
on conflict (user_id, wallet_type) do nothing;

insert into supabase_migrations.schema_migrations (version, name)
values ('017', 'repair_existing_accounts')
on conflict (version) do nothing;

-- ===== 018_restrict_public_helper_functions.sql =====
revoke all on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;
revoke all on function public.is_privileged() from public, anon;
grant execute on function public.is_privileged() to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
values ('018', 'restrict_public_helper_functions')
on conflict (version) do nothing;


-- ===== 019_withdrawal_compliance_gate.sql =====
-- Require jurisdiction, legal clearance, age verification and KYC before a withdrawal.
-- This does not initiate a payment; approved withdrawals remain manually processed.

create or replace function public.request_withdrawal(p_amount numeric)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_wallet public.wallets%rowtype;
  v_profile public.profiles%rowtype;
  v_compliance public.compliance_settings%rowtype;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise';
  end if;

  select * into v_profile
  from public.profiles
  where id=auth.uid()
  for share;

  if not found or v_profile.country_code is null then
    raise exception 'Retraits indisponibles : le pays du compte doit être vérifié.';
  end if;

  select * into v_compliance
  from public.compliance_settings
  where jurisdiction_code=upper(v_profile.country_code);

  if not found then
    raise exception 'Retraits indisponibles dans cette juridiction.';
  end if;

  if v_compliance.legal_review_required then
    raise exception 'Retraits désactivés dans cette juridiction en attente de validation juridique.';
  end if;

  if v_compliance.age_verification_required and not v_profile.age_verified then
    raise exception 'Vérification de l’âge requise avant tout retrait.';
  end if;

  if v_compliance.kyc_required and not v_profile.kyc_verified then
    raise exception 'Vérification d’identité requise avant tout retrait.';
  end if;

  if p_amount is null
     or p_amount::text in ('NaN','Infinity','-Infinity')
     or p_amount <= 0
     or p_amount <> round(p_amount,6)
     or p_amount > 99999999999999.999999 then
    raise exception 'Montant invalide : utilise un montant positif avec six décimales maximum';
  end if;

  select * into v_wallet
  from public.wallets
  where user_id=auth.uid() and wallet_type='REWARD'
  for update;

  if v_wallet.id is null or v_wallet.balance < p_amount then
    raise exception 'Solde insuffisant';
  end if;

  insert into public.withdrawals(user_id,amount_eur)
  values(auth.uid(),p_amount)
  returning id into v_id;

  update public.wallets
  set balance=balance-p_amount,updated_at=now()
  where id=v_wallet.id;

  insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference)
  values(
    auth.uid(),
    'REWARD',
    'WITHDRAWAL_REQUEST',
    -p_amount,
    v_wallet.balance-p_amount,
    'withdraw-'||v_id::text
  );

  return v_id;
end
$$;

revoke all on function public.request_withdrawal(numeric) from public, anon;
grant execute on function public.request_withdrawal(numeric) to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
values ('019', 'withdrawal_compliance_gate')
on conflict (version) do nothing;

-- ===== 020_private_chat_owner_quota.sql =====
-- Align private-chat quota authorization with the server-side OWNER role check.
-- This removes the obsolete hard-coded email allowlist without changing user data.
create or replace function public.consume_private_chat_quota()
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or not exists (
    select 1
    from public.profiles as p
    where p.id = v_user_id
      and p.role = 'OWNER'
  ) then
    raise exception 'Accès réservé au compte OWNER';
  end if;

  insert into public.private_chat_usage(user_id, usage_date, request_count)
  values (v_user_id, (now() at time zone 'UTC')::date, 1)
  on conflict (user_id, usage_date)
  do update
    set request_count = public.private_chat_usage.request_count + 1
    where public.private_chat_usage.request_count < 30;

  return found;
end
$$;

revoke all on function public.consume_private_chat_quota() from public, anon;
grant execute on function public.consume_private_chat_quota() to authenticated;

insert into supabase_migrations.schema_migrations (version, name)
values ('020', 'private_chat_owner_quota')
on conflict (version) do nothing;

commit;
