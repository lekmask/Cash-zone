-- Require a signed-in Supabase user before any poker table entrypoint runs.
-- Keep all object references schema-qualified and pin the SECURITY DEFINER search path.
create or replace function public.join_poker_table(p_table uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_table public.poker_tables%rowtype;
  v_profile public.profiles%rowtype;
  v_compliance public.compliance_settings%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise';
  end if;

  select * into v_table
  from public.poker_tables
  where id = p_table and active;

  if v_table.id is null then
    raise exception 'Table indisponible';
  end if;

  if v_table.mode = 'FREE' then
    return v_table.id;
  end if;

  select * into v_profile
  from public.profiles
  where id = auth.uid();

  if v_profile.id is null or v_profile.country_code is null then
    raise exception 'Juridiction utilisateur non définie';
  end if;

  select * into v_compliance
  from public.compliance_settings
  where jurisdiction_code = v_profile.country_code;

  if v_compliance.jurisdiction_code is null
     or coalesce(v_compliance.real_money_poker_enabled, false) = false
     or v_compliance.legal_review_required = true
     or v_table.real_money_authorized = false then
    raise exception 'Poker réel non autorisé dans cette juridiction';
  end if;

  if coalesce(v_compliance.age_verification_required, false)
     and coalesce(v_profile.age_verified, false) = false then
    raise exception 'Vérification d’âge requise';
  end if;

  if coalesce(v_compliance.kyc_required, false)
     and coalesce(v_profile.kyc_verified, false) = false then
    raise exception 'Vérification d’identité requise';
  end if;

  return v_table.id;
end
$function$;

create or replace function public.open_free_poker_session(p_table uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_table public.poker_tables%rowtype;
  v_provider public.poker_provider_settings%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise';
  end if;

  select * into v_table
  from public.poker_tables
  where id = p_table and active;

  if v_table.id is null then
    raise exception 'Table indisponible';
  end if;

  if v_table.mode <> 'FREE' then
    raise exception 'Cette fonction ouvre uniquement une table gratuite';
  end if;

  select * into v_provider
  from public.poker_provider_settings
  where id = 'default';

  if v_provider.provider_name = 'not_configured'
     or coalesce(v_provider.free_play_enabled, false) = false then
    raise exception 'Prestataire whitelabel gratuit non configuré';
  end if;

  return v_table.id;
end
$function$;

revoke all on function public.join_poker_table(uuid) from public, anon;
grant execute on function public.join_poker_table(uuid) to authenticated, service_role;

revoke all on function public.open_free_poker_session(uuid) from public, anon;
grant execute on function public.open_free_poker_session(uuid) to authenticated, service_role;
