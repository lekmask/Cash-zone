import test from "node:test";
import assert from "node:assert/strict";
import {
  createExecutionEnvelope,
  claimExecution,
  renewExecutionLease,
  transitionExecution,
  retryExecution,
  expireExecution,
  leaseIsExpired,
  filterExecutionPermissions
} from "../supabase/functions/_shared/owner-specialist-runtime.js";

const create = overrides => createExecutionEnvelope({
  executionId: "exec-001",
  taskId: "task-001",
  missionId: "mission-001",
  ownerId: "owner-001",
  agentKey: "database-architecture",
  parentAgentKey: "deputy-foreman",
  idempotencyKey: "mission-001:task-001:database-architecture",
  createdAt: 100,
  deadlineAt: 10_000,
  ...overrides
});

test("execution envelope starts requested with stable correlation and no lease", () => {
  const execution = create();
  assert.equal(execution.status, "REQUESTED");
  assert.equal(execution.attempt, 0);
  assert.equal(execution.missionId, "mission-001");
  assert.equal(execution.leaseOwner, null);
  assert.equal(execution.outputRef, null);
  assert.equal(Object.isFrozen(execution), true);
});

test("claim is bounded, increments attempts, and blocks a second live claimant", () => {
  const requested = create();
  const claimed = claimExecution(requested, { workerId: "worker-a", now: 200, leaseMs: 500 });
  assert.equal(claimed.ok, true);
  assert.equal(claimed.execution.status, "CLAIMED");
  assert.equal(claimed.execution.attempt, 1);
  assert.equal(claimed.execution.leaseExpiresAt, 700);
  assert.deepEqual(claimExecution(claimed.execution, { workerId: "worker-b", now: 300, leaseMs: 500 }), {
    ok: false, reason: "ALREADY_CLAIMED"
  });
});

test("expired lease permits deterministic reclaim but never beyond the deadline", () => {
  const first = claimExecution(create(), { workerId: "worker-a", now: 200, leaseMs: 500 }).execution;
  assert.equal(leaseIsExpired(first, 700), true);
  const second = claimExecution(first, { workerId: "worker-b", now: 700, leaseMs: 500 }).execution;
  assert.equal(second.leaseOwner, "worker-b");
  assert.equal(second.attempt, 2);
  assert.equal(second.leaseExpiresAt, 1_200);
});

test("lease renewal is owner-bound, active-only and capped by the deadline", () => {
  const claimed = claimExecution(create({ deadlineAt: 900 }), { workerId: "worker-a", now: 200, leaseMs: 200 }).execution;
  const renewed = renewExecutionLease(claimed, { workerId: "worker-a", now: 300, leaseMs: 1_000 });
  assert.equal(renewed.ok, true);
  assert.equal(renewed.execution.leaseExpiresAt, 900);
  assert.deepEqual(renewExecutionLease(claimed, { workerId: "worker-b", now: 300, leaseMs: 100 }), {
    ok: false, reason: "LEASE_OWNER_MISMATCH"
  });
  assert.deepEqual(renewExecutionLease(claimed, { workerId: "worker-a", now: 400, leaseMs: 100 }), {
    ok: false, reason: "LEASE_EXPIRED"
  });
});

test("lifecycle requires a persisted output reference before success", () => {
  const claimed = claimExecution(create(), { workerId: "worker-a", now: 200, leaseMs: 500 }).execution;
  const running = transitionExecution(claimed, { to: "RUNNING", now: 250, workerId: "worker-a" }).execution;
  assert.deepEqual(transitionExecution(running, { to: "SUCCEEDED", now: 300, workerId: "worker-a" }), {
    ok: false, reason: "OUTPUT_REQUIRED"
  });
  const done = transitionExecution(running, { to: "SUCCEEDED", now: 300, workerId: "worker-a", outputRef: "local://report-1" });
  assert.equal(done.execution.status, "SUCCEEDED");
  assert.equal(done.execution.finishedAt, 300);
  assert.equal(done.execution.leaseOwner, null);
  assert.deepEqual(transitionExecution(done.execution, { to: "FAILED", now: 301, workerId: "worker-a" }), {
    ok: false, reason: "INVALID_TRANSITION"
  });
});

