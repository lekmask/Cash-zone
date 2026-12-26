-- Server-side idempotency and input validation for sensitive SECURITY DEFINER RPCs.
-- Generated filename with: supabase migration new security_definer_idempotency_validation
-- This migration is intended for isolated replay only; never apply directly to production.

alter table public.withdrawals
  add column if not exists request_id uuid;

create unique index if not exists withdrawals_user_request_id_uidx
  on public.withdrawals(user_id, request_id)
  where request_id is not null;

alter table public.gift_orders
  add column if not exists purchase_id uuid;

create unique index if not exists gift_orders_user_purchase_id_uidx
  on public.gift_orders(user_id, purchase_id)
  where purchase_id is not null;

-- Remove the legacy no-key entry points so retries cannot bypass idempotency.
drop function if exists public.request_withdrawal(numeric);
drop function if exists public.purchase_gift_card(uuid);

create or replace function public.request_withdrawal(
  p_amount numeric,
  p_request_id uuid
)
returns uuid
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $function$
declare
  v_wallet public.wallets%rowtype;
  v_profile public.profiles%rowtype;
  v_compliance public.compliance_settings%rowtype;
  v_existing_id uuid;
  v_existing_amount numeric;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise';
  end if;

  if p_request_id is null then
    raise exception 'Clé idempotence requise';
  end if;

  if p_amount is null
     or p_amount::text in ('NaN','Infinity','-Infinity')
     or p_amount <= 0
     or p_amount <> round(p_amount,6)
     or p_amount > 99999999999999.999999 then
    raise exception 'Montant invalide : utilise un montant positif avec six décimales maximum';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('withdrawal:' || auth.uid()::text || ':' || p_request_id::text, 0)
  );

  select id, amount_eur
    into v_existing_id, v_existing_amount
  from public.withdrawals
  where user_id = auth.uid()
    and request_id = p_request_id;

  if found then
    if v_existing_amount <> p_amount then
      raise exception 'Clé idempotence déjà utilisée avec un montant différent';
    end if;
    return v_existing_id;
  end if;

  select * into v_profile
  from public.profiles
  where id = auth.uid()
  for share;

  if not found or v_profile.country_code is null then
    raise exception 'Retraits indisponibles : le pays du compte doit être vérifié.';
  end if;

  select * into v_compliance
  from public.compliance_settings
  where jurisdiction_code = upper(v_profile.country_code);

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

  select * into v_wallet
  from public.wallets
  where user_id = auth.uid()
    and wallet_type = 'REWARD'
  for update;

  if v_wallet.id is null then
    raise exception 'Portefeuille REWARD introuvable';
  end if;

  if v_wallet.balance < p_amount then
    raise exception 'Solde insuffisant';
  end if;

  insert into public.withdrawals(user_id, amount_eur, request_id)
  values(auth.uid(), p_amount, p_request_id)
  returning id into v_id;

  update public.wallets
  set balance = balance - p_amount,
      updated_at = now()
  where id = v_wallet.id;

  insert into public.transactions(user_id, wallet_type, kind, amount, balance_after, reference)
  values(
    auth.uid(),
    'REWARD',
    'WITHDRAWAL_REQUEST',
    -p_amount,
    v_wallet.balance - p_amount,
    'withdraw-' || v_id::text
  );

  return v_id;
end
$function$;

revoke all on function public.request_withdrawal(numeric, uuid) from public, anon;
grant execute on function public.request_withdrawal(numeric, uuid) to authenticated, service_role;

