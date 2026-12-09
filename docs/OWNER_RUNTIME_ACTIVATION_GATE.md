# OWNER runtime — readiness and controlled activation

Status checked: 2026-12-09. This document is a release gate, not an activation instruction.

## Current observed production state

The Supabase project is healthy, but the OWNER dispatch path is **not ready to execute**:

- The only OWNER task observed is still `REQUESTED`; the two messages for `owner-control-agent` remain `QUEUED`.
- `owner-control-agent` is registered with `enabled=true`, but `runtime_status=CONFIGURED` and `execution_mode=CONSULTATIVE`. CONFIGURED is intentionally not ACTIVE.
- The remote migration history ends at `20261206000122`. Migrations `20261205240000` and `20261205250000` are not recorded remotely.
- The remote schema does not contain `owner_agent_task_events`, `owner_agent_runtime_runs`, `owner_agent_owner_submit_task`, or `owner_agent_owner_transition_task`. The base claim, heartbeat and finish RPCs do exist.
- The remote Edge Function inventory does not include `owner-agent-command` or `owner-agent-runtime`. The deployed `owner-agent-worker` is an older deployment than the integration source.
- No matching runtime/command Edge Function logs were returned in the inspected log window.

No production data, migration, secret, registry status, function deployment, or Cloudflare Worker was changed during this audit.

## Activation prerequisites — all must pass

1. **Migration review:** review the exact branch versions `20261205240000_owner_agent_orchestration_runtime.sql` and `20261205250000_owner_task_transitions.sql` against the live schema. Confirm dependencies and grants. Apply only after a separate explicit production-migration authorization. Verify the migration history and all expected tables/RPCs afterward.
2. **Function deployment review:** deploy `owner-agent-command` and `owner-agent-runtime` only after a separate explicit production-deployment authorization. Confirm the deployed source hashes match the approved branch commit. Keep command JWT verification enabled; runtime JWT verification is disabled only because its HMAC scheduler signature is mandatory in code.
3. **Runtime identity:** keep `owner-control-agent` CONFIGURED until the OWNER explicitly approves activation. Before changing it to ACTIVE, inspect its exact permission grants and confirm only `models.select` is required for consultative analysis. Do not grant write, deploy, billing, secrets, or production permissions.
4. **Zero-spend provider:** verify the provider/model configuration through an approved secret-management screen without printing or exporting secret values. Runtime may proceed only with a supported free model and the existing explicit zero-spend guard. No paid fallback, trial, subscription, or credit purchase.
5. **Scheduler:** verify the Cloudflare Worker deployment, endpoint, HMAC secret presence/length, origin allowlist, and cron configuration without exposing secret values. Keep the scheduler disabled until all prior gates pass.
6. **Canary:** after separate authorization, submit one new harmless read-only test task with a fresh request ID. Do not reuse, replay, cancel, or mutate the existing P0 task/messages as a test. Confirm signed invocation, lease claim/heartbeat, permission check, append-only event journal, result persistence, and idempotent replay rejection.
7. **Rollback/stop:** if any prerequisite fails, leave the agent CONFIGURED, keep scheduler disabled, do not claim tasks, and report the exact failing gate. Never reset attempts or change queued records merely to make the dashboard look healthy.

## Required evidence before calling it operational

- Remote migration versions and table/RPC existence confirmed.
- Deployed Edge Function versions/hashes confirmed against the approved commit.
- OWNER status and minimum permission grants confirmed.
- Zero-spend provider readiness confirmed without exposing secrets.
- Signed scheduler invocation and anti-replay behavior verified.
- A fresh canary task completes with a valid lease and audit events.
- The original P0 mission and its two queued messages are separately reconciled with an audit trail; no silent deletion or synthetic completion.

## Current decision

**BLOCKED — preparation only.** The source branch is ready for continued code review, but production activation is not authorized by the current scope. This gate deliberately does not enable agents, dispatch messages, deploy functions, apply migrations, alter secrets, or write production data.