test("expired lease and deadline are finalized without requiring the stale worker", () => {
  const claimed = claimExecution(create(), { workerId: "worker-a", now: 200, leaseMs: 100 }).execution;
  const leaseExpired = expireExecution(claimed, 300);
  assert.equal(leaseExpired.ok, true);
  assert.equal(leaseExpired.execution.status, "EXPIRED");
  assert.equal(leaseExpired.execution.errorCode, "LEASE_EXPIRED");
  assert.equal(leaseExpired.execution.leaseOwner, null);
  assert.deepEqual(expireExecution(claimed, 250), { ok: false, reason: "NOT_EXPIRED" });

  const longLease = claimExecution(create({ deadlineAt: 350 }), { workerId: "worker-b", now: 200, leaseMs: 500 }).execution;
  const deadlineExpired = expireExecution(longLease, 350);
  assert.equal(deadlineExpired.execution.errorCode, "DEADLINE_EXPIRED");
  assert.equal(deadlineExpired.execution.status, "EXPIRED");
});

test("failure retry is bounded, idempotency key is preserved, and deadline is enforced", () => {
  const claimed = claimExecution(create(), { workerId: "worker-a", now: 200, leaseMs: 500 }).execution;
  const failed = transitionExecution(claimed, { to: "FAILED", now: 300, workerId: "worker-a", errorCode: "MODEL_TIMEOUT" }).execution;
  const retry = retryExecution(failed, { now: 400, maxAttempts: 2 });
  assert.equal(retry.ok, true);
  assert.equal(retry.execution.status, "REQUESTED");
  assert.equal(retry.execution.idempotencyKey, failed.idempotencyKey);
  const secondClaim = claimExecution(retry.execution, { workerId: "worker-b", now: 500, leaseMs: 500 }).execution;
  const secondFailure = transitionExecution(secondClaim, { to: "FAILED", now: 600, workerId: "worker-b" }).execution;
  assert.deepEqual(retryExecution(secondFailure, { now: 700, maxAttempts: 2 }), {
    ok: false, reason: "ATTEMPTS_EXHAUSTED"
  });
});

test("permission filter fails closed and only retains approved read-only scopes", () => {
  const grants = ["project.read", "github.read", "files.write", "deploy.production", "secrets.read", "project.read"];
  assert.deepEqual(filterExecutionPermissions({ granted: grants }), []);
  assert.deepEqual(filterExecutionPermissions({ granted: grants, agentEnabled: true, ownerAal2: true }), [
    "github.read", "project.read"
  ]);
  assert.deepEqual(filterExecutionPermissions({ granted: grants, agentEnabled: false, ownerAal2: true }), []);
});

test("lease owner mismatch and lease expiry cannot mutate an execution", () => {
  const claimed = claimExecution(create(), { workerId: "worker-a", now: 200, leaseMs: 100 }).execution;
  assert.deepEqual(transitionExecution(claimed, { to: "RUNNING", now: 220, workerId: "worker-b" }), { ok: false, reason: "LEASE_OWNER_MISMATCH" });
  assert.deepEqual(transitionExecution(claimed, { to: "RUNNING", now: 300, workerId: "worker-a" }), { ok: false, reason: "LEASE_EXPIRED" });
});

test("invalid inputs and expired deadlines fail closed", () => {
  assert.throws(() => create({ deadlineAt: 100 }), /deadlineAt/);
  const execution = create();
  assert.deepEqual(claimExecution(execution, { workerId: "worker-a", now: 10_000, leaseMs: 100 }), {
    ok: false, reason: "DEADLINE_EXPIRED"
  });
  assert.deepEqual(transitionExecution(execution, { to: "RUNNING", now: 200 }), {
    ok: false, reason: "INVALID_TRANSITION"
  });
});
