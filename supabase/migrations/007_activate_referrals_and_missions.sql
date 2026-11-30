create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_referrer uuid;
begin
  select id into v_referrer
  from public.profiles
  where referral_code=trim(coalesce(new.raw_user_meta_data->>'referral_code',''))
    and id<>new.id;

  insert into public.profiles(id,display_name,referred_by)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name','Utilisateur'),
    v_referrer
  )
  on conflict (id) do nothing;

  insert into public.wallets(user_id,wallet_type,balance)
  select new.id, t, 0
  from (values ('FREE'),('POKER'),('REWARD')) v(t)
  on conflict do nothing;

  if v_referrer is not null then
    insert into public.referrals(referrer_id,referred_id)
    values(v_referrer,new.id)
    on conflict (referred_id) do nothing;
  end if;

  return new;
end $$;

create or replace function public.submit_mission(p_mission uuid,p_evidence jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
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
end $$;
