# CASH ZONE — OWNER shared-device gateway hardening

Status: implementation specification; not deployed; no production data changed.
Scope: OWNER command intake, shared journal, independent iPhone SE / iPhone 13 identity and approvals.

## Governance sequence

Every request must pass through the unified OWNER central interface, then the command centre (classification, priority, assignment), then the pilotage centre (permission, risk, evidence and approval checks). Specialist centres report to OWNER central; none may dispatch directly.

## Verified live blockers (2026-12-06)

- The live project does not expose `owner_device_commands` or `owner_agent_task_events`.
- The `owner-device-command` Edge Function is not deployed.
- Existing `owner_agent_tasks` RLS policy grants authenticated OWNER/AAL2 users ALL operations when `owner_id = current_owner_account_id()`; this includes direct INSERT/UPDATE/DELETE and conflicts with the phone-as-console-only requirement.
- `owner_agent_messages` allows authenticated OWNER/AAL2 INSERT and UPDATE under row checks.
- Assistant conversation/message SELECT policies scope by `user_id = auth.uid()`; two distinct member identities are not thereby proven to share the same transcript.
- Existing PR #282 implementation is not production-ready: device identity is a client-provided UUID and label; no server-enrolled device registry binds a UUID to a physical device; command and task creation are separate writes; actor/device provenance is not consistently copied into the task; no separate pilotage approval; no immutable end-to-end event chain.
- No physical proof has been produced for either phone.

## Required server-owned data model

1. `owner_devices`: owner_id, device_id, canonical_label (iphone-se / iphone-13), enrolled_by, enrolled_at, last_seen_at, revoked_at, device_public_key or equivalent server-verifiable binding, unique(owner_id, device_id), unique(owner_id, canonical_label) for active devices.
2. `owner_device_commands`: owner_id, actor_user_id, device_id FK, request_id, command_text, status, task_id, created_at, updated_at; unique(owner_id, request_id).
3. `owner_device_command_events`: append-only events with owner_id, command_id, request_id, actor_type, actor_id, device_id, stage, event_type, details, created_at, previous_event_hash, event_hash.
4. `owner_device_approvals`: owner_id, command_id, approval_stage, approver_user_id, approver_device_id, decision, created_at; unique(command_id, approval_stage, approver_device_id). Policy must distinguish the required independent approver from the requester.
5. Shared conversation records must be keyed by owner_id and exposed only through a server-authorized owner membership check; retain per-user attribution.

Do not trust a submitted device label or localStorage UUID as proof of device identity. Enrolment must bind a device key/credential to an OWNER-authorized device using a deliberate pairing ceremony. Revocation must be server-enforced.

## Required gateway contract

- POST only; strict origin allowlist; no-store responses; bounded JSON body; UUID and length validation.
- Validate JWT, current user, OWNER membership, AAL2, active enrolled device, device proof/signature, and command-specific capability.
- Ignore any client-supplied owner_id, actor_user_id, approval status, role, or permission.
- Require an idempotency request_id scoped to owner_id.
- One database transaction/RPC must create the command, task, and first journal event atomically. A retry returns the original command and task.
- All subsequent stage transitions must be server-side RPCs with expected-state compare-and-swap and append-only journal insertion in the same transaction.
- Read/list endpoint returns only the caller's owner scope and journal; it never exposes secrets.
- The gateway must not allow an agent to approve its own work or grant itself permissions.

## RLS and grants target

- Revoke authenticated INSERT/UPDATE/DELETE on `owner_agent_tasks` and direct writes to command, event, approval, and device tables.
- Keep direct authenticated SELECT only where explicitly needed and scoped to the current owner membership; otherwise read through the gateway.
- Service-role-only write privileges for server-managed journal and orchestration tables.
- RPC execute grants only to service_role for state-changing operations; verify function bodies also enforce service-role context and validate all identifiers.
- Append-only journal: no UPDATE/DELETE grants or policies for application roles; if hash chaining is used, verify chain consistency in a separate audit.
- Preserve existing records; use additive, reversible migrations and explicit backfill strategy. Never drop or truncate existing data.

## State machine

`RECEIVED -> CLASSIFIED -> COMMAND_QUEUED -> PILOTAGE_REVIEW -> APPROVED -> EXECUTING -> COMPLETED | FAILED | CANCELLED`

- Rejected or blocked commands must be journalled with a stable reason code.
- Sensitive actions require a separate approval stage; approval cannot be inferred from delivery/receipt.
- Whether iPhone SE and iPhone 13 both must approve a particular command is a per-command policy selected by risk class, not an implicit rule for every ordinary read-only task.
- No task execution until pilotage returns APPROVED.
- A command cannot transition from a terminal state except through a separately journalled, authorized retry workflow.

## Acceptance tests

