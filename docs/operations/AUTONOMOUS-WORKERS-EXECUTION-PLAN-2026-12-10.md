# CASH ZONE — AI Environment Orchestration and Autonomous Execution

Date: 2026-12-10
Status: architecture specification committed on an isolated integration branch. This document does not activate runtime workers.

## 1. Governing principle

The AI Environment is the single operating and orchestration environment for CASH ZONE. Workers, specialist agents, tools, workflows, memory, dashboards, queues, schedulers and integrations are internal components of this environment. They are not independent systems that the OWNER must manage separately.

The AI Environment owns the lifecycle of work end-to-end:
- receive OWNER instructions through the unified interface;
- interpret goals, constraints and priorities;
- decompose requests into tasks and dependencies;
- select and coordinate specialist agents and workers;
- execute independent tasks in parallel when safe;
- monitor queues, leases, budgets, quotas and health;
- test, review, retry and reconcile results;
- collect evidence and maintain a deployment-readiness view;
- ask the OWNER only for decisions that require explicit authority.

The Contremaître is the single conversational interface and accountable coordinator inside the AI Environment. Specialist agents and workers report to the Contremaître. No parallel worker should require the OWNER to supervise its internal workflow.

## 2. Internal components of the AI Environment

All components below belong to one coherent environment, with shared identity, policy, task context, audit trail and governed memory:

- **Contremaître / Orchestrator:** central planner, dispatcher, coordinator and single reporting point.
- **Specialist agents:** domain reasoning and review capabilities (security, database, product, Telegram, OCTOPUS, memory, release, quality).
- **Workers:** execution units that perform scoped tasks assigned by the orchestrator. Workers may be local, server-side or tool-backed, but remain managed by the AI Environment.
- **Tools and integrations:** GitHub, Supabase, Cloudflare, Blomp, Telegram and approved external capabilities exposed through permissioned adapters.
- **Task fabric:** backlog, dependency graph, queue, claims, leases, retries, idempotency, dead-letter handling and result storage.
- **Memory fabric:** governed shared context and project memory; Blomp remains the selected AI-memory storage, with Supabase for account/index/metadata. Do not substitute another storage provider without OWNER agreement.
- **Command Center:** OWNER-facing command interface for instructions, approvals, priorities and status.
- **Governor Dashboard / Centre de pilotage:** policy, capacity, permission, budget, health, audit and deployment-readiness oversight.
- **Observability and evidence:** execution logs, test reports, provenance, artifact links and status history.

These are modules of the AI Environment, not separate products the OWNER must orchestrate.

## 3. Execution lifecycle

OWNER request -> AI Environment intake -> planning and decomposition -> policy/permission check -> task graph -> parallel dispatch -> worker execution -> specialist review -> automated tests -> independent validation -> evidence registry -> release-readiness decision -> OWNER approval where required.

For every task, record:
- stable task_id and parent request;
- responsible agent/worker and execution environment;
- branch/ref and changed artifacts;
- dependencies and acceptance criteria;
- permission/risk classification;
- claim and lease state;
- attempts, retries and idempotency key;
- test/review evidence and reviewer;
- final state and reason for any block.

Canonical states:
BACKLOG, READY, CLAIMED, IN_PROGRESS, REVIEW, VERIFIED, BLOCKED, REJECTED, CANCELLED.

Expired leases must be reclaimed atomically. A worker must verify that it still owns a valid lease before committing a result. Duplicate delivery must not duplicate side effects.

## 4. Autonomy and OWNER control

The AI Environment should autonomously perform all permitted work, including research, audits, code changes on authorized isolated branches, tests, reviews, documentation and preparation of deployment artifacts.

OWNER approval remains mandatory for protected operations:
- merge to main;
- production deployment or production configuration changes;
- remote Supabase migrations or production database writes;
- real wallet balance changes, withdrawals or payouts;
- paid service activation or spending;
- permission escalation, secrets access or security-policy weakening;
- activation of runtime workers where explicit authorization is required.

The zero-euro policy remains mandatory: no purchases, paid subscriptions, paid upgrades or new paid infrastructure. Use free capabilities within their legitimate quotas and terms.

The AI Environment must never claim background execution, worker activation, test success, device validation or deployment without corresponding runtime evidence.

## 5. Workstreams managed internally

The orchestrator owns the following parallel workstreams; the OWNER does not need to route tasks manually.

### P0 — Orchestration and task fabric
Reconcile scheduler entry points; align worker permissions; test signed invocation, replay protection, atomic claims, lease expiry/heartbeat, concurrency, retries, idempotency, crash recovery and observability.

### P0 — Security and database integrity
Review SECURITY DEFINER functions, EXECUTE grants, search_path, RLS policy semantics, AAL2, secrets and service-role boundaries. Resolve migration version collisions. Use disposable local migration replay only unless remote migration is separately approved.

### P1 — CI and release readiness
Track PR ancestry, branch conflicts, checks, skipped deploy jobs, artifacts and reproducible release evidence. CI success is not production deployment proof.

### P1 — OCTOPUS and command surfaces
Unify agent registry, command center, Governor Dashboard, histories, permissions, quotas, observability and approval gates. Capacity orchestration starts OBSERVE_ONLY until separately authorized.

### P1 — Memory and devices
Preserve Blomp memory storage and Supabase account/index/metadata. Audit multi-account access, owner control, synchronization and recovery. Prepare separate iPhone SE and iPhone 13 validation evidence; do not infer device testing.

### P1 — Product and financial flows
Audit missions, paid video/ad events, commissions, OWNER bonus calculation, wallet ledger and withdrawals. Test idempotency, fraud controls, audit trails and reconciliation without real payouts. Review casino-related features for regulatory and age/location gating.

### P1 — Telegram
Audit Telegram Mini App signed init data, authentication, account binding, deep links, session handling and access links. Keep Telegram and email authentication paths independently testable.

## 6. Known blockers at specification time

The latest read-only audit found:
- Supabase owner-agent-worker active, but scheduler/runtime functions were not found deployed in the queried project.
- Cloudflare inspection did not find cash-zone-owner-scheduler; the queried cash-zone Worker had no Cron schedule.
- One owner_agent_tasks row was REQUESTED with attempt_count 0 and no lease.
- automation remained PLANNED; owner-control-agent remained CONFIGURED.
- PR #364 and #381 contain colliding migration version prefixes; #396 is stacked on #381.
- Supabase Advisor reported SECURITY DEFINER and multiple permissive-policy warnings requiring individual review.
- Existing CI successes are scoped to their exact commits and do not prove runtime orchestration or production deployment.

## 7. Release gate

The AI Environment may declare a candidate READY FOR OWNER APPROVAL only when:
1. no unresolved P0 security or data-integrity issue remains;
2. test-environment scheduler and workers have observable successful invocations;
3. queue concurrency, replay, retries, lease expiry and recovery tests pass;
4. combined migrations have unique versions and pass a clean disposable local replay;
5. CI and dependency/security checks pass on the exact candidate commit;
6. money flows pass ledger/reconciliation tests without real payouts;
7. Telegram authentication and OWNER permissions pass;
8. OCTOPUS and both command surfaces pass role/permission checks;
9. Blomp memory access, backup and recovery tests pass;
10. iPhone SE and iPhone 13 each have separate recorded validation evidence;
11. OWNER explicitly approves production deployment.

## 8. Current execution boundary

This is an architecture and coordination specification on an isolated integration branch. It does not activate workers, schedule background jobs, alter permissions, deploy infrastructure, merge code, run remote migrations, or modify production.
