-- Remove SELECT policies that duplicate an existing OWNER ALL policy.
-- Access semantics are unchanged: the ALL policy still grants SELECT to the
-- same AAL2-verified OWNER and all write checks remain untouched.

begin;
drop policy if exists "owner read admin logs" on public.admin_logs;
drop policy if exists "owner own bonuses" on public.owner_bonuses;
drop policy if exists "owner read poker provider" on public.poker_provider_settings;
commit;
