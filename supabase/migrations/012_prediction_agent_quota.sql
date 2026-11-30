create table if not exists public.prediction_agent_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  request_count smallint not null default 0 check (request_count between 0 and 10),
  primary key (user_id, usage_date)
);

alter table public.prediction_agent_usage enable row level security;
revoke all on table public.prediction_agent_usage from public, anon, authenticated;

create or replace function public.consume_prediction_agent_quota()
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentification requise';
  end if;

  insert into public.prediction_agent_usage(user_id, usage_date, request_count)
  values (v_user_id, (now() at time zone 'UTC')::date, 1)
  on conflict (user_id, usage_date)
  do update
    set request_count = public.prediction_agent_usage.request_count + 1
    where public.prediction_agent_usage.request_count < 10;

  return found;
end
$$;

revoke all on function public.consume_prediction_agent_quota() from public, anon;
grant execute on function public.consume_prediction_agent_quota() to authenticated;
