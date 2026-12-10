-- PROPOSAL ONLY — do not apply to hosted Supabase from this document.
-- Intended placement after review: a new timestamped migration under supabase/migrations/.
-- Purpose: fail closed if a user's POKER wallet row is missing.
-- No balance writes happen before both wallet rows have been locked and verified.

create or replace function public.convert_free_to_poker(p_free numeric)
returns void
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $function$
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

  -- Product decision currently recorded: 2 FREE points = 1 POKER point.
  -- Precision/rounding behavior for odd micro-unit amounts requires OWNER confirmation.
  v_poker_amount := p_free / 2;

  select * into v_free
  from public.wallets
  where user_id=auth.uid() and wallet_type='FREE'
  for update;

  if v_free.id is null or v_free.balance < p_free then
    raise exception 'Solde FREE insuffisant';
  end if;

  select * into v_poker
  from public.wallets
  where user_id=auth.uid() and wallet_type='POKER'
  for update;

  -- Critical fail-closed guard: never debit FREE unless the destination exists.
  if v_poker.id is null then
    raise exception 'Portefeuille POKER introuvable';
  end if;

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
$function$;

-- Before any deployment, add isolated tests:
-- 1) missing POKER wallet => exception and FREE balance unchanged;
-- 2) missing FREE wallet => exception and POKER balance unchanged;
-- 3) insufficient FREE balance => exception and both balances unchanged;
-- 4) successful 2:1 conversion => two matching ledger entries;
-- 5) concurrent conversion => row locks prevent overspend;
-- 6) test six-decimal edge cases and agree rounding policy (e.g. 0.000001 FREE).