1. Enrolled SE can submit a command; enrolled 13 sees the same owner-scoped command and event history.
2. Reverse direction behaves identically.
3. Two simultaneous submissions with the same request_id create exactly one command, task, and intake event.
4. Same request_id with a different payload is rejected as an idempotency conflict.
5. Unknown, unpaired, revoked, forged-label, or invalid-signature device is rejected.
6. A user outside the owner membership cannot read or submit.
7. AAL1 is rejected for sensitive OWNER commands.
8. Direct authenticated INSERT/UPDATE/DELETE against tasks, commands, approvals and journal is denied.
9. Agent cannot approve its own task, modify device registry, or elevate its own grants.
10. Journal records requester, device, stage, approver, decision, task, result and timestamps.
11. Concurrent state transitions use expected-state locking and produce one winning transition.
12. Network retries and interrupted clients recover without duplicate tasks or missing events.
13. Revocation takes effect immediately on subsequent requests.
14. SE and 13 are physically tested independently; evidence is captured separately and is never inferred from one another.

## Release gates

- Migration replay and pgTAP on disposable local Supabase.
- Edge Function unit/integration tests with mocked auth and device proofs.
- RLS/grant negative tests using anon, authenticated AAL1, authenticated AAL2, non-member, revoked device, and service_role.
- Staging-only end-to-end test before any production rollout.
- Independent physical validation on iPhone SE and iPhone 13.
- OWNER review of diff, CI, migration reconciliation, rollback plan, and final release approval.

## Explicit non-goals

No production migration, deployment, merge, device enrolment, secret rotation, payment action, or financial operation is authorized by this specification.


## Independent PR and implementation audit (2026-12-06)

### PR #366 self-check

- Branch `feat/owner-device-gateway-hardening-2026-12-06` is exactly one commit ahead of `main`, zero commits behind.
- The PR diff contains only this specification document (88 added lines at initial review); it does not change application code, SQL, Edge Functions, or production.
- No review submissions or inline review threads were present at inspection time.
- GitHub Actions at inspection: secret scan SUCCESS; Pages build/artifact job SUCCESS but the publish step was SKIPPED; quality workflow was still IN_PROGRESS, with its migration-baseline step running and later checks pending. PR review agent was SKIPPED. Do not mark the PR fully CI-passed until the quality run completes.

### PR #282 / legacy device-command branch

- Its branch `feat/shared-owner-device-command-center` is DIVERGED from current `main`: 12 commits ahead and 76 behind. Do not merge or rebase it blindly; recover only reviewed changes onto a fresh branch from current main.
- The proposed UI lets the user choose the device label and uses a client-generated UUID stored in localStorage. Both are client-controlled and do not authenticate a physical device.
- The Edge Function checks JWT, OWNER/AAL2 and shared owner account, but does not check a server-enrolled device registry, device signature or revocation.
- Idempotency returns an existing command for the same owner/request_id without comparing the submitted payload; a reused key with altered content is not explicitly rejected.
- Command insertion, task insertion and command-task linking are separate requests, not one transaction. Failure can leave a command without a task or an unlinked task.
- Task creation does not copy the authenticated actor and source device into `requested_by` / `source_device`; command provenance is therefore not consistently propagated.
- No distinct pilotage approval is performed before the task is queued.
- The table itself has RLS + FORCE RLS, and anon/authenticated direct table privileges are revoked. This is a useful baseline, but it does not fix the device identity, atomicity or approval gaps.

### PR #331 orchestration-freeze interaction

- Its branch `security/freeze-orchestration-structure-20261206` is 26 commits ahead and 0 behind current `main`; it changes `20261205250000_owner_task_transitions.sql` and `20261205280000_reconcile_agent_manifest_registry.sql` and includes the read-only inspector/freeze work.
- The command-center PR #282 does not share the same branch ancestry and is significantly stale. The task transition migration is a shared integration surface and must be reconciled against the freeze and current main before any implementation is transplanted.
- The device gateway must not depend on registry synchronization or mutate the frozen agent roster/permissions. Keep its scope to device enrollment, authenticated command intake, task provenance, approvals and journal.
- No automatic merge order is safe to infer from branch comparisons alone. PR #331, #282 and the current PR #366 require explicit independent review.

### Required remediation before implementation can be called complete

1. Replace localStorage UUID/label trust with server-enrolled device credential and revocation.
2. Enforce unique idempotency key plus canonical payload hash; reject same key with a different payload.
3. Implement a single transaction/RPC for command + task + journal creation.
4. Persist verified actor/device provenance on the task and every event.
5. Add a separate pilotage review/approval state and enforce that workers cannot claim a task before approval.
6. Rebase implementation by selective transplant onto current main only after migration reconciliation; do not merge the 76-commit-behind branch.
7. Wait for the PR #366 quality workflow to finish; secret scan alone is not full CI.
8. Keep Pages publication skipped; no production deployment or device validation has occurred.
