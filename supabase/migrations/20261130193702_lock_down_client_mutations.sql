drop policy if exists "own ad views" on public.ad_views;
create policy "read own ad views" on public.ad_views
for select using (user_id=auth.uid());
revoke insert, update, delete on public.ad_views from anon, authenticated;

create index if not exists wheel_spins_user_type_created_at_idx
on public.wheel_spins(user_id,wheel_type,created_at);

drop policy if exists "own completions" on public.mission_completions;
create policy "read own completions" on public.mission_completions
for select using (user_id=auth.uid());
revoke insert, update, delete on public.mission_completions from anon, authenticated;

drop policy if exists "own gift orders" on public.gift_orders;
create policy "read own gift orders" on public.gift_orders
for select using (user_id=auth.uid());
revoke insert, update, delete on public.gift_orders from anon, authenticated;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.credit_free(uuid,numeric,text,text,jsonb) from public, anon, authenticated;
revoke all on function public.approve_mission(uuid) from public, anon, authenticated;
revoke all on function public.verify_ad_view(text,uuid) from public, anon, authenticated;
revoke all on function public.record_referral_commission(uuid,uuid,numeric,numeric,text) from public, anon, authenticated;
revoke all on function public.record_owner_bonus(numeric,text,text) from public, anon, authenticated;
revoke all on function public.join_poker_table(uuid) from public, anon, authenticated;
revoke all on function public.open_free_poker_session(uuid) from public, anon, authenticated;
revoke all on function public.set_user_jurisdiction(uuid,text) from public, anon, authenticated;
grant execute on function public.join_poker_table(uuid) to authenticated;
grant execute on function public.open_free_poker_session(uuid) to authenticated;
grant execute on function public.set_user_jurisdiction(uuid,text) to authenticated;

revoke all on function public.convert_free_to_poker(numeric) from public, anon;
grant execute on function public.convert_free_to_poker(numeric) to authenticated;
revoke all on function public.submit_mission(uuid,jsonb) from public, anon;
grant execute on function public.submit_mission(uuid,jsonb) to authenticated;
revoke all on function public.spin_wheel(text) from public, anon;
grant execute on function public.spin_wheel(text) to authenticated;
revoke all on function public.request_withdrawal(numeric) from public, anon;
grant execute on function public.request_withdrawal(numeric) to authenticated;
revoke all on function public.configure_wheel(text,integer,text,jsonb) from public, anon;
grant execute on function public.configure_wheel(text,integer,text,jsonb) to authenticated;
revoke all on function public.purchase_gift_card(uuid) from public, anon;
grant execute on function public.purchase_gift_card(uuid) to authenticated;

create or replace function public.spin_wheel(p_wheel text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_config public.wheel_configurations%rowtype;
  v_reward public.wheel_rewards%rowtype;
  v_wallet public.wallets%rowtype;
  v_candidate public.wheel_rewards%rowtype;
  v_local_day timestamp without time zone;
  v_day_start timestamptz;
  v_day_end timestamptz;
  v_today integer;
  v_roll numeric(8,6);
  v_cumulative numeric(8,6) := 0;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise';
  end if;
  if p_wheel is null or p_wheel not in ('FREE','POKER') then
    raise exception 'Roue invalide';
  end if;

  select * into v_config
  from public.wheel_configurations
  where wheel_type=p_wheel
  for share;
  if not found then
    raise exception 'Configuration de roue inexistante';
  end if;

  select * into v_wallet
  from public.wallets
  where user_id=auth.uid() and wallet_type=p_wheel
  for update;
  if not found then
    raise exception 'Portefeuille indisponible';
  end if;

  v_local_day := date_trunc('day', now() at time zone v_config.timezone);
  v_day_start := v_local_day at time zone v_config.timezone;
  v_day_end := (v_local_day + interval '1 day') at time zone v_config.timezone;

  select count(*) into v_today
  from public.wheel_spins
  where user_id=auth.uid()
    and wheel_type=p_wheel
    and created_at >= v_day_start
    and created_at < v_day_end;
  if v_today >= v_config.daily_limit then
    raise exception 'Limite quotidienne atteinte';
  end if;

  if (
    select coalesce(sum(probability),0)
    from public.wheel_rewards
    where wheel_type=p_wheel and active
  ) <> 100 then
    raise exception 'Les probabilités doivent totaliser 100';
  end if;

  v_roll := random()*100;
  for v_candidate in
    select * from public.wheel_rewards
    where wheel_type=p_wheel and active
    order by id
  loop
    v_cumulative := v_cumulative + v_candidate.probability;
    if v_roll < v_cumulative then
      v_reward := v_candidate;
      exit;
    end if;
  end loop;
  if v_reward.id is null then
    raise exception 'Aucune récompense configurée';
  end if;

  insert into public.wheel_spins(user_id,wheel_type,reward_id,amount)
  values(auth.uid(),p_wheel,v_reward.id,v_reward.amount);

  if v_reward.amount > 0 and p_wheel='FREE' then
    perform public.credit_free(
      auth.uid(),
      v_reward.amount,
      'WHEEL_FREE',
      'wheel-free-'||gen_random_uuid(),
      jsonb_build_object('reward_id',v_reward.id)
    );
  elsif v_reward.amount > 0 then
    update public.wallets
    set balance=balance+v_reward.amount,updated_at=now()
    where id=v_wallet.id;
    insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference)
    values(
      auth.uid(),
      'POKER',
      'WHEEL_POKER',
      v_reward.amount,
      v_wallet.balance+v_reward.amount,
      'wheel-poker-'||gen_random_uuid()
    );
  end if;

  return jsonb_build_object('wheel',p_wheel,'reward',v_reward.name,'amount',v_reward.amount);
end
$$;

create or replace function public.owner_review_mission(
  p_completion uuid,
  p_decision text,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_completion public.mission_completions%rowtype;
begin
  if not public.is_owner() then
    raise exception 'Accès réservé au propriétaire';
  end if;
  if p_decision is null or p_decision not in ('APPROVED','REJECTED') then
    raise exception 'Décision invalide';
  end if;
  if length(trim(coalesce(p_reason,''))) < 5 or length(trim(p_reason)) > 500 then
    raise exception 'Le motif doit contenir entre 5 et 500 caractères';
  end if;

  select * into v_completion
  from public.mission_completions
  where id=p_completion
  for update;
  if not found then
    raise exception 'Demande de mission introuvable';
  end if;
  if v_completion.status <> 'PENDING' then
    raise exception 'Cette demande a déjà été traitée';
  end if;

  if p_decision='APPROVED' then
    perform public.approve_mission(p_completion);
  else
    update public.mission_completions
    set status='REJECTED'
    where id=p_completion;
  end if;

  insert into public.admin_logs(actor_id,action,target_type,target_id,changes)
  values(
    auth.uid(),
    case when p_decision='APPROVED' then 'APPROVE_MISSION' else 'REJECT_MISSION' end,
    'mission_completions',
    p_completion::text,
    jsonb_build_object(
      'user_id',v_completion.user_id,
      'mission_id',v_completion.mission_id,
      'reason',trim(p_reason)
    )
  );
end
$$;

revoke all on function public.owner_review_mission(uuid,text,text) from public, anon;
grant execute on function public.owner_review_mission(uuid,text,text) to authenticated;
