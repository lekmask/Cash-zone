create table if not exists public.private_chat_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  request_count smallint not null default 0 check (request_count between 0 and 30),
  primary key (user_id, usage_date)
);

alter table public.private_chat_usage enable row level security;
revoke all on table public.private_chat_usage from public, anon, authenticated;

create or replace function public.consume_private_chat_quota()
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or lower(coalesce(auth.jwt()->>'email', '')) <> 'krs93bangbang@gmail.com' then
    raise exception 'Accès réservé au compte autorisé';
  end if;

  insert into public.private_chat_usage(user_id, usage_date, request_count)
  values (v_user_id, (now() at time zone 'UTC')::date, 1)
  on conflict (user_id, usage_date)
  do update
    set request_count = public.private_chat_usage.request_count + 1
    where public.private_chat_usage.request_count < 30;

  return found;
end
$$;

revoke all on function public.consume_private_chat_quota() from public, anon;
grant execute on function public.consume_private_chat_quota() to authenticated;
