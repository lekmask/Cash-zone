-- Explicitly reject anonymous calls before entering privileged reward/order logic.
create or replace function public.purchase_gift_card(p_gift_card uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_card public.gift_cards%rowtype;
  v_catalog public.gift_catalogs%rowtype;
  v_wallet public.wallets%rowtype;
  v_wallet_type text;
  v_order uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise';
  end if;

  select * into v_card from public.gift_cards where id=p_gift_card and active for update;
  if v_card.id is null then raise exception 'Carte cadeau indisponible'; end if;
  if v_card.stock is not null and v_card.stock < 1 then raise exception 'Stock épuisé'; end if;
  select * into v_catalog from public.gift_catalogs where id=v_card.catalog_id;
  v_wallet_type := case v_catalog.catalog_type when 'FREE' then 'FREE' else 'REWARD' end;
  select * into v_wallet from public.wallets
  where user_id=auth.uid() and wallet_type=v_wallet_type for update;
  if v_wallet.id is null or v_wallet.balance < v_card.cost then
    raise exception 'Solde insuffisant';
  end if;
  update public.wallets set balance=balance-v_card.cost,updated_at=now() where id=v_wallet.id;
  if v_card.stock is not null then
    update public.gift_cards set stock=stock-1 where id=v_card.id;
  end if;
  insert into public.gift_orders(user_id,gift_card_id,status)
  values(auth.uid(),v_card.id,'PENDING') returning id into v_order;
  insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference)
  values(auth.uid(),v_wallet_type,'GIFT_CARD_PURCHASE',-v_card.cost,v_wallet.balance-v_card.cost,'gift-'||v_order::text);
  return v_order;
end
$function$;

create or replace function public.submit_mission(p_mission uuid, p_evidence jsonb default '{}'::jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise';
  end if;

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
end
$function$;

revoke all on function public.purchase_gift_card(uuid) from public, anon;
grant execute on function public.purchase_gift_card(uuid) to authenticated, service_role;
revoke all on function public.submit_mission(uuid, jsonb) from public, anon;
grant execute on function public.submit_mission(uuid, jsonb) to authenticated, service_role;
