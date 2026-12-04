-- CASH ZONE performance: add indexes to unindexed foreign-key columns.
-- All statements are additive and idempotent. No rows or business values are changed.
-- owner_agent_tasks(owner_id) is covered by owner_agent_tasks_queue_idx in the task-lease migration.

create index if not exists idx_ad_views_advertisement_id_fk
  on public.ad_views(advertisement_id);
create index if not exists idx_ad_views_user_id_fk
  on public.ad_views(user_id);
create index if not exists idx_admin_logs_actor_id_fk
  on public.admin_logs(actor_id);
create index if not exists idx_ayet_reward_events_user_id_fk
  on public.ayet_reward_events(user_id);
create index if not exists idx_compliance_settings_updated_by_fk
  on public.compliance_settings(updated_by);
create index if not exists idx_gift_cards_catalog_id_fk
  on public.gift_cards(catalog_id);
create index if not exists idx_gift_orders_gift_card_id_fk
  on public.gift_orders(gift_card_id);
create index if not exists idx_gift_orders_user_id_fk
  on public.gift_orders(user_id);
create index if not exists idx_mission_completions_mission_id_fk
  on public.mission_completions(mission_id);
create index if not exists idx_notifications_user_id_fk
  on public.notifications(user_id);
create index if not exists idx_owner_bonuses_owner_id_fk
  on public.owner_bonuses(owner_id);
create index if not exists idx_poker_games_table_id_fk
  on public.poker_games(table_id);
create index if not exists idx_poker_players_user_id_fk
  on public.poker_players(user_id);
create index if not exists idx_poker_provider_settings_updated_by_fk
  on public.poker_provider_settings(updated_by);
create index if not exists idx_poker_transactions_user_id_fk
  on public.poker_transactions(user_id);
create index if not exists idx_profiles_referred_by_fk
  on public.profiles(referred_by);
create index if not exists idx_referral_commissions_referred_id_fk
  on public.referral_commissions(referred_id);
create index if not exists idx_referral_commissions_referrer_id_fk
  on public.referral_commissions(referrer_id);
create index if not exists idx_referrals_referrer_id_fk
  on public.referrals(referrer_id);
create index if not exists idx_transactions_user_id_fk
  on public.transactions(user_id);
create index if not exists idx_wheel_configurations_updated_by_fk
  on public.wheel_configurations(updated_by);
create index if not exists idx_wheel_spins_reward_id_fk
  on public.wheel_spins(reward_id);
create index if not exists idx_withdrawals_user_id_fk
  on public.withdrawals(user_id);
