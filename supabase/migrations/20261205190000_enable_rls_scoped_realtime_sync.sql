-- Publish only user-scoped, RLS-protected records needed for multi-device sync.
-- No business rows, wallet balances, or transaction history are modified.
-- Realtime still applies each table's RLS policy to authenticated subscribers.

do $$
declare
  v_table text;
begin
  if not exists (
    select 1 from pg_catalog.pg_publication
    where pubname = 'supabase_realtime'
  ) then
    raise exception 'Publication supabase_realtime is missing';
  end if;

  foreach v_table in array array[
    'profiles',
    'wallets',
    'transactions',
    'mission_completions',
    'referrals',
    'referral_commissions',
    'withdrawals',
    'gift_orders',
    'owner_agent_tasks'
  ]
  loop
    if pg_catalog.to_regclass('public.' || v_table) is null then
      raise exception 'Required sync table public.% is missing', v_table;
    end if;

    if not exists (
      select 1
      from pg_catalog.pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = v_table
    ) then
      execute pg_catalog.format(
        'alter publication supabase_realtime add table public.%I',
        v_table
      );
    end if;
  end loop;
end
$$;
