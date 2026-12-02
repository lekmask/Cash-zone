create or replace function public.is_privileged()
returns boolean language sql stable security definer set search_path = pg_catalog, public, auth as $$
  select public.is_owner();
$$;

drop policy if exists "own profile" on public.profiles;
drop policy if exists "privileged profiles" on public.profiles;
create policy "read own or owner profiles" on public.profiles
for select using (id=auth.uid() or public.is_owner());
create policy "update own profile name" on public.profiles
for update using (id=auth.uid()) with check (id=auth.uid());

revoke insert, delete on public.profiles from authenticated;
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

drop policy if exists "own withdrawals" on public.withdrawals;
drop policy if exists "privileged withdrawals" on public.withdrawals;
create policy "read own withdrawals" on public.withdrawals
for select using (user_id=auth.uid());
create policy "owner read withdrawals" on public.withdrawals
for select using (public.is_owner());
revoke insert, update, delete on public.withdrawals from authenticated;

drop policy if exists "privileged admin logs" on public.admin_logs;
create policy "owner read admin logs" on public.admin_logs
for select using (public.is_owner());
revoke insert, update, delete on public.admin_logs from authenticated;

revoke insert, update, delete on public.missions from authenticated;
revoke insert, update, delete on public.wheel_rewards from authenticated;
revoke insert, update, delete on public.wheel_configurations from authenticated;
revoke insert, update, delete on public.gift_catalogs from authenticated;
revoke insert, update, delete on public.gift_cards from authenticated;

create or replace function public.owner_list_users(p_search text default '')
returns table (
  user_id uuid,
  email text,
  display_name text,
  role text,
  created_at timestamptz,
  suspended boolean
)
language plpgsql stable security definer set search_path = pg_catalog, public, auth as $$
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if length(trim(coalesce(p_search,''))) > 120 then raise exception 'Recherche trop longue'; end if;

  return query
  select u.id, u.email::text, p.display_name, p.role, p.created_at,
         coalesce(u.banned_until > now(), false)
  from auth.users as u
  join public.profiles as p on p.id=u.id
  where length(trim(coalesce(p_search,'')))=0
     or position(lower(trim(p_search)) in lower(coalesce(u.email,''))) > 0
     or position(lower(trim(p_search)) in lower(coalesce(p.display_name,''))) > 0
  order by p.created_at desc
  limit 200;
end
$$;

create or replace function public.owner_set_user_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_old_role text;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_user=auth.uid() then raise exception 'Le rôle de votre propre compte ne peut pas être modifié ici'; end if;
  if p_role is null or p_role not in ('USER','SUPPORT','MODERATOR') then raise exception 'Rôle non autorisé'; end if;

  select role into v_old_role from public.profiles where id=p_user for update;
  if not found then raise exception 'Utilisateur introuvable'; end if;
  if v_old_role in ('OWNER','ADMIN','SYSTEM') then raise exception 'Ce rôle protégé ne peut pas être modifié ici'; end if;

  update public.profiles set role=p_role, updated_at=now() where id=p_user;
  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(auth.uid(),'SET_USER_ROLE','profiles',p_user::text,
         jsonb_build_object('from',v_old_role,'to',p_role));
end
$$;

create or replace function public.owner_set_user_suspended(p_user uuid, p_suspended boolean, p_reason text)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_role text;
  v_old_banned_until timestamptz;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_user=auth.uid() then raise exception 'Vous ne pouvez pas suspendre votre propre compte'; end if;
  if p_suspended is null then raise exception 'État de suspension invalide'; end if;
  if length(trim(coalesce(p_reason,''))) < 5 or length(trim(p_reason)) > 500 then
    raise exception 'Le motif doit contenir entre 5 et 500 caractères';
  end if;

  select role into v_role from public.profiles where id=p_user for update;
  if not found then raise exception 'Utilisateur introuvable'; end if;
  if v_role in ('OWNER','ADMIN','SYSTEM') then raise exception 'Ce compte protégé ne peut pas être suspendu ici'; end if;

  select banned_until into v_old_banned_until from auth.users where id=p_user for update;
  if not found then raise exception 'Utilisateur introuvable'; end if;

  update auth.users
  set banned_until=case when p_suspended then now() + interval '100 years' else null end
  where id=p_user;

  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(auth.uid(),case when p_suspended then 'SUSPEND_USER' else 'REACTIVATE_USER' end,
         'auth.users',p_user::text,
         jsonb_build_object('reason',trim(p_reason),'was_suspended',coalesce(v_old_banned_until > now(),false)));
