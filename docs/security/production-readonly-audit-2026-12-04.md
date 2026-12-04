# Supabase production read-only security review — 2026-12-04

## Scope and safety

This review used read-only SQL and Supabase project diagnostics against the configured production project. No SQL writes, migrations, wallet changes, role changes, or Edge Function deployments were performed.

This is a focused review, not a complete penetration test or legal opinion.

## Findings

### 1. SECURITY DEFINER execute grants

Supabase diagnostics reported 32 SECURITY DEFINER functions executable by the authenticated role. A fresh catalog privilege check enumerated 48 SECURITY DEFINER functions: 0 executable by `anon`, 32 executable by `authenticated`, and 48 executable by `service_role`. This is a useful confirmation that anonymous callers cannot directly execute these functions; the authenticated grants still require internal authorization checks. The review did not identify an `anon` execution grant.

A focused source review inspected mailbox operations, quota functions, OWNER administration functions, gift-card purchase, withdrawals, wheel spins, mission submission, poker table joining, and demo slots.

Observed authorization patterns:
- OWNER administration functions reviewed call `public.is_owner()` before changing administrative data.
- `is_owner()` checks membership, OWNER role, and JWT AAL2.
- `cashzone_mark_message_read` restricts updates to rows whose `recipient_id = auth.uid()`.
- `cashzone_send_message` derives the sender from `auth.uid()`, rejects self-messaging, and resolves recipients by mailbox handle.
- `purchase_gift_card` derives the wallet owner from `auth.uid()`, locks the card/catalog/wallet, validates availability and balance, then records the order and transaction.
- `request_withdrawal` derives the user from `auth.uid()`, checks jurisdiction/compliance and debits only that user's REWARD wallet.
- `spin_wheel` derives the user from `auth.uid()`, locks that user's wallet, enforces configured daily limits, and records the result.
- `submit_mission` records submissions only for `auth.uid()`; approval is handled separately by OWNER-protected functions.

Additional reviewed functions: `configure_wheel`, `owner_list_users`, `owner_list_withdrawals`, `owner_review_withdrawal`, `owner_set_user_role`, `owner_set_user_suspended`, and `set_user_jurisdiction` are OWNER-gated. `join_poker_table` checks jurisdiction, legal enablement, table authorization, age, and KYC before real-money mode. `open_free_poker_session` accepts only FREE tables and requires a configured provider with free play enabled. `convert_free_to_poker` moves only the caller's FREE balance to that caller's POKER points wallet at the configured 2:1 ratio. `simulate_poker_deposit` and `play_demo_slots` explicitly mark ledger entries as simulation with `payment_processed=false`; they are not payment processing.

A fresh policy inventory found no duplicate policies with the exact same table, command, and role set. It did identify a redundant `owner_bonuses` SELECT policy alongside an identical owner-only ALL policy; this is a cleanup candidate, not an urgent access-control bypass. Several tables intentionally combine a `public` own-row SELECT policy with an `authenticated` OWNER SELECT policy, which is an OR-composition allowing users to see their own rows and OWNER to inspect all rows. That composition should be retained unless a replacement preserves both paths.

These checks reduce the risk suggested by the generic scanner warning, but every remaining SECURITY DEFINER function and its table policies still requires review before treating the finding as fully closed.

### 2. Authentication password protection

Supabase diagnostics report leaked-password protection disabled. This is an Auth configuration item; the available project/database connector does not expose a safe Auth settings update operation. It must be enabled in the Supabase Auth dashboard when an authorized operator can access that setting.

### 3. Permissive RLS policies and performance advisories

Diagnostics also report:
- 17 cases of multiple permissive policies;
- 7 unindexed foreign keys;
- 17 unused indexes;
- 16 RLS-enabled tables without policies (including AI permission-related tables).

These are not all vulnerabilities by themselves. Policies must be evaluated as a combined OR set. A read-only catalog/grant check of all 16 RLS-enabled tables without policies confirmed that each currently grants table privileges only to `postgres` and `service_role`; no `anon` or `authenticated` table grants were returned. This includes AI permission registries/audits, OWNER agent internals, Telegram account links, and private quota counters. They therefore appear intentionally backend-only, although RLS is not FORCE-enabled and service-role access bypasses RLS by design. Keep service-role credentials strictly server-side. Do not remove policies or indexes automatically without inspecting each table's intended access pattern and query workload.

### 4. Real-money poker remains blocked for France

Production `compliance_settings` currently reports for `FR`:
- `real_money_poker_enabled = false`
- `legal_review_required = true`
- `age_verification_required = true`
- `kyc_required = true`

The production `poker_tables` table currently has no rows. The table's `real_money_authorized` column is NOT NULL and defaults to false. No real-money poker table should be created or enabled unless the required legal/partner approvals and compliance controls have been completed.

### 5. Blomp memory and backups

The production memory tables required by the Blomp memory functions were previously confirmed absent:
- `memory_storage_objects`
- `memory_storage_audit`
- `ai_memory_records`
- `ai_memory_audit`

The corresponding migrations passed disposable local Supabase CI checks, but have not been applied to production. No verified external backup-and-restore cycle has been completed. Keep memory feature flags disabled and do not apply production migrations until a restorable backup exists.

## Safe next actions

1. Enable leaked-password protection in Supabase Auth settings.
2. Complete per-function review of all SECURITY DEFINER functions and per-table RLS policy review.
3. Establish and verify a restorable encrypted database backup, including a staging restore.
4. Review the remaining SECURITY DEFINER functions not covered in this focused pass, plus the 16 RLS-enabled tables with no policies, to confirm they are intentionally service-role-only.
5. Remove the redundant `owner_bonuses` SELECT policy only through a reviewed migration after backup and CI validation.
6. Only then schedule the additive memory migrations and deploy the memory Edge Functions with feature flags off.
7. Keep real-money poker disabled for France until legal review and licensed partner integration are complete.

## Explicit non-actions

No production rows, wallet balances, transactions, user roles, compliance flags, RLS policies, database functions, migrations, or secrets were changed during this review.
