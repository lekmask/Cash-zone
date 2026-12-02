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
