-- Harden public Data API privileges without changing application data.
-- Financial ledgers remain writable only through their existing SECURITY DEFINER RPCs.

BEGIN;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
ON ALL TABLES IN SCHEMA public
FROM anon;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE
ON TABLE
  public.wallets,
  public.transactions,
  public.withdrawals,
  public.wheel_spins,
  public.mission_completions,
  public.gift_orders,
  public.poker_transactions,
  public.referrals,
  public.referral_commissions,
  public.ad_views,
  public.admin_logs,
  public.owner_bonuses,
  public.partner_revenues
FROM authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM anon, authenticated;

COMMIT;
