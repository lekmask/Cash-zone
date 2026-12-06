# Shared environment awareness — CASH ZONE

Status: partial implementation. The evidence-aware inventory helper and unit tests are committed on this branch. Device telemetry, authenticated enrolment, synchronization, and live monitoring are not implemented or active.

## Goal

Provide one coherent, evidence-backed environment view for the OWNER central centre, command centre, pilot centre, AI agents, iPhone SE and iPhone 13. Preserve separate device identities, permissions, sessions and approvals.

## Mandatory command path

All requests and work items follow:

1. OWNER central centre: canonical inventory, context, task ledger and decision record.
2. Command centre: decompose approved intent into scoped actions and dependencies.
3. Pilot centre: assess safety, readiness, cost, reversibility and evidence requirements.
4. Execution gateway: authenticated server-side dispatch only.
5. Result returns to OWNER central with provenance, timestamps, status and evidence.

Helper centres and agents contribute findings to OWNER central; they do not create isolated competing task systems. Phones are consoles, never direct database-write clients.

## Environment inventory

Track observed state with source and freshness:
- Devices: stable device ID, human-readable label (SE / 13), app version, OS version when explicitly permitted, session/enrolment state, last heartbeat, connectivity, capabilities and pending approvals.
- AI agents: agent ID, role, runtime/version, enabled/disabled state, allowed capabilities, current task, health and last heartbeat.
- Services: Supabase project/environment, Edge Functions, Cloudflare gateway, GitHub repository/branch/PR/CI, Blomp storage adapter, Telegram integration and external providers.
- Dependencies: RPC contracts, migrations, secrets-present boolean only (never secret values), quotas, provider status, queue depth and known blockers.
- Work: task ID, owner, requesting device, assigned agent, state, idempotency key, approval requirements, timestamps and evidence links.

Every observation must include `observed_at`, `source`, `environment`, `confidence` and `expires_at`/TTL. Distinguish UNKNOWN, STALE, DEGRADED, HEALTHY and BLOCKED. Never infer HEALTHY from missing telemetry.

## Device identity and two-phone coordination

- Enrol iPhone SE and iPhone 13 independently with separate device credentials and revocable sessions.
- Bind every command, acknowledgement and approval to a device ID, user identity, session, nonce and expiry.
- Keep per-device heartbeat and capability reports separate; display a combined view without collapsing identity.
- Require explicit approval on the second device for actions designated dual-control. A message receipt is not an approval.
- A device offline or stale cannot be treated as having approved.
- Prevent audio echo loops: only the foreground/user-selected console may speak; helper console defaults to silent notifications.

## Context and permissions

Use least privilege. Collect only app/runtime telemetry needed for operation. Request OS permissions explicitly before accessing location, sensors, contacts, microphone, camera or background activity. Do not silently track precise location or claim ambient awareness. The user can inspect, pause and revoke telemetry and device enrolment.

## Security and execution

- Phones call a server-side gateway; no direct client DML against OWNER tables.
- Validate OWNER AAL2 where required, device enrolment, role/capability grants, request schema, nonce, expiry and idempotency.
- Never expose provider credentials to clients; store secrets server-side and log only secret-presence metadata.
- Every mutation is gated by command-centre scope and pilot-centre safety/readiness checks.
- Use append-only, redacted audit events. Revocation and kill-switch take effect server-side.
- No automatic production migration, merge, payment, withdrawal or deployment based solely on inferred context.

## Proposed state model

`UNKNOWN -> DISCOVERED -> ENROLLED -> HEALTHY`, with side states `STALE`, `DEGRADED`, `OFFLINE`, `REVOKED`, `BLOCKED`. State changes require signed observations or explicit administrative actions. A recovery to HEALTHY requires a fresh successful heartbeat and required capability checks.

## Implementation phases and acceptance criteria

### P0 — contracts and inventory

Implemented in this branch: `src/environment-awareness.js` classifies observations with provenance/freshness and builds a read-only inventory while omitting secrets and sensor payloads; `src/environment-awareness.test.mjs` covers unknown, stale, low-confidence, duplicate and SE/13-separated records. The test is wired into `check:ci`. These helpers do not fetch telemetry or authenticate a physical handset.
- Define shared environment snapshot schema, device identity contract and event envelope.
- Map existing Supabase tables/RPCs and gateway routes; identify canonical gateway contract before wiring.
- Add a read-only OWNER dashboard view with freshness indicators and source provenance.
- Acceptance: schema tests, stale/unknown tests, no client-side OWNER writes.

### P1 — device enrolment and heartbeat
- Implement independent SE/13 enrolment and server-issued revocable credentials.
- Add signed heartbeat and capability report endpoints.
- Acceptance: two independent test sessions, replay rejection, revocation test, offline/stale handling.

### P2 — shared task and approval ledger
- Route tasks through OWNER central -> command -> pilot -> gateway.
- Add per-device acknowledgements and explicit dual-device approval for sensitive actions.
- Acceptance: one device cannot impersonate the other; delivery does not equal approval; idempotent retry tests.

### P3 — agent/service observability
- Add runtime health, provider quota, CI/PR, Edge Function, migration and Blomp adapter status.
- Blomp remains the selected memory-storage provider; do not silently substitute another protocol/provider.
- Acceptance: every displayed status has source, timestamp, environment and freshness; unknown remains unknown.

### P4 — controlled rollout
- Test on staging, then SE and iPhone 13 separately; obtain OWNER approval before production.
- Acceptance: CI green, security review, both device validations separately evidenced, rollback plan and publication record.

## Current known blockers to resolve before activation

- Supabase live database is missing three expected migrations and four expected RPCs from prior read-only audit.
- Gateway contracts `owner-agent-command` and `owner-device-command` need reconciliation.
- Production gateway/function deployment and device enrolment are not proven.
- No physical SE/13 validation is claimed.
- Supabase staging branch creation requires explicit cost approval.
- Blomp account/protocol/connection has not yet been verified.

## Status vocabulary

Use only: SPECIFIED, IMPLEMENTED, CI_PASSED, STAGING_VERIFIED, DEVICE_SE_VALIDATED, DEVICE_13_VALIDATED, OWNER_APPROVED, PUBLISHED, BLOCKED. Never promote a status without evidence.
