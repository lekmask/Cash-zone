# OWNER Foreman Dispatch Repair Plan

Status: isolated engineering plan; no production changes.
Branch: `chore/owner-dispatch-blomp-ftp-readiness-2026-12-06`
Governance: Centre OWNER central -> Centre de commande -> Centre de pilotage -> server-side execution.

## Verified production observations (read-only audit, 2026-12-06)

- `owner-agent-worker` is deployed (v7); `owner-control-agent` is deployed (v26); `owner-architecture-inspector` is deployed (v10).
- `owner-agent-command`, `owner-agent-runtime`, and `owner-agent-scheduler` were not present in the deployed Edge Function inventory.
- The remote schema inventory did not contain `owner_agent_task_events` or `owner_agent_runtime_runs`.
- The remote schema did not expose `owner_agent_owner_submit_task` or `owner_agent_owner_transition_task`.
- Existing `owner_agent_claim_task` and `owner_agent_finish_task` are service-role-only.
- One `REQUESTED` task and two `QUEUED` messages were observed. Both messages already had a `task_id`; neither was processed.
- The existing bridge path was inspected: it selects eligible TASK messages with no task association. It will not consume already-linked messages.
- The expected Cloudflare scheduler Worker and its Cron schedule were not present in the account inventory.
- The production queue was not changed, no worker was manually invoked, and no credentials were read.

These observations are point-in-time. Re-run read-only checks immediately before any deployment decision.

## Required repair boundaries

1. Keep phones (iPhone SE and iPhone 13) as remote OWNER consoles only. They are never schedulers, workers, queue processors, or database writers.
2. Every user mission must be registered through Centre OWNER central, pass Centre de commande, then Centre de pilotage, and only then enter server-side execution.
3. Preserve existing production queue rows and statuses. Do not manually requeue, mark complete, delete, or mutate the two observed messages as a repair shortcut.
4. Keep production migrations, Edge Function deployments, Cloudflare Worker deployments, secrets, and queue execution out of this branch-only plan.
5. No direct browser INSERT/UPDATE/DELETE against orchestration tables. Use authenticated, AAL2-checked server RPC/Edge Function entry points with narrow service-role execution.
6. Treat a successful deploy, ACTIVE status, or CI run as insufficient evidence that a task was actually consumed.

## Proposed dispatcher contract (implementation must be reviewed against current schema first)

- Accept only a signed server-to-server dispatch request with timestamp, nonce, key identifier, and HMAC; reject stale timestamps and replayed nonces.
- Validate a stable task/message identifier and idempotency key before claim.
- Resolve linked messages and task references explicitly; do not filter out linked messages merely because `task_id` is already populated.
- Use one atomic database transaction/RPC to claim a message and/or task, create the task event, and acquire a lease. A unique constraint or equivalent transactional guard must prevent double claims.
- Enforce an explicit allowlist of message types and valid state transitions. Never infer authority from `source_device`, caller-supplied role, or client-provided owner id.
- Dispatch only after Centre de pilotage approval has been recorded server-side.
- Record append-only events for accepted, rejected, claimed, started, retried, failed, and completed states. Include actor/service identity, request id, idempotency key, provenance, timestamps, and non-secret diagnostic code.
- Use bounded exponential backoff, maximum attempts, lease expiry recovery, dead-letter handling, and alerting. Do not silently drop malformed or unauthorized messages.
- Provide health/preflight endpoints that report configuration presence booleans and stable diagnostic codes only; never return environment values or secrets.
- Keep the full architecture inspector separate from the minimal dispatch safety preflight so an optional diagnostic outage cannot silently bypass required authorization.

## Required tests before any production rollout

| Scenario | Expected result |
|---|---|
| Valid signed request + approved pilotage | Exactly one claim and one task event |
| Same request replayed | Idempotent response; no second task |
| Same message dispatched concurrently | Exactly one lease winner |
| Invalid HMAC / stale timestamp / repeated nonce | Rejected; no task mutation |
| AAL1 or non-OWNER caller | Rejected |
| Missing Centre de pilotage approval | Rejected |
| Linked TASK message with existing task_id | Explicitly reconciled, not silently skipped |
| Linked MESSAGE message | Routed according to explicit message contract, not treated as a TASK implicitly |
| Missing RPC/table/configuration | Safe blocked state with diagnostic code |
| Worker crash after claim | Lease expiry and bounded retry |
| Max attempts reached | Dead-letter + alert; no false completion |
| Duplicate completion callback | Idempotent; one terminal transition |
| Phones disconnected | Server-side queue/runtime remains operational |

## Exit gates

- Migration replay succeeds on disposable local Supabase from a clean database.
- Positive and negative pgTAP/RPC authorization tests pass.
- Type-check, lint, build, static security scans and workflow tests pass.
- Staging synthetic end-to-end proves enqueue -> dispatch -> claim -> event -> completion -> ACK.
- Queue row counts and state snapshots prove no production queue was touched during validation.
- Independent review approves the exact migration and function diff.
- Explicit OWNER approval is recorded before any remote migration/deployment.
- iPhone SE and iPhone 13 are tested separately as clients after server-side staging is stable.

## Current decision

BLOCKED for production execution. This document is a repair specification, not proof of implementation, deployment, or task completion.


## Mandatory paired-iPhone tool parity (OWNER requirement, 2026-12-06)

Both iPhone SE and iPhone 13 must expose the same complete shared catalogue of available CASH ZONE tools, agents, centres, APIs, services, and workflows. A tool must not be hidden or reserved to one phone merely because of device identity.

This is capability parity, not a bypass of authorization:
- Both phones enter through the same Centre OWNER central.
- Requests then pass through Centre de commande and Centre de pilotage before server-side execution.
- Each device retains its own enrolled cryptographic identity, session, AAL2 proof, audit provenance, and independent approval responsibility.
- Per-tool authorization, role, risk policy, and approval requirements remain enforced server-side for both devices. A device cannot gain rights merely by claiming to be the other phone.
- A common, server-derived tool catalogue must report each tool's availability, required permission/AAL level, health, supported actions, and last verified time to both clients.
- Missing, unhealthy, or unauthorized tools must be shown as blocked/unavailable with a diagnostic reason; clients must not simulate success or silently omit capabilities.
- The server-side worker/scheduler/runtime remains independent of either phone being connected.

Required parity tests:
1. Compare tool catalogue IDs and versions returned to both enrolled devices; the available catalogue must match.
2. Compare action schemas and supported operations for each shared tool.
3. Verify both devices can initiate every action for which their current server-side authorization permits access.
4. Verify privileged actions still require the appropriate OWNER/AAL2 and pilotage approvals on either device.
5. Verify revoking one device blocks that device without removing the other device's access.
6. Verify tool health/disabled states propagate consistently to both clients.
7. Verify shared journal records the true source device and independent approver.
8. Verify no client can invoke a hidden/unlisted tool or bypass the central workflow.

Physical iPhone SE and iPhone 13 acceptance remains a separate manual gate. This requirement is not considered implemented or validated merely because it is documented.
