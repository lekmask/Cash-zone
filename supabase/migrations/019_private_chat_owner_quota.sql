-- Align private-chat quota authorization with the server-side OWNER role check.
-- This removes the obsolete hard-coded email allowlist without changing user data.
create or replace function public.consume_private_chat_quota()
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or not exists (
    select 1
    from public.profiles as p
    where p.id = v_user_id
      and p.role = 'OWNER'
  ) then
    raise exception 'Accès réservé au compte OWNER';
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