create or replace function public.purchase_gift_card(
  p_gift_card uuid,
  p_purchase_id uuid
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_card public.gift_cards%rowtype;
  v_catalog public.gift_catalogs%rowtype;
  v_wallet public.wallets%rowtype;
  v_wallet_type text;
  v_existing_id uuid;
  v_existing_card uuid;
  v_order uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise';
  end if;

  if p_purchase_id is null then
    raise exception 'Clé idempotence requise';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('gift-purchase:' || auth.uid()::text || ':' || p_purchase_id::text, 0)
  );

  select id, gift_card_id
    into v_existing_id, v_existing_card
  from public.gift_orders
  where user_id = auth.uid()
    and purchase_id = p_purchase_id;

  if found then
    if v_existing_card <> p_gift_card then
      raise exception 'Clé idempotence déjà utilisée pour une autre carte';
    end if;
    return v_existing_id;
  end if;

  select * into v_card
  from public.gift_cards
  where id = p_gift_card
    and active
  for update;

  if not found then
    raise exception 'Carte cadeau indisponible';
  end if;

  if v_card.cost is null
     or v_card.cost::text in ('NaN','Infinity','-Infinity')
     or v_card.cost <= 0
     or v_card.cost <> round(v_card.cost, 6) then
    raise exception 'Prix de carte cadeau invalide';
  end if;

  if v_card.stock is not null and v_card.stock < 1 then
    raise exception 'Stock épuisé';
  end if;

  select * into v_catalog
  from public.gift_catalogs
  where id = v_card.catalog_id
  for share;

  if not found or not v_catalog.active then
    raise exception 'Catalogue de cartes cadeaux indisponible';
  end if;

  if v_catalog.catalog_type not in ('FREE','REWARD') then
    raise exception 'Type de catalogue invalide';
  end if;

  v_wallet_type := v_catalog.catalog_type;

  select * into v_wallet
  from public.wallets
  where user_id = auth.uid()
    and wallet_type = v_wallet_type
  for update;

  if not found then
    raise exception 'Portefeuille introuvable';
  end if;

  if v_wallet.balance < v_card.cost then
    raise exception 'Solde insuffisant';
  end if;

  update public.wallets
  set balance = balance - v_card.cost,
      updated_at = now()
  where id = v_wallet.id;

  if v_card.stock is not null then
    update public.gift_cards
    set stock = stock - 1
    where id = v_card.id;
  end if;

  insert into public.gift_orders(user_id, gift_card_id, status, purchase_id)
  values(auth.uid(), v_card.id, 'PENDING', p_purchase_id)
  returning id into v_order;

  insert into public.transactions(user_id, wallet_type, kind, amount, balance_after, reference)
  values(
    auth.uid(),
    v_wallet_type,
    'GIFT_CARD_PURCHASE',
    -v_card.cost,
    v_wallet.balance - v_card.cost,
    'gift-' || v_order::text
  );

  return v_order;
end
$function$;

revoke all on function public.purchase_gift_card(uuid, uuid) from public, anon;
grant execute on function public.purchase_gift_card(uuid, uuid) to authenticated, service_role;

