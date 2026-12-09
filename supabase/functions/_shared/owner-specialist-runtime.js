/**
 * Deterministic, side-effect-free execution lifecycle primitives.
 *
 * This module is a local contract engine only. It does not claim atomic
 * persistence, queue delivery, worker isolation, or production activation.
 */

export const EXECUTION_STATES = Object.freeze([
  "REQUESTED", "CLAIMED", "RUNNING", "SUCCEEDED", "FAILED", "CANCELLED", "EXPIRED"
]);

const TERMINAL = new Set(["SUCCEEDED", "FAILED", "CANCELLED", "EXPIRED"]);
const SAFE_READ_PERMISSIONS = new Set([
  "project.read", "task.read", "registry.read", "architecture.read",
  "documentation.read", "github.read", "logs.read"
]);

function requireText(value, field) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError(`${field} must be a non-empty string`);
  }
  return value.trim();
}

function requireTime(value, field) {
  if (!Number.isFinite(value) || value < 0) {
    throw new TypeError(`${field} must be a non-negative finite timestamp`);
  }
  return value;
}

export function createExecutionEnvelope(input) {
  if (!input || typeof input !== "object") throw new TypeError("input is required");
  const createdAt = requireTime(input.createdAt, "createdAt");
  const deadlineAt = requireTime(input.deadlineAt, "deadlineAt");
  if (deadlineAt <= createdAt) throw new RangeError("deadlineAt must be after createdAt");
  return Object.freeze({
    executionId: requireText(input.executionId, "executionId"),
    taskId: requireText(input.taskId, "taskId"),
    missionId: requireText(input.missionId, "missionId"),
    ownerId: requireText(input.ownerId, "ownerId"),
    agentKey: requireText(input.agentKey, "agentKey"),
    parentAgentKey: input.parentAgentKey == null ? null : requireText(input.parentAgentKey, "parentAgentKey"),
    idempotencyKey: requireText(input.idempotencyKey, "idempotencyKey"),
    mode: input.mode === "CONSULTATIVE" ? "CONSULTATIVE" : "ISOLATED",
    status: "REQUESTED",
    attempt: 0,
    createdAt,
    deadlineAt,
    startedAt: null,
    finishedAt: null,
    leaseOwner: null,
    leaseExpiresAt: null,
    outputRef: null,
    errorCode: null
  });
}

export function leaseIsExpired(execution, now) {
  requireTime(now, "now");
  return execution?.leaseExpiresAt != null && execution.leaseExpiresAt <= now;
}

export function claimExecution(execution, { workerId, now, leaseMs }) {
  requireText(workerId, "workerId");
  requireTime(now, "now");
  if (!Number.isFinite(leaseMs) || leaseMs <= 0) throw new RangeError("leaseMs must be positive");
  if (!execution || TERMINAL.has(execution.status)) return { ok: false, reason: "TERMINAL" };
  if (now >= execution.deadlineAt) return { ok: false, reason: "DEADLINE_EXPIRED" };
  const reclaimable = ["CLAIMED", "RUNNING"].includes(execution.status) && leaseIsExpired(execution, now);
  if (execution.status !== "REQUESTED" && !reclaimable) return { ok: false, reason: "ALREADY_CLAIMED" };
  return {
    ok: true,
    execution: Object.freeze({
      ...execution,
      status: "CLAIMED",
      attempt: execution.attempt + 1,
      leaseOwner: workerId,
      leaseExpiresAt: Math.min(now + leaseMs, execution.deadlineAt),
      startedAt: execution.startedAt ?? now
    })
  };
}

export function renewExecutionLease(execution, { workerId, now, leaseMs }) {
  requireText(workerId, "workerId");
  requireTime(now, "now");
  if (!Number.isFinite(leaseMs) || leaseMs <= 0) throw new RangeError("leaseMs must be positive");
  if (!execution || !["CLAIMED", "RUNNING"].includes(execution.status)) {
    return { ok: false, reason: "NOT_ACTIVE" };
  }
  if (execution.leaseOwner !== workerId) return { ok: false, reason: "LEASE_OWNER_MISMATCH" };
  if (execution.leaseExpiresAt == null || execution.leaseExpiresAt <= now) {
    return { ok: false, reason: "LEASE_EXPIRED" };
  }
  if (now >= execution.deadlineAt) return { ok: false, reason: "DEADLINE_EXPIRED" };
  return {
    ok: true,
    execution: Object.freeze({
      ...execution,
      leaseExpiresAt: Math.min(now + leaseMs, execution.deadlineAt)
    })
  };
}

