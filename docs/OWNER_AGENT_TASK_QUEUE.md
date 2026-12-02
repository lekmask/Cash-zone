# OWNER task queue and resource coordination — migration proposal

This migration is additive and is intended for review only. It has **not** been applied to Supabase.

## Existing foundation inspected
- `public.owner_agent_tasks` already exists.
- Its RLS is enabled.
- Its existing policy restricts authenticated access to the OWNER's own rows using `is_owner()` and `auth.uid()`.
- Existing columns include owner, title, prompt, category, status, result and timestamps.

## Additions
- Stable task key, assigned specialist, priority and dependency UUIDs.
- Versioned input contract, structured output, error code and retry counters.
- Worker lease metadata and lifecycle timestamps.
- `owner_agent_resource_locks`: one expiring lease per OWNER/resource key, linked to a task.
- Lock table access is revoked from anon/authenticated and granted to service_role only.

## Coordination contract
1. Coordinator creates task records with stable task keys.
2. A worker may claim only tasks whose dependencies have passed their required checkpoint.
3. Before editing a resource, worker must acquire a lease for its canonical resource key.
4. Lease acquisition/renewal/release must be implemented as atomic server-side operations; never perform a read-then-write lock in the browser.
5. Expired leases are recoverable; retries are bounded by max_attempts.
6. QA verifies the result and checkpoint before dependent tasks are unblocked.
7. OWNER approval remains mandatory for migrations, IAM, secrets, financial data, deletions and production release.

## Not included in this migration
- No automatic task claiming RPC or worker.
- No agent file writes or cloud mutations.
- No changes to wallets, balances, transactions, withdrawals, poker or user data.
- No deployment and no live migration execution.

## Required follow-up before activation
- Implement atomic claim/lease RPCs in a separately reviewed migration.
- Add a server-side worker with narrowly scoped credentials and idempotency.
- Add integration tests for concurrent claims, expired leases, dependency cycles, owner isolation and service-role boundaries.
- Add a kill switch and audit events.