end
$$;

create or replace function public.owner_save_mission(
  p_mission uuid,
  p_title text,
  p_description text,
  p_reward numeric,
  p_active boolean
)
returns uuid language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_id uuid;
  v_old public.missions%rowtype;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if length(trim(coalesce(p_title,''))) not between 1 and 120 then raise exception 'Titre invalide'; end if;
  if length(coalesce(p_description,'')) > 2000 then raise exception 'Description trop longue'; end if;
  if p_reward is null or p_reward < 0 or p_reward > 1000000000 then raise exception 'Récompense invalide'; end if;
  if p_active is null then raise exception 'État de publication invalide'; end if;

  if p_mission is null then
    insert into public.missions(title,description,reward_free,mission_type,active)
    values(trim(p_title),trim(coalesce(p_description,'')),p_reward,'GENERAL',coalesce(p_active,true))
    returning id into v_id;
    insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
    values(auth.uid(),'CREATE_MISSION','missions',v_id::text,
           jsonb_build_object('title',trim(p_title),'reward_free',p_reward,'active',coalesce(p_active,true)));
  else
    select * into v_old from public.missions where id=p_mission for update;
    if not found then raise exception 'Mission introuvable'; end if;
    update public.missions
    set title=trim(p_title),description=trim(coalesce(p_description,'')),
        reward_free=p_reward,active=coalesce(p_active,false),updated_at=now()
    where id=p_mission returning id into v_id;
    insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
    values(auth.uid(),'UPDATE_MISSION','missions',v_id::text,
           jsonb_build_object('before',to_jsonb(v_old),
             'after',jsonb_build_object('title',trim(p_title),'description',trim(coalesce(p_description,'')),
                                        'reward_free',p_reward,'active',coalesce(p_active,false))));
  end if;
  return v_id;
end
$$;

create or replace function public.owner_delete_mission(p_mission uuid)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_mission public.missions%rowtype;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  select * into v_mission from public.missions where id=p_mission for update;
  if not found then raise exception 'Mission introuvable'; end if;
  if exists(select 1 from public.mission_completions where mission_id=p_mission) then
    raise exception 'Cette mission a un historique; désactivez-la plutôt que de la supprimer';
  end if;
  delete from public.missions where id=p_mission;
  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(auth.uid(),'DELETE_MISSION','missions',p_mission::text,to_jsonb(v_mission));
end
$$;

create or replace function public.owner_save_gift_card(
  p_card uuid,
  p_catalog_type text,
  p_catalog_name text,
  p_name text,
  p_value numeric,
  p_cost numeric,
  p_stock integer,
  p_active boolean
)
returns uuid language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_card_id uuid;
  v_catalog_id uuid;
  v_old public.gift_cards%rowtype;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_catalog_type not in ('FREE','REWARD') then raise exception 'Type de catalogue invalide'; end if;
  if length(trim(coalesce(p_catalog_name,''))) not between 1 and 120 then raise exception 'Nom de catalogue invalide'; end if;
  if length(trim(coalesce(p_name,''))) not between 1 and 120 then raise exception 'Nom de carte invalide'; end if;
  if p_value is null or p_cost is null or p_value::text='NaN' or p_cost::text='NaN'
     or p_value <= 0 or p_cost <= 0 or p_value > 1000000000 or p_cost > 1000000000 then
    raise exception 'Valeur ou coût invalide';
  end if;
  if p_stock is not null and p_stock < 0 then raise exception 'Stock invalide'; end if;
  if p_active is null then raise exception 'État de publication invalide'; end if;

  select id into v_catalog_id
  from public.gift_catalogs
  where catalog_type=p_catalog_type
  order by active desc, name
  limit 1
  for update;
  if v_catalog_id is null then
    insert into public.gift_catalogs(catalog_type,name,active)
    values(p_catalog_type,trim(p_catalog_name),true)
    returning id into v_catalog_id;
  else
    update public.gift_catalogs set name=trim(p_catalog_name) where id=v_catalog_id;
  end if;

  if p_card is null then
    insert into public.gift_cards(catalog_id,name,value,cost,stock,active)
    values(v_catalog_id,trim(p_name),p_value,p_cost,p_stock,coalesce(p_active,true))
    returning id into v_card_id;
    insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
    values(auth.uid(),'CREATE_GIFT_CARD','gift_cards',v_card_id::text,
           jsonb_build_object('catalog_id',v_catalog_id,'name',trim(p_name),'value',p_value,
                              'cost',p_cost,'stock',p_stock,'active',coalesce(p_active,true)));
  else
    select * into v_old from public.gift_cards where id=p_card for update;
    if not found then raise exception 'Carte cadeau introuvable'; end if;
    update public.gift_cards
    set catalog_id=v_catalog_id,name=trim(p_name),value=p_value,cost=p_cost,
        stock=p_stock,active=coalesce(p_active,false)
    where id=p_card returning id into v_card_id;
    insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
    values(auth.uid(),'UPDATE_GIFT_CARD','gift_cards',v_card_id::text,
           jsonb_build_object('before',to_jsonb(v_old),
             'after',jsonb_build_object('catalog_id',v_catalog_id,'name',trim(p_name),
                                        'value',p_value,'cost',p_cost,'stock',p_stock,
                                        'active',coalesce(p_active,false))));
  end if;
  return v_card_id;
