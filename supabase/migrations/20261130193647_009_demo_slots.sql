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
