# CASH ZONE — Capacity Orchestrator & Worker Hierarchy

## Delivery scope

This change adds `supabase/functions/owner-agent-capacity-orchestrator/index.ts` as an OWNER-only, AAL2-protected observer.

**Initial mode is hard-coded to `OBSERVE_ONLY`.** The endpoint accepts only `action: "observe"`. Any attempted transition returns `409 CAPACITY_TRANSITIONS_DISABLED`. It never claims a task, updates a task, extends/releases a lease, activates/suspends an agent, changes a permission, or writes to the database.

## Sources inspected

The implementation reads only these existing tables:

- `ai_agent_registry`: role identity, supervisor, enabled flag and runtime status.
- `ai_agent_assistant_links`: authoritative persisted assistant-to-primary relationships.
- `owner_agent_tasks`: queue state, priority, dependencies, attempt counters and task leases.
- `owner_agent_resource_locks`: resource-level leases.

No table, column, RPC or migration is introduced by this observer.

## Existing queue contract retained

The existing SQL migration `20261203025402_owner_agent_atomic_task_leases.sql` already defines:

- atomic claim with `FOR UPDATE SKIP LOCKED`;
- at most **two PROCESSING tasks per OWNER**;
- task leases from 15 to 300 seconds;
- resource locks keyed by OWNER and resource;
- heartbeat and finish RPCs that require the current worker and a non-expired lease;
- dependency checks, priorities, idempotency key, checkpoints and bounded retries.

The observer reports this contract; it does not replace it. A future worker drain must stop new claims and allow valid in-flight leases to finish. It must never reset a PROCESSING task, steal an unexpired lease, or delete an active resource lock.

## Hierarchical worker model

The hierarchy is assembled without changing the registry:

1. `ai_agent_assistant_links` wins for personal assistant → primary agent edges.
2. `supervisor_key` is the fallback for ordinary sub-agent → supervisor edges.
3. Missing parents are exposed as roots/orphans; cycles and truncated fan-out/depth are reported rather than silently hidden.
4. A worker is represented as an ephemeral execution attached to a claimed task/lease, not as a permanent registry agent.

Bounds: 200 registry entries, 250 queue rows, 500 resource locks, depth 8, and 16 children per rendered node. Truncation is explicitly reported.

## Capacity observations

The response separates:

- REQUESTED backlog;
- PROCESSING tasks with a valid lease;
- PROCESSING tasks with an expired or missing lease;
- active and expired resource locks;
- worker slots remaining under the existing two-task OWNER ceiling;
- runtime registry state for `automation` and `owner-control-agent`.

Registry state is not treated as proof of a running process. Permission grants are not treated as activation.

## OWNER transition contract — prepared, not executable

The response describes these future transition types:

- `START_WORKER`
- `DRAIN_WORKER`
- `SUSPEND_AGENT`
- `RESUME_AGENT`
- `CHANGE_CAPACITY_LIMIT`

Before any implementation can execute one, it must require all of:

1. Supabase Auth validation of the caller;
2. OWNER role and AAL2 on the same validated JWT;
3. canonical OWNER workspace resolution;
4. a transition-specific permission grant;
5. a one-time approval ID bound to the exact target, source state, destination state and expiry;
6. an append-only audit record committed atomically with the state transition;
7. a transaction-time re-check of leases, dependencies, queue capacity and current state.

No self-escalation is allowed. Agents cannot approve their own permission or capacity increase. This delivery does not create an approval table or grant transition permissions.

## Live environment inspection (2026-12-06)

Read-only Supabase inspection of project `cash-zone` (`gsybqmxspsuvtypmhtwr`) found:

- `owner_agent_tasks`: one task, status `REQUESTED`, assigned to `owner-control-agent`, priority 1000, attempt count 0; no active worker lease.
- `owner_agent_resource_locks`: zero rows.
- `ai_agent_registry`: 56 rows.
- `ai_agent_assistant_links`: 27 persisted relationships.
- `owner_agent_specialists`: zero active rows at inspection time.
- `automation`: enabled but `PLANNED`.
- `owner-control-agent`: enabled but `CONFIGURED`.
- `ci-runner`, `pr-reviewer`, `release-validator`, and `security-sentinel`: registry state `ACTIVE`.

The inspected remote migration history did not include repository migration `20261205240000_owner_agent_orchestration_runtime.sql`; the remote database therefore must not be assumed to have `owner_agent_task_events` or `owner_agent_runtime_runs` from that migration. This observer deliberately does not depend on either table.

## Deployment and verification

- Source code is committed to the feature branch only.
- No Supabase migration was applied.
- No Edge Function was deployed.
- No task or lease was claimed or modified.
- No tests were run in this delivery.
- A deployed runtime, active orchestrator, or completed transition must not be claimed until separately deployed and verified.
