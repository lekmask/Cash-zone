create table if not exists public.poker_provider_settings (
  id text primary key,
  provider_name text not null default 'not_configured',
  environment text not null default 'sandbox'
    check (environment in ('sandbox','production')),
  api_base_url text,
  real_money_enabled boolean not null default false,
  free_play_enabled boolean not null default true,
  kyc_enabled boolean not null default false,
  wallet_enabled boolean not null default false,
  configuration jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

insert into public.poker_provider_settings(
  id,
  provider_name,
  environment,
  real_money_enabled,
  free_play_enabled
) values ('default','not_configured','sandbox',false,true)
on conflict (id) do update
set real_money_enabled=false,
    free_play_enabled=true,
    updated_at=now();

alter table public.poker_provider_settings enable row level security;

create policy "privileged read poker provider" on public.poker_provider_settings
for select using (public.is_privileged());

create policy "privileged manage poker provider" on public.poker_provider_settings
for all using (public.is_privileged()) with check (public.is_privileged());

create or replace function public.open_free_poker_session(p_table uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_table public.poker_tables%rowtype;
  v_provider public.poker_provider_settings%rowtype;
begin
  select * into v_table
  from public.poker_tables
  where id=p_table and active;

  if v_table.id is null then
    raise exception 'Table indisponible';
  end if;
  if v_table.mode<> 'FREE' then
    raise exception 'Cette fonction ouvre uniquement une table gratuite';
  end if;

  select * into v_provider
  from public.poker_provider_settings
  where id='default';

  if v_provider.provider_name='not_configured'
     or coalesce(v_provider.free_play_enabled,false)=false then
    raise exception 'Prestataire whitelabel gratuit non configuré';
  end if;

  return v_table.id;
end $$;
