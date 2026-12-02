-- Read-only assertion for the additive foreign-key index migration.
-- Run after migrations in a disposable local/staging database.

begin;

do $test$
declare
  v_missing text;
begin
  select string_agg(expected.index_name, ', ' order by expected.index_name)
  into v_missing
  from (values
    ('idx_ad_views_advertisement_id_fk'),
    ('idx_ad_views_user_id_fk'),
    ('idx_admin_logs_actor_id_fk'),
    ('idx_ayet_reward_events_user_id_fk'),
    ('idx_compliance_settings_updated_by_fk'),
    ('idx_gift_cards_catalog_id_fk'),
    ('idx_gift_orders_gift_card_id_fk'),
    ('idx_gift_orders_user_id_fk'),
    ('idx_mission_completions_mission_id_fk'),
    ('idx_notifications_user_id_fk'),
    ('owner_agent_tasks_queue_idx'),
    ('idx_owner_bonuses_owner_id_fk'),
    ('idx_poker_games_table_id_fk'),
    ('idx_poker_players_user_id_fk'),
    ('idx_poker_provider_settings_updated_by_fk'),
    ('idx_poker_transactions_user_id_fk'),
    ('idx_profiles_referred_by_fk'),
    ('idx_referral_commissions_referred_id_fk'),
    ('idx_referral_commissions_referrer_id_fk'),
    ('idx_referrals_referrer_id_fk'),
    ('idx_transactions_user_id_fk'),
    ('idx_wheel_configurations_updated_by_fk'),
    ('idx_wheel_spins_reward_id_fk'),
    ('idx_withdrawals_user_id_fk')
  ) as expected(index_name)
  where not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = expected.index_name
  );

  if v_missing is not null then
    raise exception 'Missing expected foreign-key indexes: %', v_missing;
  end if;
end
$test$;

rollback;
