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
