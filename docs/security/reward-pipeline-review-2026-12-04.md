# Supabase reward pipeline review — 2026-12-04

## Scope

Read-only review of the production PostgreSQL definitions and GitHub source references. No production data, balances, roles, secrets, or functions were modified.

## Confirmed secure patterns

- `apply_ayet_reward` is restricted to `service_role`, validates source and callback type, deduplicates provider transaction IDs, locks the user's FREE wallet, and records the actual wallet delta. Chargebacks cannot create a positive credit.
- `owner_review_mission` checks `public.is_owner()`, which in production verifies OWNER membership and JWT AAL2, validates the decision/reason, locks a pending submission, and logs the decision.
- `owner_adjust_wallet` requires OWNER/AAL2, blocks self-adjustment and protected accounts, validates amount/reason, locks the target wallet, prevents negative balances, and records an admin log.
- `verify_ad_view`, `record_owner_bonus`, and `record_referral_commission` are not executable by `anon` or `authenticated`; their ACL is backend-only.

## Reward pipeline gaps — not yet production-ready

### 1. Owner and referral commission callers are not demonstrated

The production definitions of `record_owner_bonus` and `record_referral_commission` are present, but repository search found no active caller in application/Edge Function code. Existing technical review notes also flag this gap.

- `record_owner_bonus` computes 30% of the supplied gross amount, but the code does not establish that the caller's amount represents verified gross platform revenue.
- `record_referral_commission` checks `is_privileged()` (OWNER/AAL2) inside the function while its EXECUTE grant is restricted to `service_role`. No verified backend call path that safely preserves the OWNER identity was found.
- Do not solve this by granting either function to ordinary authenticated clients. A secure backend design must authenticate the OWNER/AAL2 approval context, validate a trusted partner/provider revenue event, enforce idempotency, and only then post the commission.
- Do not count user reward credits as platform gross revenue. The source of truth must be an actual reconciled revenue event, with a unique external transaction/reference and explicit accounting semantics.

### 2. Ad-view reward verification is not wired

`verify_ad_view(view_token, advertisement_id)` requires `auth.uid()` to match the row's user, but its EXECUTE grant is backend-only. No active caller was found in the repository search. A future backend endpoint must validate the signed view/session against the authenticated user and trusted ad completion callback before invoking the credit path. Never expose `credit_free` or this verification RPC directly to clients.

### 3. Mission approval path

The public-facing OWNER review RPC is `owner_review_mission`, which is OWNER/AAL2-gated. It calls the internal `approve_mission` function, which is intentionally not directly executable by clients. Preserve that boundary.

## Safe next steps

1. Trace the exact deployed Edge Function / client paths for AYET, ad views, mission review, and commissions.
2. Define the authoritative revenue event and partner callback signature before implementing commissions.
3. Add integration tests for duplicate callbacks, invalid signatures, cross-user attempts, chargebacks, missing wallets, and concurrent replay.
4. Implement commission posting only behind a backend-only, verified event path with OWNER approval where required.
5. Keep real-money poker disabled for France; do not alter production wallet data as a test.

## Explicit non-actions

No production rows, wallet balances, transactions, policies, grants, database functions, migrations, Edge Functions, or secrets were changed.
