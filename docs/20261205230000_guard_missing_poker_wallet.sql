-- REVIEW DRAFT ONLY. Do not copy into supabase/migrations or apply to production
-- until the migration history is reconciled and this change is tested locally.
-- Guard the destination wallet before debiting the caller's FREE wallet.
create or replace function public.convert_free_to_poker(p_free numeric)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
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
  if v_poker.id is null then
    raise exception 'Portefeuille POKER indisponible : conversion annulée';
  end if;

  -- Both wallets are locked and confirmed before either balance is changed.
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

revoke all on function public.convert_free_to_poker(numeric) from public, anon;
grant execute on function public.convert_free_to_poker(numeric) to authenticated;
