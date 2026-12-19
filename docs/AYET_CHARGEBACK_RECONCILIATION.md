# AYET chargeback reconciliation and release gate

## Current production observation (read-only audit, 6 December 2026)

- The production table `public.ayet_reward_events` has a primary key on `transaction_id` only, while it stores `callback_type` separately.
- The deployed `apply_ayet_reward` function uses `ON CONFLICT (transaction_id) DO NOTHING`. A chargeback reusing the original conversion transaction ID is therefore treated as a duplicate and does not reach wallet accounting.
- The historical function clamps the FREE balance at zero. If a chargeback exceeds the available balance, the uncovered amount is not retained as debt.
- The current production migration history does not contain `20261206010000_ayet_chargeback_idempotency`. No production schema or wallet was changed during this audit.

## What the additive migration does

- Changes the event key to `(transaction_id, callback_type)` so conversion and chargeback callbacks are independently idempotent.
- Binds a new chargeback to the original conversion's user, source and amount.
- Resolves ayeT-Studios reversal IDs prefixed with `r-` to the original conversion while retaining the provider reversal ID as its independent idempotency key.
- Keeps FREE balances non-negative and stores any uncovered reversal in `recovery_due`.
- Applies future rewards to the oldest outstanding chargeback debt before making the remainder spendable.
- Backfills debt for historical chargeback rows that were stored by the old implementation, using `abs(amount) - abs(wallet_delta)`.

## Important historical limitation

A chargeback that collided with the old `transaction_id` primary key was never inserted into `ayet_reward_events`. No SQL migration can reconstruct that missing callback from the ledger alone. Before a production migration, the OWNER must export the AYET provider's transaction/reversal report, reconcile missing chargebacks against credited transactions, and prepare a reviewed, auditable adjustment plan. Do not infer missing reversals or directly edit wallets.

## Release gates

1. Full local Supabase migration replay and pgTAP assertions pass on a disposable database.
2. Synthetic tests cover normal conversion, duplicate conversion, an `r-`-prefixed reversal ID, duplicate chargeback, insufficient wallet balance, debt recovery from future rewards, wrong-user and wrong-amount rejection.
3. Production migration requires an explicit OWNER release approval, verified backup and provider-side reconciliation of missing historical reversals.
4. No production migration, Edge Function deployment or wallet adjustment is part of this PR.


## Provider contract evidence

The published ayeT-Studios Publisher API documentation states that chargebacks arrive as conversion callbacks with `callback_type=chargeback`, `is_chargeback=1`, negative amounts, and `{transaction_id}` prefixed with `r-`. Source: https://www.ayetstudios.com/openapi/publisher-doc. The published contract is confirmed; the live placement configuration and historical reversal reconciliation still require an account-side check.
