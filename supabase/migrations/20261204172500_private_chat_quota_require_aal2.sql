-- Require the canonical OWNER identity and a verified AAL2 session
-- before consuming the private-chat quota. This mirrors the Edge Function
-- authorization and prevents direct authenticated RPC calls from draining it.
-- No wallet, balance, transaction, or user data is modified by this migration.

create or replace function public.consume_private_chat_quota()
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or not public.is_owner_aal2() then
    raise exception 'Accès réservé au compte OWNER avec authentification renforcée';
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
