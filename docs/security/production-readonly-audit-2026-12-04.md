# Supabase production read-only security review — 2026-12-04

## Scope and safety

This review used read-only SQL and Supabase project diagnostics against the configured production project. No SQL writes, migrations, wallet changes, role changes, or Edge Function deployments were performed.

This is a focused review, not a complete penetration test or legal opinion.

## Findings

### 1. SECURITY DEFINER execute grants

Supabase diagnostics reported 32 SECURITY DEFINER functions executable by the authenticated role. The catalog review showed the inspected functions were granted to `authenticated`, `postgres`, and/or `service_role`; no PUBLIC execute grant appeared in the returned function inventory.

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

These checks reduce the risk suggested by the generic scanner warning, but every remaining function and its table policies still requires review before treating the finding as fully closed.

### 2. Authentication password protection

Supabase diagnostics report leaked-password protection disabled. This is an Auth configuration item; the available project/database connector does not expose a safe Auth settings update operation. It must be enabled in the Supabase Auth dashboard when an authorized operator can access that setting.

### 3. Permissive RLS policies and performance advisories

Diagnostics also report:
- 17 cases of multiple permissive policies;
- 7 unindexed foreign keys;
- 17 unused indexes;
- 16 RLS-enabled tables without policies (including AI permission-related tables).

These are not all vulnerabilities by themselves. Policies must be evaluated as a combined OR set, and tables without policies may intentionally be service-role-only. Do not remove policies or indexes automatically without inspecting each table's intended access pattern and query workload.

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
4. Only then schedule the additive memory migrations and deploy the memory Edge Functions with feature flags off.
5. Keep real-money poker disabled for France until legal review and licensed partner integration are complete.

## Explicit non-actions

No production rows, wallet balances, transactions, user roles, compliance flags, RLS policies, database functions, migrations, or secrets were changed during this review.
