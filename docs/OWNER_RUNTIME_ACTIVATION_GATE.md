# OWNER runtime — readiness and controlled activation

Status checked: 2026-12-09. This document is a release gate, not an activation instruction.

## Current observed production state

The Supabase project is healthy, but the OWNER dispatch path is **not ready to execute**.

- Mission `f76b445e-53e9-46dc-b3f0-492ef7f3a98d` remains `REQUESTED`, with `attempt_count=0`, no active lease and no worker claim.
- Its two linked messages remain `QUEUED`; both already have the mission's `task_id`. They must not be re-created as duplicate tasks.
- `automation` is `enabled=true`, `runtime_status=PLANNED`; `owner-control-agent` is `enabled=true`, `runtime_status=CONFIGURED`. Neither is `ACTIVE`.
- Remote migration history ends at `20261206000122`. The branch contains additive migrations `20261209060000_owner_runtime_remote_reconciliation.sql` and `20261209070000_owner_claim_active_agent_gate.sql`; neither has been applied to production.
- Production still lacks `owner_agent_task_events`, `owner_agent_runtime_runs`, and `owner_agent_scheduler_runs`, plus the command RPCs `owner_agent_owner_submit_task` and `owner_agent_owner_transition_task`.
- Supabase Edge inventory contains `owner-agent-worker` v7 and `owner-control-agent` v26, but does not contain `owner-agent-command`, `owner-agent-runtime`, or `owner-agent-scheduler`.
- Cloudflare's Worker script inventory returned only `cash-zone` and `spring-forest-a369`. The dedicated `cash-zone-owner-scheduler` and `cash-zone-owner-gateway` scripts are absent. The existing `cash-zone` script has no Cron schedules and no secret bindings. The Wrangler files in GitHub are source configuration, not proof of deployment.
- No production provider configuration or secret values were read. Zero-spend readiness is therefore not confirmed.

No production data, migration, secret, registry status, function deployment, or Cloudflare Worker was changed. No Cron trigger was changed either.

## Verified branch preparation

- Migration `20261209060000_owner_runtime_remote_reconciliation.sql` adds the missing task metadata, private runtime/scheduler ledgers, RLS/grants and service-role-only task RPCs. The RPCs also verify that the actor is an OWNER member of the target workspace.
- Migration `20261209070000_owner_claim_active_agent_gate.sql` adds the fail-closed claim gate: global orchestrator and assigned agent must both be explicitly `ACTIVE`, required permissions must be present, claims are serialized per OWNER and bounded, and resource locks/dependencies are respected.
- Disposable local Supabase workflow replay #47 (`48230430648`) succeeded on the integration branch, including all migrations, 22 OWNER AAL2 pgTAP assertions and cleanup. This is local disposable-environment evidence, not remote production application.
- Quality workflow #5290 (`48230430454`) succeeded. It covered policy/runtime checks, Deno type-check, AAL2/Telegram checks, memory permissions, partner safeguards, dependency audit, build, OWNER navigation, UX/accessibility and generated assets.
- Legacy-message reconciliation has a read-only preview and requires a second explicit OWNER confirmation. The write request is restricted to the exact previewed message IDs and fails closed if the queue changes.
- Both the manual worker and signed scheduler require Automation and Contremaître registry states to be explicitly `ACTIVE` before inspection/claim. The scheduler checks this before inserting its invocation ledger.
- iPhone SE / iPhone 13 labels are accepted only as client-declared audit metadata. They are not authentication, authorization, routing or proof of device identity.

The integration branch comparison is tracked separately from this historical snapshot. On 2026-12-10, the current compare was 159 commits ahead and 0 behind `main` (status `ahead`). Recheck before any release decision; do not merge or rebase automatically.

## Mobile data-access boundary

The integration source now routes OWNER phone data operations through Edge Functions:
- `OwnerStudio` no longer calls Supabase tables, RPCs or Realtime directly. Profile identity uses `ai-permission-control`; foreman chat initialization/history uses `owner-agent-command`.
- `AICommandCenter` no longer reads or writes `owner_agent_runtime_settings` directly. It uses `ai-permission-control` actions with AAL2 for reads and fresh AAL2 for saves.
- `OwnerGovernorDashboard` uses only the authenticated `owner-agent-command` gateway.
- Supabase Auth SDK calls for sign-in, session and MFA remain client-side; application data access is server-side.

These are branch changes only. Production `ai-permission-control` is currently v6 and does not yet include the new `identity` and `runtime_settings_get/save` actions. `owner-agent-command` is absent from production. Deploying the frontend before those Edge Functions would break the corresponding OWNER flows.

