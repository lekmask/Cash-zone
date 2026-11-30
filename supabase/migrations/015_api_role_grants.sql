grant usage on schema public to anon, authenticated;

grant select on table
  public.profiles,
  public.wallets,
  public.transactions,
  public.missions,
  public.mission_completions,
  public.advertisements,
  public.ad_views,
  public.wheel_rewards,
  public.wheel_configurations,
  public.wheel_spins,
  public.referrals,
  public.referral_commissions,
  public.owner_bonuses,
  public.partner_revenues,
  public.compliance_settings,
  public.withdrawals,
  public.gift_catalogs,
  public.gift_cards,
  public.gift_orders,
  public.poker_tables,
  public.poker_games,
  public.poker_players,
  public.poker_transactions,
  public.notifications,
  public.admin_logs,
  public.poker_provider_settings,
  public.owner_agent_tasks
to anon, authenticated;

grant update (display_name) on table public.profiles to authenticated;
grant insert on table public.owner_agent_tasks to authenticated;
