-- User-facing assistant quota. Separate from the OWNER-only private chat.
-- This migration adds quota metadata only; it does not touch wallets or transaction history.

create table if not exists public.user_assistant_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  request_count smallint not null default 0 check (request_count >= 0 and request_count <= 15),
  primary key (user_id, usage_date)
);

alter table public.user_assistant_usage enable row level security;
revoke all on table public.user_assistant_usage from public, anon, authenticated;

create or replace function public.consume_user_assistant_quota()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
begin
  if v_user_id is null then
    raise exception 'Authentification requise';
  end if;

  select p.role::text into v_role
  from public.profiles p
  where p.id = v_user_id;

  if v_role is distinct from 'USER' then
    raise exception 'Accès réservé aux comptes utilisateur';
  end if;

  insert into public.user_assistant_usage(user_id, usage_date, request_count)
  values (v_user_id, (now() at time zone 'UTC')::date, 1)
  on conflict (user_id, usage_date)
  do update
    set request_count = public.user_assistant_usage.request_count + 1
    where public.user_assistant_usage.request_count < 15;

  return found;
end
$$;

revoke all on function public.consume_user_assistant_quota() from public, anon;
grant execute on function public.consume_user_assistant_quota() to authenticated;
