# P0 OWNER security counter-audit — 2026-12-06

## Scope and safety

This branch is based on the isolated migration-reconciliation candidate head
`b90c1e4f001d1f602058fe3fcd997604c1bd5126`. It does not target `main` and
does not apply SQL to the hosted Supabase project.

Production inspection used read-only catalog/function queries only. No schema,
row, wallet, transaction, grant, secret, Edge Function, or deployment mutation
was performed. Freeze issue #268 remains OPEN and binding.

## Findings confirmed against the current hosted database

### P0 — OWNER AAL2 coverage is not yet applied

- `public.is_owner_aal2()` exists and checks a non-null `auth.uid()`, JWT
  `aal = aal2`, OWNER role, and membership in `owner_account_members`.
- All 16 targeted SECURITY DEFINER RPCs inspected still call legacy
  `is_owner()` or `is_privileged()`; they do not call the AAL2 helper.
- 20 public RLS policies still contain the legacy helpers. The current policy
  expressions are deparsed as unqualified function names, so the proposed
  migration's text replacement matches the observed live expressions.
- The candidate migration
  `20261204170000_owner_rpc_require_aal2.sql` upgrades the 16 RPCs and the
  matching public policies. The existing `owner_rpc_aal2.sql` tests helper
  behavior and RPCs, but does not assert that the full RLS policy set was
  rewritten. The supplemental test added in this branch closes that structural
  coverage gap; it does not replace manual MFA/browser acceptance.

### P0 — lease duration NULL bypass

- The live `owner_agent_acquire_resource_lock` and
  `owner_agent_heartbeat_task` definitions check the 15–300 range but do not
  explicitly reject NULL. SQL three-valued logic means
  `NULL NOT BETWEEN 15 AND 300` is NULL, not TRUE, so this validation branch
  can be bypassed.
- Candidate migration
  `20261205210000_harden_owner_agent_lease_nulls.sql` adds explicit
  `p_lease_seconds IS NULL` checks to both RPCs and keeps worker RPC execution
  restricted to `service_role`.
- Existing lease tests assert the new source contains the NULL checks, but do
  not invoke both functions with NULL and boundary values. A follow-up runtime
  fixture test is still required before acceptance.

### P0 — missing POKER destination wallet

- The live `convert_free_to_poker(numeric)` locks and validates the FREE
  wallet, but does not check whether the POKER wallet row exists before the
  debit/update sequence.
- Candidate migration
  `20261205270000_guard_missing_poker_wallet.sql` locks both wallet rows and
  raises before either balance update when POKER is missing. PostgreSQL
  transaction rollback protects the debit if the function raises.
- Existing wallet tests are structural; a disposable runtime test must prove
  the missing-wallet path leaves FREE balance and transaction count unchanged.

### P0 — frozen registry boundary

- Production already has RLS on the frozen registry tables and the current
  permission checks deny direct runtime writes through the protected API
  surfaces (verified in the preceding reconciliation audit).
- The manifest reconciliation function is not present in production; it is a
  pending local migration, not a production capability.
- The candidate branch version revokes API-role execution on the reconciliation
  function. Its existing pgTAP test uses disposable OWNER/non-OWNER fixtures,
  checks runtime roles are denied, and checks idempotent six-role/60-grant
  reconciliation. The supplemental test adds an explicit API-role ACL guard.
- Do not apply this migration while freeze #268 is open: it creates registry
  entries, links, and grants, even though the roles are CONFIGURED and
  consultative.

## Candidate corrections and test work

Existing candidate migrations are retained rather than duplicated:

1. `20261204170000_owner_rpc_require_aal2.sql`
2. `20261205210000_harden_owner_agent_lease_nulls.sql`
3. `20261205270000_guard_missing_poker_wallet.sql`
4. `20261205280000_reconcile_agent_manifest_registry.sql`

Added `supabase/tests/p0_owner_security_regressions.sql` with nine
supplemental pgTAP assertions for the 16 RPCs, RLS policy conversion, lease
NULL guards/ACLs, wallet guard ordering, and frozen registry ACL.

## Additional review item — monetary precision (not yet P0)

The candidate wallet function assigns `p_free / 2` to `numeric(20,6)`.
For odd micro-unit amounts, PostgreSQL rounds the half-unit result to six
decimals. The business rule for rounding (reject odd micro-units, round down,
or accept nearest) is not specified. Do not silently change financial behavior;
resolve the conversion rule and add exact-value tests before approval.

## Verification status

- Read-only production catalog inspection: completed.
- Candidate migration source review: completed.
- Supplemental pgTAP file: prepared, not yet executed.
- Disposable full migration replay: previously passed on PR #337 (73 SQL files,
  17 test files, 191 assertions); that prior result predates this new test file.
- New test execution: pending CI on this branch.
- Runtime MFA/browser and physical iPhone SE/iPhone 13 checks: not performed.
- Production migration, merge, deployment, and wallet changes: none.

## Release gate

Keep all four candidate migrations isolated. Require successful disposable
replay, all pgTAP assertions, explicit runtime negative/positive tests, Supabase
security review, restorable backup, and explicit OWNER approval before any
production action. Issue #268 remains the controlling freeze.
