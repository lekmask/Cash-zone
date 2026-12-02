# CASH ZONE — Stateless worker swarm

## Goal
Treat worker invocations as short-lived server-side hands. They have no durable identity, personal memory, local task history, or cross-request state. Each invocation receives an OWNER-authenticated request, checks the architecture inspector, atomically claims one task, runs the existing specialist coordinator, records the result, and exits.

## Elastic dispatch
- `owner-agent-pool` measures the OWNER's REQUESTED queue depth.
- It dispatches `min(8, max(1, ceil(pending / 2)))` parallel worker invocations.
- The database claim function has a hard maximum of eight active tasks per OWNER. The queue's advisory lock and atomic resource locks remain the source of truth.
- Resource conflicts, dependencies, expired leases, retries, and task idempotency remain enforced by the database.
- A busy category must not prevent unrelated categories from progressing.

## Statelessness and memory
Workers retain no memory between requests. The task row is the durable source of truth; only the minimum task context is passed to the specialist agent. Durable decisions, task results, checkpoints, and audit evidence remain server-side and OWNER-scoped. Do not put prompts, outputs, personal data, wallet data, or secrets in worker logs.

## Safety
- All orchestration and model calls are server-side; never expose service-role or model keys to the browser.
- OWNER authentication and the architecture inspection are required before dispatch.
- The pool is bounded at eight to control model spend and database pressure.
- A worker never changes wallet balances, withdrawals, roles, or production infrastructure.
- This change does not deploy functions or apply migrations. The SQL migration must be reviewed and tested in disposable/staging PostgreSQL first.

## Operational limits
This is elastic request fan-out, not an always-on fleet or an unlimited autoscaler. Actual throughput is bounded by Supabase Edge Function concurrency, provider rate limits, database capacity, task resource locks, and the eight-worker ceiling. Add metrics and real multi-worker contention tests before raising the ceiling.