end
$$;

create or replace function public.owner_delete_gift_card(p_card uuid)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_card public.gift_cards%rowtype;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  select * into v_card from public.gift_cards where id=p_card for update;
  if not found then raise exception 'Carte cadeau introuvable'; end if;
  if exists(select 1 from public.gift_orders where gift_card_id=p_card) then
    raise exception 'Cette carte a un historique de commandes; désactivez-la plutôt que de la supprimer';
  end if;
  delete from public.gift_cards where id=p_card;
  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(auth.uid(),'DELETE_GIFT_CARD','gift_cards',p_card::text,to_jsonb(v_card));
end
$$;

create or replace function public.owner_set_catalog_active(p_catalog uuid, p_active boolean)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_catalog public.gift_catalogs%rowtype;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_active is null then raise exception 'État de publication invalide'; end if;
  select * into v_catalog from public.gift_catalogs where id=p_catalog for update;
  if not found then raise exception 'Catalogue introuvable'; end if;
  update public.gift_catalogs set active=p_active where id=p_catalog;
  if not p_active then
    update public.gift_cards set active=false where catalog_id=p_catalog;
  end if;
  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(auth.uid(),'SET_GIFT_CATALOG_ACTIVE','gift_catalogs',p_catalog::text,
         jsonb_build_object('from',v_catalog.active,'to',p_active));
end
$$;

create or replace function public.owner_list_withdrawals(p_status text default null)
returns table (
  withdrawal_id uuid,
  user_id uuid,
  email text,
  display_name text,
  amount_eur numeric,
  status text,
  created_at timestamptz
)
language plpgsql stable security definer set search_path = pg_catalog, public, auth as $$
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_status is not null and p_status not in ('PENDING','APPROVED','PAID','REJECTED','CANCELLED') then
    raise exception 'Statut de retrait invalide';
  end if;
  return query
  select w.id,w.user_id,u.email::text,p.display_name,w.amount_eur,w.status,w.created_at
  from public.withdrawals as w
  join auth.users as u on u.id=w.user_id
  left join public.profiles as p on p.id=w.user_id
  where p_status is null or w.status=p_status
  order by w.created_at desc
  limit 200;
end
$$;

