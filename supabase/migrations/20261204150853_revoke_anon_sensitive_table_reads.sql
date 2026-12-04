-- Remove unnecessary anonymous read grants from private user and financial data.
-- Public catalog/config reads remain unchanged.

BEGIN;

REVOKE SELECT
ON TABLE
  public.ad_views,
  public.admin_logs,
  public.gift_orders,
  public.mission_completions,
  public.notifications,
  public.owner_bonuses,
  public.partner_revenues,
  public.poker_players,
  public.poker_provider_settings,
  public.poker_transactions,
  public.referral_commissions,
  public.referrals,
  public.transactions,
  public.wallets,
  public.wheel_spins,
  public.withdrawals
FROM anon;

COMMIT;