const NEXT = Object.freeze({
  CLAIMED: new Set(["RUNNING", "FAILED", "CANCELLED", "EXPIRED"]),
  RUNNING: new Set(["SUCCEEDED", "FAILED", "CANCELLED", "EXPIRED"])
});

export function transitionExecution(execution, { to, now, workerId, outputRef = null, errorCode = null }) {
  requireTime(now, "now");
  if (!execution || !NEXT[execution.status]?.has(to)) {
    return { ok: false, reason: "INVALID_TRANSITION" };
  }
  if (typeof workerId !== "string" || workerId !== execution.leaseOwner) return { ok: false, reason: "LEASE_OWNER_MISMATCH" };
  if (execution.leaseExpiresAt == null || execution.leaseExpiresAt <= now) return { ok: false, reason: "LEASE_EXPIRED" };
  if (now >= execution.deadlineAt && to !== "EXPIRED" && to !== "CANCELLED") {
    return { ok: false, reason: "DEADLINE_EXPIRED" };
  }
  if (to === "SUCCEEDED" && (typeof outputRef !== "string" || !outputRef.trim())) {
    return { ok: false, reason: "OUTPUT_REQUIRED" };
  }
  return {
    ok: true,
    execution: Object.freeze({
      ...execution,
      status: to,
      outputRef: to === "SUCCEEDED" ? outputRef : null,
      errorCode: to === "FAILED" || to === "EXPIRED" ? (errorCode || to) : null,
      finishedAt: TERMINAL.has(to) ? now : null,
      leaseOwner: TERMINAL.has(to) ? null : execution.leaseOwner,
      leaseExpiresAt: TERMINAL.has(to) ? null : execution.leaseExpiresAt
    })
  };
}

export function expireExecution(execution, now) {
  requireTime(now, "now");
  if (!execution || !["CLAIMED", "RUNNING"].includes(execution.status)) {
    return { ok: false, reason: "NOT_ACTIVE" };
  }
  const deadlineReached = now >= execution.deadlineAt;
  const leaseExpired = leaseIsExpired(execution, now);
  if (!deadlineReached && !leaseExpired) return { ok: false, reason: "NOT_EXPIRED" };
  return {
    ok: true,
    execution: Object.freeze({
      ...execution,
      status: "EXPIRED",
      errorCode: deadlineReached ? "DEADLINE_EXPIRED" : "LEASE_EXPIRED",
      finishedAt: now,
      leaseOwner: null,
      leaseExpiresAt: null,
      outputRef: null
    })
  };
}

export function retryExecution(execution, { now, maxAttempts }) {
  requireTime(now, "now");
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) throw new RangeError("maxAttempts must be >= 1");
  if (execution?.status !== "FAILED") return { ok: false, reason: "NOT_FAILED" };
  if (execution.attempt >= maxAttempts) return { ok: false, reason: "ATTEMPTS_EXHAUSTED" };
  if (now >= execution.deadlineAt) return { ok: false, reason: "DEADLINE_EXPIRED" };
  return {
    ok: true,
    execution: Object.freeze({
      ...execution,
      status: "REQUESTED",
      leaseOwner: null,
      leaseExpiresAt: null,
      startedAt: null,
      finishedAt: null,
      outputRef: null,
      errorCode: null
    })
  };
}

/**
 * A fail-closed local permission filter. Production must fetch current grants
 * from a trusted server-side source for every execution; this helper is not
 * an authorization boundary.
 */
export function filterExecutionPermissions({ granted = [], agentEnabled = false, ownerAal2 = false } = {}) {
  if (!agentEnabled || !ownerAal2 || !Array.isArray(granted)) return [];
  return [...new Set(granted.filter(permission => SAFE_READ_PERMISSIONS.has(permission)))].sort();
}