create or replace function public.owner_review_withdrawal(p_withdrawal uuid, p_decision text, p_reason text)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_withdrawal public.withdrawals%rowtype;
  v_wallet public.wallets%rowtype;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_decision is null or p_decision not in ('APPROVED','REJECTED') then raise exception 'Décision invalide'; end if;
  if length(trim(coalesce(p_reason,''))) < 5 or length(trim(p_reason)) > 500 then
    raise exception 'Le motif doit contenir entre 5 et 500 caractères';
  end if;

  select * into v_withdrawal from public.withdrawals where id=p_withdrawal for update;
  if not found then raise exception 'Demande de retrait introuvable'; end if;
  if v_withdrawal.status <> 'PENDING' then raise exception 'Cette demande a déjà été traitée'; end if;

  if p_decision='REJECTED' then
    select * into v_wallet from public.wallets
    where user_id=v_withdrawal.user_id and wallet_type='REWARD'
    for update;
    if not found then raise exception 'Portefeuille de remboursement introuvable'; end if;
    update public.wallets
    set balance=balance+v_withdrawal.amount_eur,updated_at=now()
    where id=v_wallet.id;
    insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference,metadata)
    values(v_withdrawal.user_id,'REWARD','WITHDRAWAL_REFUND',v_withdrawal.amount_eur,
           v_wallet.balance+v_withdrawal.amount_eur,
           'withdraw-refund-'||v_withdrawal.id::text,
           jsonb_build_object('withdrawal_id',v_withdrawal.id,'reason',trim(p_reason)));
  end if;

  update public.withdrawals
  set status=p_decision,updated_at=now()
  where id=p_withdrawal;
  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(auth.uid(),'REVIEW_WITHDRAWAL','withdrawals',p_withdrawal::text,
         jsonb_build_object('from',v_withdrawal.status,'to',p_decision,
                            'user_id',v_withdrawal.user_id,'amount',v_withdrawal.amount_eur,
                            'reason',trim(p_reason)));
end
$$;

create or replace function public.owner_adjust_wallet(
  p_user uuid,
  p_wallet_type text,
  p_amount numeric,
  p_reason text
)
returns uuid language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_wallet public.wallets%rowtype;
  v_transaction uuid;
  v_reference text;
  v_balance numeric(20,6);
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_user=auth.uid() then raise exception 'Une correction du portefeuille propriétaire est interdite'; end if;
  if p_wallet_type not in ('FREE','POKER','REWARD') then raise exception 'Type de portefeuille interdit'; end if;
  if p_amount is null or p_amount=0 or abs(p_amount)>1000000000 then raise exception 'Montant de correction invalide'; end if;
  if p_amount::text='NaN' or p_amount<>round(p_amount,6) then raise exception 'Le montant doit avoir au plus six décimales'; end if;
  if length(trim(coalesce(p_reason,''))) < 5 or length(trim(p_reason)) > 500 then
    raise exception 'Le motif doit contenir entre 5 et 500 caractères';
  end if;
  if exists(select 1 from public.profiles where id=p_user and role in ('OWNER','ADMIN','SYSTEM')) then
    raise exception 'Ce compte protégé ne peut pas être ajusté depuis cette console';
  end if;

  select * into v_wallet from public.wallets
  where user_id=p_user and wallet_type=p_wallet_type
  for update;
  if not found then raise exception 'Portefeuille introuvable'; end if;
  v_balance := v_wallet.balance + p_amount;
  if v_balance < 0 then raise exception 'La correction ne peut pas rendre le solde négatif'; end if;

  update public.wallets set balance=v_balance,updated_at=now() where id=v_wallet.id;
  v_reference := 'owner-adjust-'||gen_random_uuid()::text;
  insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference,metadata)
  values(p_user,p_wallet_type,'OWNER_ADJUSTMENT',p_amount,v_balance,v_reference,
         jsonb_build_object('actor_id',auth.uid(),'reason',trim(p_reason)))
  returning id into v_transaction;
  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(auth.uid(),'ADJUST_WALLET','wallets',v_wallet.id::text,
         jsonb_build_object('user_id',p_user,'wallet_type',p_wallet_type,'amount',p_amount,
                            'balance_after',v_balance,'reason',trim(p_reason)));
  return v_transaction;
end
$$;

create or replace function public.configure_wheel(
  p_wheel text,
  p_daily_limit integer,
  p_timezone text,
  p_rewards jsonb
)
returns void language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare
  v_probability_sum numeric;
  v_amount numeric;
  v_probability numeric;
  v_name text;
  v_active boolean;
  v_reward jsonb;
