alter table public.profiles
  add column if not exists country_code text,
  add column if not exists age_verified boolean not null default false,
  add column if not exists kyc_verified boolean not null default false;

alter table public.compliance_settings
  drop constraint if exists compliance_settings_jurisdiction_check;

alter table public.compliance_settings
  alter column jurisdiction_code set not null,
  alter column real_money_poker_enabled set default false,
  alter column legal_review_required set default true,
  alter column age_verification_required set default true,
  alter column kyc_required set default true;

insert into public.compliance_settings(
  jurisdiction_code,
  jurisdiction_name,
  real_money_poker_enabled,
  withdrawal_currency,
  legal_review_required,
  age_verification_required,
  kyc_required
) values ('FR','France',false,'EUR',true,true,true)
on conflict (jurisdiction_code) do update
set jurisdiction_name=excluded.jurisdiction_name,
    real_money_poker_enabled=false,
    legal_review_required=true,
    age_verification_required=true,
    kyc_required=true,
    updated_at=now();

create or replace function public.join_poker_table(p_table uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_table public.poker_tables%rowtype;
  v_profile public.profiles%rowtype;
  v_compliance public.compliance_settings%rowtype;
begin
  select * into v_table
  from public.poker_tables
  where id=p_table and active;

  if v_table.id is null then
    raise exception 'Table indisponible';
  end if;

  if v_table.mode='FREE' then
    return v_table.id;
  end if;

  select * into v_profile
  from public.profiles
  where id=auth.uid();

  if v_profile.country_code is null then
    raise exception 'Juridiction utilisateur non définie';
  end if;

  select * into v_compliance
  from public.compliance_settings
  where jurisdiction_code=v_profile.country_code;

  if v_compliance.jurisdiction_code is null then
    raise exception 'Poker réel non autorisé dans cette juridiction';
  end if;

  if coalesce(v_compliance.real_money_poker_enabled,false)=false
     or v_compliance.legal_review_required=true
     or v_table.real_money_authorized=false then
    raise exception 'Poker réel non autorisé dans cette juridiction';
  end if;

  if coalesce(v_compliance.age_verification_required,false)
     and coalesce(v_profile.age_verified,false)=false then
    raise exception 'Vérification d’âge requise';
  end if;

  if coalesce(v_compliance.kyc_required,false)
     and coalesce(v_profile.kyc_verified,false)=false then
    raise exception 'Vérification d’identité requise';
  end if;

  return v_table.id;
end $$;

create or replace function public.set_user_jurisdiction(p_user uuid,p_country_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_privileged() then
    raise exception 'Modification de juridiction réservée à l’administration';
  end if;
  if p_country_code is null or length(trim(p_country_code))<>2 then
    raise exception 'Code pays ISO 3166-1 alpha-2 invalide';
  end if;

  update public.profiles
  set country_code=upper(trim(p_country_code)),
      updated_at=now()
  where id=p_user;
end $$;
