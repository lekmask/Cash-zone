-- Harden wheel reward selection with cryptographically secure randomness.
-- pgcrypto is already installed in the extensions schema on the existing project.
-- CREATE OR REPLACE preserves the function's existing grants and ownership.
create or replace function public.spin_wheel(p_wheel text)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $function$
declare
  v_config public.wheel_configurations%rowtype;
  v_reward public.wheel_rewards%rowtype;
  v_wallet public.wallets%rowtype;
  v_candidate public.wheel_rewards%rowtype;
  v_local_day timestamp without time zone;
  v_day_start timestamptz;
  v_day_end timestamptz;
  v_today integer;
  v_random_bytes bytea;
  v_random_number bigint;
  v_roll numeric(24,16);
  v_cumulative numeric(24,16) := 0;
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

  -- Convert 32 random bits to a value strictly inside [0, 100).
  -- This avoids PostgreSQL random(), which is not suitable for reward draws.
  v_random_bytes := extensions.gen_random_bytes(4);
  v_random_number :=
      (pg_catalog.get_byte(v_random_bytes, 0)::bigint << 24)
    + (pg_catalog.get_byte(v_random_bytes, 1)::bigint << 16)
    + (pg_catalog.get_byte(v_random_bytes, 2)::bigint << 8)
    +  pg_catalog.get_byte(v_random_bytes, 3)::bigint;
  v_roll := ((v_random_number::numeric + 0.5) * 100) / 4294967296;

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
$function$;
