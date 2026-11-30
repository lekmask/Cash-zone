-- Vérification après exécution de reparation-supabase.sql
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in (
    'profiles',
    'wallets',
    'transactions',
    'missions',
    'mission_completions',
    'withdrawals',
    'owner_agent_tasks',
    'prediction_agent_usage',
    'private_chat_usage'
  )
order by table_name;

select routine_name
from information_schema.routines
where routine_schema = 'public'
  and routine_name in (
    'is_owner',
    'is_privileged',
    'submit_mission',
    'spin_wheel',
    'convert_free_to_poker',
    'request_withdrawal',
    'purchase_gift_card',
    'play_demo_slots',
    'owner_list_users',
    'owner_save_mission',
    'consume_prediction_agent_quota',
    'consume_private_chat_quota'
  )
order by routine_name;

select
  exists (
    select 1
    from information_schema.tables
    where table_schema = 'public' and table_name = 'missions'
  ) as missions_table_present,
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'submit_mission'
  ) as submit_mission_present;

select
  has_schema_privilege('anon', 'public', 'USAGE') as anon_can_use_public_schema,
  has_table_privilege('anon', 'public.missions', 'SELECT') as anon_can_read_missions,
  has_table_privilege('authenticated', 'public.wallets', 'SELECT') as authenticated_can_read_wallets,
  has_column_privilege('authenticated', 'public.profiles', 'display_name', 'UPDATE') as authenticated_can_update_display_name,
  has_table_privilege('authenticated', 'public.owner_agent_tasks', 'INSERT') as authenticated_can_submit_owner_task;
