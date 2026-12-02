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