create or replace function public.submit_mission(
  p_mission uuid,
  p_evidence jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise';
  end if;

  if p_evidence is null
     or pg_catalog.jsonb_typeof(p_evidence) <> 'object'
     or pg_catalog.octet_length(p_evidence::text) > 16384 then
    raise exception 'Preuve de mission invalide : objet JSON de 16 Kio maximum requis';
  end if;

  if not exists (
    select 1
    from public.missions
    where id = p_mission
      and active = true
  ) then
    raise exception 'Mission indisponible';
  end if;

  insert into public.mission_completions(user_id, mission_id, status, evidence)
  values(auth.uid(), p_mission, 'PENDING', p_evidence)
  on conflict(user_id, mission_id) do update
    set evidence = excluded.evidence,
        status = 'PENDING'
    where public.mission_completions.status <> 'APPROVED'
  returning id into v_id;

  if v_id is null then
    raise exception 'Cette mission est déjà validée';
  end if;

  return v_id;
end
$function$;

create or replace function public.set_user_jurisdiction(
  p_user uuid,
  p_country_code text
)
returns void
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $function$
declare
  v_country_code text;
begin
  if not public.is_owner_aal2() then
    raise exception 'Modification de juridiction réservée à l’administration';
  end if;

  if p_user is null then
    raise exception 'Profil introuvable';
  end if;

  v_country_code := upper(btrim(p_country_code));

  if v_country_code is null
     or v_country_code !~ '^[A-Z]{2}$' then
    raise exception 'Code pays ISO 3166-1 alpha-2 invalide';
  end if;

  if not exists (
    select 1
    from public.compliance_settings
    where jurisdiction_code = v_country_code
  ) then
    raise exception 'Juridiction non configurée';
  end if;

  update public.profiles
  set country_code = v_country_code,
      updated_at = now()
  where id = p_user;

  if not found then
    raise exception 'Profil introuvable';
  end if;
end
$function$;

create or replace function public.credit_free(
  p_user uuid,
  p_amount numeric,
  p_kind text,
  p_reference text,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $function$
declare
  v_wallet public.wallets%rowtype;
  v_existing public.transactions%rowtype;
begin
  if auth.uid() is distinct from p_user and not public.is_privileged() then
    raise exception 'Accès refusé';
  end if;

  if p_user is null
     or p_amount is null
     or p_amount::text in ('NaN','Infinity','-Infinity')
     or p_amount <= 0
     or p_amount <> round(p_amount, 6)
     or p_amount > 99999999999999.999999
     or p_kind is null or btrim(p_kind) = ''
     or p_reference is null or btrim(p_reference) = '' then
    raise exception 'Montant ou référence de crédit invalide';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('credit-free:' || p_reference, 0)
  );

  select * into v_existing
  from public.transactions
  where reference = p_reference;

  if found then
    if v_existing.user_id <> p_user
       or v_existing.wallet_type <> 'FREE'
       or v_existing.kind <> p_kind
       or v_existing.amount <> p_amount then
      raise exception 'Référence de crédit déjà utilisée avec des paramètres différents';
    end if;
    return;
  end if;

  select * into v_wallet
  from public.wallets
  where user_id = p_user
    and wallet_type = 'FREE'
  for update;

  if not found then
    raise exception 'Portefeuille FREE introuvable';
  end if;

  update public.wallets
  set balance = balance + p_amount,
      updated_at = now()
  where id = v_wallet.id;

  insert into public.transactions(user_id, wallet_type, kind, amount, balance_after, reference, metadata)
  values(p_user, 'FREE', p_kind, p_amount, v_wallet.balance + p_amount, p_reference, coalesce(p_metadata, '{}'::jsonb));
end
$function$;

create or replace function public.record_referral_commission(
  p_referrer uuid,
  p_referred uuid,
  p_gross numeric,
  p_rate numeric,
  p_reference text
)
returns void
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $function$
declare
  v_commission numeric(20,6);
  v_wallet public.wallets%rowtype;
  v_existing public.referral_commissions%rowtype;
begin
  if not public.is_owner_aal2() then
    raise exception 'Accès refusé';
  end if;

  if p_referrer is null
     or p_referred is null
     or p_referrer = p_referred
     or p_gross is null
     or p_gross::text in ('NaN','Infinity','-Infinity')
     or p_gross < 0
     or p_gross <> round(p_gross, 6)
     or p_gross > 99999999999999.999999
     or p_rate is null
     or p_rate::text in ('NaN','Infinity','-Infinity')
     or p_rate < 0 or p_rate > 100
     or p_reference is null or btrim(p_reference) = '' then
    raise exception 'Valeurs de commission invalides';
  end if;

  v_commission := round(p_gross * p_rate / 100, 6);

  perform pg_advisory_xact_lock(
    hashtextextended('referral-commission:' || p_reference, 0)
  );

  select * into v_existing
  from public.referral_commissions
  where reference = p_reference;

  if found then
    if v_existing.referrer_id <> p_referrer
       or v_existing.referred_id <> p_referred
       or v_existing.gross_revenue <> p_gross
       or v_existing.commission <> v_commission then
      raise exception 'Référence de commission déjà utilisée avec des paramètres différents';
    end if;
    return;
  end if;

  select * into v_wallet
  from public.wallets
  where user_id = p_referrer
    and wallet_type = 'REWARD'
  for update;

  if not found then
    raise exception 'Portefeuille REWARD du parrain introuvable';
  end if;

  insert into public.referral_commissions(referrer_id, referred_id, gross_revenue, commission, reference)
  values(p_referrer, p_referred, p_gross, v_commission, p_reference);

  update public.wallets
  set balance = balance + v_commission,
      updated_at = now()
  where id = v_wallet.id;

  insert into public.transactions(user_id, wallet_type, kind, amount, balance_after, reference)
  values(p_referrer, 'REWARD', 'REFERRAL_COMMISSION', v_commission, v_wallet.balance + v_commission, p_reference);
end
$function$;