**Required rollout order after separate approvals:** migration first; then deploy and verify `ai-permission-control` and `owner-agent-command`; then the remaining runtime/scheduler Edge Functions and Cloudflare Workers; finally deploy the frontend. Do not expose the new UI actions until their server endpoints are confirmed.

## Activation prerequisites — all must pass

1. **Migration review:** review the exact post-history migrations against the live schema and test replay. Apply only after a separate explicit production-migration authorization. Verify remote history, tables, RPC signatures, RLS and grants afterward.
2. **Function deployment review:** deploy `ai-permission-control` (new identity/runtime-settings actions), `owner-agent-command` (task and foreman chat gateway), `owner-agent-runtime` and `owner-agent-scheduler` only after a separate explicit production-deployment authorization. Confirm deployed source hashes against the approved commit. Keep command JWT verification enabled; runtime/scheduler JWT verification is disabled only because mandatory HMAC authentication is implemented in code.
3. **Cloudflare deployment review:** deploy the dedicated gateway/scheduler only after explicit approval. Verify exact endpoints, Cron schedules, origin allowlist and presence/length of required secrets without revealing values. Keep both Cron triggers disabled until all earlier gates pass.
4. **Runtime identity:** keep `automation` PLANNED and `owner-control-agent` CONFIGURED until the OWNER explicitly approves activation. Review exact grants first. Do not grant write, deploy, billing, secrets, financial or production permissions.
5. **Zero-spend provider:** verify provider/model configuration through an approved secret-management screen without printing or exporting secret values. Only supported free models and explicit zero-spend guards are acceptable. No paid fallback, trial, subscription, credit purchase or quota bypass.
6. **Canary:** after separate authorization, submit one new harmless read-only test task with a fresh request ID. Do not reuse, replay, cancel, or mutate the existing P0 task/messages as a test. Confirm signed invocation, lease claim/heartbeat, permission check, append-only events, result persistence and replay rejection.
7. **Rollback/stop:** if any prerequisite fails, leave agents non-ACTIVE, keep Cron disabled, do not claim tasks and report the exact failing gate. Never reset attempts or change queued records to make the dashboard appear healthy.

Canary and two-phone acceptance matrix: `docs/OWNER_FOREMAN_CANARY_TEST_PLAN.md`.

## Required evidence before calling it operational

- Remote migration versions, tables, RPCs, RLS and grants confirmed.
- Deployed Edge Function versions/hashes confirmed against the approved commit.
- Cloudflare gateway/scheduler scripts, Cron triggers and required secret bindings confirmed without exposing values.
- OWNER status and minimum permission grants confirmed.
- Zero-spend provider readiness confirmed.
- Signed scheduler invocation and anti-replay behavior verified.
- A fresh canary task completes with a valid lease and audit events.
- The original P0 mission and its two queued messages are reconciled with an audit trail; no silent deletion or synthetic completion.
- Manual acceptance on iPhone SE and iPhone 13 is documented separately.

## Current decision

**BLOCKED — preparation only.** Source changes and local migration tests are not production readiness. The current scope does not authorize migrations, function/Worker deployments, Cron activation, secret changes, agent activation or production queue writes.


## Follow-up source review — 2026-12-10

Read-only review of the current integration-branch sources confirms:

- `owner-agent-worker` checks the server-side OWNER enable flag, authenticated OWNER identity, recent AAL2, canonical OWNER workspace, then requires both `automation` and `owner-control-agent` registry rows to be enabled and explicitly `ACTIVE` before permission checks, architecture inspection and task claim.
- `owner-agent-worker` renews the task lease before calling the Contremaître and refuses agent execution if heartbeat renewal fails.
- `owner-agent-scheduler` verifies the signed scheduler request and server enable flags, rejects unverified/non-zero-spend provider configurations, checks both agent registry states before inserting the anti-replay scheduler ledger, and checks queue state before inspection and claim.
- The scheduler policy test asserts signed authentication, active-state gates before ledger/claim, and absence of Cron triggers in both Wrangler configurations. The runtime activation readiness test asserts the same ordering and the production authorization boundary.
- These are source-level observations only. This review did not execute the tests, contact production, inspect secret values, activate agents, create schedules, or change any runtime state. Existing CI evidence remains tied to its recorded commit SHA and must not be generalized to later commits.

Current disposition remains **BLOCKED — preparation only**. No production authorization is implied by this follow-up.
