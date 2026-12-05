-- Require an active, valid catalogue before allowing a gift-card purchase.
-- Preserve the existing atomic wallet debit, stock decrement, order creation and ledger entry.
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

  select * into v_card
  from public.gift_cards
  where id = p_gift_card and active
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
  where user_id = auth.uid() and wallet_type = v_wallet_type
  for update;

  if not found or v_wallet.balance < v_card.cost then
    raise exception 'Solde insuffisant';
  end if;

  update public.wallets
  set balance = balance - v_card.cost, updated_at = now()
  where id = v_wallet.id;

  if v_card.stock is not null then
    update public.gift_cards
    set stock = stock - 1
    where id = v_card.id;
  end if;

  insert into public.gift_orders(user_id,gift_card_id,status)
  values(auth.uid(),v_card.id,'PENDING')
  returning id into v_order;

  insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference)
  values(auth.uid(),v_wallet_type,'GIFT_CARD_PURCHASE',-v_card.cost,
         v_wallet.balance-v_card.cost,'gift-'||v_order::text);

  return v_order;
end
$function$;

-- Regression assertions: function remains SECURITY DEFINER with empty search_path
-- and cannot be invoked by anonymous users.
do $assertion$
declare
  v_oid oid := 'public.purchase_gift_card(uuid)'::regprocedure;
begin
  if not (select prosecdef from pg_proc where oid = v_oid) then
    raise exception 'purchase_gift_card must remain SECURITY DEFINER';
  end if;
  if not exists (
    select 1 from pg_proc p, unnest(coalesce(p.proconfig, array[]::text[])) cfg
    where p.oid = v_oid and cfg = 'search_path=""'
  ) then
    raise exception 'purchase_gift_card must retain an empty search_path';
  end if;
  if has_function_privilege('anon', v_oid, 'EXECUTE') then
    raise exception 'anon must not execute purchase_gift_card';
  end if;
  if not has_function_privilege('authenticated', v_oid, 'EXECUTE') then
    raise exception 'authenticated must retain purchase_gift_card access';
  end if;
end
$assertion$;
