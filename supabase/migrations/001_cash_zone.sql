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
