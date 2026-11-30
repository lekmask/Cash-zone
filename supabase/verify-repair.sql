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