begin
  if not public.is_owner() then raise exception 'Accès réservé au propriétaire'; end if;
  if p_wheel is null or p_wheel not in ('FREE','POKER') then raise exception 'Roue invalide'; end if;
  if p_daily_limit is null or p_daily_limit < 1 then raise exception 'Fréquence invalide'; end if;
  if jsonb_typeof(p_rewards) <> 'array' or jsonb_array_length(p_rewards)=0 then
    raise exception 'Au moins une récompense est requise';
  end if;
  if length(trim(coalesce(p_timezone,''))) not between 1 and 80 then
    raise exception 'Fuseau horaire invalide';
  end if;
  if not exists(select 1 from pg_catalog.pg_timezone_names where name=trim(p_timezone)) then
    raise exception 'Fuseau horaire inconnu';
  end if;
  v_probability_sum := 0;
  for v_reward in select * from jsonb_array_elements(p_rewards)
  loop
    if jsonb_typeof(v_reward) <> 'object' then raise exception 'Récompense invalide'; end if;
    v_name := trim(coalesce(v_reward->>'name',''));
    v_amount := (v_reward->>'amount')::numeric;
    v_probability := (v_reward->>'probability')::numeric;
    v_active := coalesce((v_reward->>'active')::boolean,true);
    if length(v_name) not between 1 and 80 or v_amount is null or v_probability is null
       or v_amount::text='NaN' or v_probability::text='NaN'
       or v_amount < 0 or v_amount > 1000000000 or v_probability < 0 or v_probability > 100 then
      raise exception 'Nom, montant ou probabilité de récompense invalide';
    end if;
    if v_active then v_probability_sum := v_probability_sum + v_probability; end if;
  end loop;
  if v_probability_sum <> 100 then raise exception 'Les probabilités doivent totaliser 100'; end if;

  update public.wheel_configurations
  set daily_limit=p_daily_limit,timezone=p_timezone,updated_by=auth.uid(),updated_at=now()
  where wheel_type=p_wheel;
  if not found then
    insert into public.wheel_configurations(id,wheel_type,daily_limit,timezone,updated_by)
    values(p_wheel||'-wheel',p_wheel,p_daily_limit,p_timezone,auth.uid());
  end if;

  update public.wheel_rewards
  set active=false
  where wheel_type=p_wheel and active=true;
  for v_reward in select * from jsonb_array_elements(p_rewards)
  loop
    insert into public.wheel_rewards(wheel_type,name,amount,probability,active)
    values(p_wheel,trim(v_reward->>'name'),(v_reward->>'amount')::numeric,
           (v_reward->>'probability')::numeric,coalesce((v_reward->>'active')::boolean,true));
  end loop;

  insert into public.admin_logs(actor_id,action,target_type,changes)
  values(auth.uid(),'CONFIGURE_WHEEL','wheel_configurations',
         jsonb_build_object('wheel',p_wheel,'daily_limit',p_daily_limit,'timezone',p_timezone,'rewards',p_rewards));
end
$$;

revoke all on function public.owner_list_users(text) from public, anon;
revoke all on function public.owner_set_user_role(uuid,text) from public, anon;
revoke all on function public.owner_set_user_suspended(uuid,boolean,text) from public, anon;
revoke all on function public.owner_save_mission(uuid,text,text,numeric,boolean) from public, anon;
revoke all on function public.owner_delete_mission(uuid) from public, anon;
revoke all on function public.owner_save_gift_card(uuid,text,text,text,numeric,numeric,integer,boolean) from public, anon;
revoke all on function public.owner_delete_gift_card(uuid) from public, anon;
revoke all on function public.owner_set_catalog_active(uuid,boolean) from public, anon;
revoke all on function public.owner_list_withdrawals(text) from public, anon;
revoke all on function public.owner_review_withdrawal(uuid,text,text) from public, anon;
revoke all on function public.owner_adjust_wallet(uuid,text,numeric,text) from public, anon;
revoke all on function public.configure_wheel(text,integer,text,jsonb) from public, anon;
grant execute on function public.owner_list_users(text) to authenticated;
grant execute on function public.owner_set_user_role(uuid,text) to authenticated;
grant execute on function public.owner_set_user_suspended(uuid,boolean,text) to authenticated;
grant execute on function public.owner_save_mission(uuid,text,text,numeric,boolean) to authenticated;
grant execute on function public.owner_delete_mission(uuid) to authenticated;
grant execute on function public.owner_save_gift_card(uuid,text,text,text,numeric,numeric,integer,boolean) to authenticated;
grant execute on function public.owner_delete_gift_card(uuid) to authenticated;
grant execute on function public.owner_set_catalog_active(uuid,boolean) to authenticated;
grant execute on function public.owner_list_withdrawals(text) to authenticated;
grant execute on function public.owner_review_withdrawal(uuid,text,text) to authenticated;
grant execute on function public.owner_adjust_wallet(uuid,text,numeric,text) to authenticated;
grant execute on function public.configure_wheel(text,integer,text,jsonb) to authenticated;
