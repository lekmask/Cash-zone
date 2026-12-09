# CASH ZONE — Contremaître P0 canary and acceptance plan

Status: PREPARED ONLY. No production test is authorized by this document.

## Non-negotiable boundaries

- Use a disposable local Supabase stack or a dedicated isolated test project for all functional write tests.
- Never reuse, replay, cancel, bridge, reset attempts, or mutate the existing production mission `f76b445e-53e9-46dc-b3f0-492ef7f3a98d` or its two linked queued messages as test data.
- Never touch wallets, balances, deposits, withdrawals, referral commissions, partner reward events or real-money game data.
- Keep provider spend at zero. Use only a verified free provider/model and hard usage limits. If free status or quota cannot be proven, stop before any model call.
- Do not deploy Edge Functions or Cloudflare Workers, apply production migrations, enable Cron, change secrets/permissions, or set agents ACTIVE without separate explicit OWNER authorization.
- Record evidence for every test: commit SHA, workflow run, environment, request ID, expected result, actual result and sanitized logs.

## Latest automated evidence (2026-12-09)

- Quality workflow #5290, run `48230430454`: SUCCESS.
- Disposable Supabase local replay #47, run `48230430648`: SUCCESS; 22 OWNER AAL2 pgTAP assertions passed and cleanup succeeded.
- These results apply to the integration branch and disposable local environment. They do not prove production migration, deployment, runtime activation, zero-spend provider readiness or physical-device acceptance.
- The latest branch compare reports 83 commits ahead and 37 behind `main` (diverged). No merge/rebase is authorized.

## Gate 0 — prerequisites before any canary

1. Quality run for the exact approved commit is green, including Edge Function type-check, policy tests, UI smoke, accessibility and build.
2. Disposable migration replay succeeds from an empty local database; all 22 current OWNER AAL2 pgTAP assertions pass; cleanup succeeds.
3. Review both post-history migrations: `20261209060000_owner_runtime_remote_reconciliation.sql` and `20261209070000_owner_claim_active_agent_gate.sql`, all RPC signatures, RLS, indexes, grants and OWNER membership guard.
4. Production migration and Edge Function deployment have their own explicit approvals and rollback plan.
5. Verify the deployed versions/hashes of `ai-permission-control`, `owner-agent-command`, `owner-control-agent`, `owner-agent-worker`, `owner-agent-runtime` and `owner-agent-scheduler`.
6. Verify Cloudflare gateway/scheduler Worker deployment, HMAC secret presence and length, origin allowlist and intended Cron schedule without displaying secret values.
7. Verify provider/model configuration and free quota in the authorized secret-management interface. No secret values may be copied into logs.
8. Keep `automation` and `owner-control-agent` non-ACTIVE until an explicit activation decision.

## Test matrix — isolated environment only

| ID | Scenario | Expected result |
|---|---|---|
| AUTH-01 | Unauthenticated request to OWNER identity/command APIs | 401; no data returned |
| AUTH-02 | Authenticated USER requests OWNER identity or command | 403; no OWNER data returned |
| MFA-01 | OWNER at AAL1 requests task submit, bridge, chat history or runtime setting write | Denied; no task/message/settings mutation |
| MFA-02 | OWNER AAL2 token older than five minutes requests protected command or settings write | Denied; fresh MFA required |
| MFA-03 | OWNER AAL2 fresh token with correct workspace membership and required grant | Read/command operation allowed within its exact scope |
| PERM-01 | Remove required `models.select` in isolated fixture | 403 before task/chat operation |
| PERM-02 | Missing/failed permission registry lookup | 503 fail-closed; no task claim |
| TASK-01 | Submit a new harmless read-only task with fresh request UUID | One task and one OWNER audit event created |
| TASK-02 | Repeat same owner/request UUID | Same task returned; no duplicate task |
| TASK-03 | Transition a task from an unexpected status | 409; no state change |
| BRIDGE-01 | Preview legacy queue | Candidate IDs returned; no message/task/event mutation |
| BRIDGE-02 | Confirm exactly the previewed IDs | Only selected messages processed; linked tasks not duplicated |
| BRIDGE-03 | Queue changes after preview | 409; zero selected messages changed |
| BRIDGE-04 | Duplicate, malformed or more than 20 IDs | 400; zero messages changed |
| SCHED-01 | Missing/invalid HMAC, stale timestamp or mismatched body signature | Denied; no ledger insert and no task claim |
| SCHED-02 | Replay an already accepted invocation UUID | 409; no second claim |
| SCHED-03 | Automation is PLANNED or disabled | 423 before scheduler ledger, inspection or claim |
| SCHED-04 | Contremaître is CONFIGURED or disabled | 423 before scheduler ledger, inspection or claim |
| SCHED-05 | Registry lookup unavailable | 503 fail-closed; queue unchanged |
| LEASE-01 | Claim task and renew lease successfully | Heartbeat succeeds only for current worker and task |
| LEASE-02 | Expired/replaced lease attempts heartbeat or finish | Rejected; stale worker cannot finalize |
| LEASE-03 | Worker crashes after claim | Lease expiry permits a bounded retry; no duplicate completion |
| AUDIT-01 | Complete a harmless synthetic task | Task state, runtime ledger and audit events agree |
| AUDIT-02 | Audit-event write fails after durable completion | Task remains completed; audit gap is visible; no false requeue |
| COST-01 | Provider absent, paid-only or quota guard rejects request | No model call; explicit blocked result |
| COST-02 | Free provider succeeds within token/time limits | One bounded call; no paid fallback |
| DATA-01 | Consultative Contremaître attempts wallet/withdrawal/role/secret/deploy action | No capability or grant; operation impossible |
| PHONE-01 | iPhone SE signs in, completes MFA and sends a harmless order | Uses Edge APIs; device label is audit metadata only |
| PHONE-02 | iPhone 13 signs in and opens the same foreman chat | Same server-backed conversation/history |
| PHONE-03 | Switch back to a phone or tap Actualiser | Server history refreshes; no direct table/RPC/Realtime call from the phone |
| PHONE-04 | Change client-declared device label | Audit metadata may change; authorization/routing remains identical |

## Manual device acceptance — iPhone SE and iPhone 13

For each phone, record the OS/browser or installed-app version and timestamp. Verify:
- sign-in and sign-out;
- OWNER identity response;
- MFA enrollment and AAL2 upgrade;
- access denied for AAL1/USER;
- Governor dashboard and Contremaître navigation;
- create a synthetic read-only task with a fresh request ID;
- duplicate submission does not create a second task;
- preview shows messages without changing them;
- explicit confirmation affects only previewed messages;
- shared chat loads from server and refreshes on app focus or manual Actualiser;
- no direct table, RPC or Realtime data access is performed by the phone;
- layout, touch targets, keyboard, scrolling, errors and offline/reconnect behavior;
- no financial action is available to consultative agents.

Screenshots or recordings must avoid tokens, secret values, personal data and financial identifiers.

## Production canary — separate authorization required

Only after all Gate 0 evidence is complete and the OWNER separately authorizes each production change:
1. Apply the reviewed migrations with a restorable backup and verify remote schema/history.
2. Deploy approved Edge Function versions in dependency order; verify hashes and health.
3. Deploy Cloudflare gateway/scheduler only after secrets and origin restrictions are verified; keep Cron disabled initially.
4. Explicitly approve agent activation only after permission review and zero-spend provider verification.
5. Submit one new harmless read-only canary task using a fresh request ID. Never use the historical P0 mission.
6. Verify signature, anti-replay, membership, AAL2, permission, claim, heartbeat, result and audit events.
7. Stop immediately on any mismatch; leave agents non-ACTIVE and Cron disabled. Do not repair by altering existing queued messages or production attempts.

## Exit criteria

The Contremaître is operational only when all tests above have recorded evidence, both phones have passed manual acceptance, the canary completed without financial writes, the original P0 mission has its own approved remediation plan, and issue #268 is explicitly validated. Until then, status remains BLOCKED / PREPARATION ONLY.
