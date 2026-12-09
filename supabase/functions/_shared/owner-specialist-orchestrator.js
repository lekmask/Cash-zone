/**
 * Local deterministic parent/child coordinator with snapshot/restore.
 *
 * The synchronous revision check simulates compare-and-swap in one JS
 * process. JSON snapshots simulate durable restart/recovery in tests only.
 * This is NOT a cross-process atomic store, production queue or auth boundary.
 */
import {
  createExecutionEnvelope,
  claimExecution,
  renewExecutionLease,
  transitionExecution,
  expireExecution,
  filterExecutionPermissions
} from "./owner-specialist-runtime.js";

const SNAPSHOT_VERSION = 2;
const ACTIVE = new Set(["CLAIMED", "RUNNING"]);
const TERMINAL = new Set(["SUCCEEDED", "FAILED", "CANCELLED", "EXPIRED"]);
const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
const text = (value, field) => {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(`${field} must be non-empty`);
  return value.trim();
};

function emptyState() {
  return { schemaVersion: SNAPSHOT_VERSION, revision: 0, executions: [], contexts: [], events: [], queue: [] };
}

function validateSnapshot(snapshot) {
  if (!snapshot || snapshot.schemaVersion !== SNAPSHOT_VERSION ||
      !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0 ||
      !Array.isArray(snapshot.executions) || !Array.isArray(snapshot.contexts) ||
      !Array.isArray(snapshot.events) || !Array.isArray(snapshot.queue)) {
    throw new TypeError("Invalid local runtime snapshot");
  }
  const ids = new Set();
  const idempotency = new Set();
  const validStatuses = new Set(["REQUESTED", "CLAIMED", "RUNNING", "SUCCEEDED", "FAILED", "CANCELLED", "EXPIRED"]);
  for (const execution of snapshot.executions) {
    if (!execution || typeof execution.executionId !== "string" || !execution.executionId.trim() ||
        ids.has(execution.executionId)) throw new TypeError("Duplicate or missing executionId");
    for (const field of ["taskId", "missionId", "ownerId", "agentKey", "idempotencyKey"]) {
      if (typeof execution[field] !== "string" || !execution[field].trim()) throw new TypeError("Invalid execution field: " + field);
    }
    if (!validStatuses.has(execution.status) || !Number.isSafeInteger(execution.attempt) || execution.attempt < 0 ||
        !Number.isFinite(execution.createdAt) || !Number.isFinite(execution.deadlineAt) ||
        execution.deadlineAt <= execution.createdAt) throw new TypeError("Invalid execution lifecycle data");
    const active = ACTIVE.has(execution.status);
    const terminal = TERMINAL.has(execution.status);
    if (execution.status === "REQUESTED" &&
        (execution.leaseOwner != null || execution.leaseExpiresAt != null || execution.startedAt != null ||
         execution.finishedAt != null || execution.outputRef != null || execution.errorCode != null)) {
      throw new TypeError("Invalid REQUESTED execution lease state");
    }
    if (active &&
        (typeof execution.leaseOwner !== "string" || !execution.leaseOwner.trim() ||
         !Number.isFinite(execution.leaseExpiresAt) || !Number.isFinite(execution.startedAt) ||
         execution.startedAt < execution.createdAt || execution.leaseExpiresAt <= execution.startedAt ||
         execution.leaseExpiresAt > execution.deadlineAt || execution.finishedAt != null ||
         execution.outputRef != null || execution.errorCode != null)) {
      throw new TypeError("Invalid active execution lease state");
    }
    if (terminal &&
        (execution.leaseOwner != null || execution.leaseExpiresAt != null ||
         !Number.isFinite(execution.finishedAt) || execution.finishedAt < execution.createdAt)) {
      throw new TypeError("Invalid terminal execution state");
    }
    if (execution.status === "SUCCEEDED" &&
        (typeof execution.outputRef !== "string" || !execution.outputRef.trim() || execution.errorCode != null)) {
      throw new TypeError("Invalid successful execution output");
    }
    if (terminal && execution.status !== "SUCCEEDED" && execution.outputRef != null) {
      throw new TypeError("Terminal non-success execution cannot retain output");
    }
    assertJsonSafe(execution);
    ids.add(execution.executionId);
    const key = execution.ownerId + ":" + execution.idempotencyKey;
    if (idempotency.has(key)) throw new TypeError("Duplicate idempotency key in snapshot");
    idempotency.add(key);
  }
  const contexts = new Set();
  for (const context of snapshot.contexts) {
    if (!context || !ids.has(context.executionId) || contexts.has(context.executionId) ||
        !context.privateMemory || typeof context.privateMemory !== "object" || Array.isArray(context.privateMemory) ||
        !context.sharedInputs || typeof context.sharedInputs !== "object" || Array.isArray(context.sharedInputs) ||
        !(context.checkpoint === null || (context.checkpoint && typeof context.checkpoint === "object" && !Array.isArray(context.checkpoint)))) {
      throw new TypeError("Orphan or duplicate execution context; malformed execution context");
    }
    assertJsonSafe(context);
    contexts.add(context.executionId);
  }
  if (contexts.size !== ids.size) throw new TypeError("Missing execution context");
  const byId = new Map(snapshot.executions.map(item => [item.executionId, item]));
  const queued = new Set();
  for (const entry of snapshot.queue) {
    const execution = byId.get(entry?.executionId);
    if (!execution || execution.status !== "REQUESTED" || queued.has(entry.executionId) ||
        !Number.isFinite(entry.enqueuedAt) || !Number.isFinite(entry.priority)) {
      throw new TypeError("Invalid local queue entry");
    }
    queued.add(entry.executionId);
  }
  for (const execution of snapshot.executions) {
    if ((execution.status === "REQUESTED") !== queued.has(execution.executionId)) {
      throw new TypeError("Queue and requested execution state diverged");
    }
    if (!execution.parentExecutionId) {
      if (execution.parentAgentKey != null) throw new TypeError("Root execution cannot name a parent agent");
      continue;
    }
    const parent = byId.get(execution.parentExecutionId);
    if (!parent || parent.executionId === execution.executionId ||
        parent.ownerId !== execution.ownerId || parent.missionId !== execution.missionId ||
        parent.agentKey !== execution.parentAgentKey) throw new TypeError("Invalid parent-child relationship");
    if (TERMINAL.has(parent.status) && !TERMINAL.has(execution.status)) {
      throw new TypeError("Terminal parent cannot have non-terminal child execution");
    }
  }
  for (const execution of snapshot.executions) {
    let cursor = execution;
    const path = new Set();
    while (cursor?.parentExecutionId) {
      if (path.has(cursor.executionId)) throw new TypeError("Cycle detected in execution hierarchy");
      path.add(cursor.executionId);
      cursor = byId.get(cursor.parentExecutionId);
    }
  }
  assertJsonSafe(snapshot.events);
}

function assertJsonSafe(value, depth = 0) {
  if (depth > 12) throw new RangeError("Payload nesting exceeds limit");
  if (value === null || ["string", "boolean"].includes(typeof value)) return;
  if (typeof value === "number" && Number.isFinite(value)) return;
  if (Array.isArray(value)) {
    if (value.length > 500) throw new RangeError("Payload array exceeds limit");
    value.forEach(item => assertJsonSafe(item, depth + 1));
    return;
  }
  if (typeof value !== "object" ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new TypeError("Payload must contain plain JSON objects only");
  }
  const entries = Object.entries(value);
  if (entries.length > 100) throw new RangeError("Payload object exceeds limit");
  for (const [key, item] of entries) {
    if (/secret|password|credential|api[_-]?key|access[_-]?token|refresh[_-]?token/i.test(key) ||
        ["__proto__", "prototype", "constructor"].includes(key)) {
      throw new TypeError("Sensitive fields or unsafe fields cannot enter runtime context");
    }
    assertJsonSafe(item, depth + 1);
  }
}

export class LocalDurableRuntimeStore {
  #state;
  #idempotency;

  constructor(snapshot = null) {
    this.#state = snapshot ? clone(snapshot) : emptyState();
    if (this.#state.schemaVersion === 1 && !this.#state.queue) {
      this.#state.schemaVersion = SNAPSHOT_VERSION;
      this.#state.queue = this.#state.executions
        .filter(item => item.status === "REQUESTED")
        .map(item => ({ executionId: item.executionId, enqueuedAt: item.createdAt, priority: 0 }));
    }
    validateSnapshot(this.#state);
    this.#idempotency = new Map(this.#state.executions.map(item => [
      `${item.ownerId}:${item.idempotencyKey}`, item.executionId
    ]));
  }

  get revision() { return this.#state.revision; }

  snapshot() { return clone(this.#state); }

  #commit(expectedRevision, mutate) {
    if (expectedRevision !== this.#state.revision) return { ok: false, reason: "REVISION_CONFLICT", revision: this.#state.revision };
    const next = clone(this.#state);
    const result = mutate(next);
    if (result?.ok === false) return result;
    next.revision += 1;
    validateSnapshot(next);
    this.#state = next;
    this.#idempotency = new Map(next.executions.map(item => [
      `${item.ownerId}:${item.idempotencyKey}`, item.executionId
    ]));
    return { ...result, revision: next.revision };
  }

  getExecution(executionId) {
    const found = this.#state.executions.find(item => item.executionId === executionId);
    return found ? clone(found) : null;
  }

  listChildren(parentExecutionId) {
    return clone(this.#state.executions.filter(item => item.parentExecutionId === parentExecutionId));
  }

  listQueue() {
    return clone([...this.#state.queue].sort((a, b) =>
      b.priority - a.priority || a.enqueuedAt - b.enqueuedAt ||
      a.executionId.localeCompare(b.executionId)
    ));
  }

  claimNext({ workerId, now, leaseMs }, expectedRevision = this.revision) {
    const expiredQueued = this.#state.queue
      .filter(entry => {
        const execution = this.#state.executions.find(item => item.executionId === entry.executionId);
        return execution && now >= execution.deadlineAt;
      })
      .map(entry => entry.executionId);
    if (expiredQueued.length) {
      const cleaned = this.#commit(expectedRevision, state => {
        for (const executionId of expiredQueued) {
          const index = state.executions.findIndex(item => item.executionId === executionId);
          if (index < 0 || state.executions[index].status !== "REQUESTED") continue;
          state.executions[index] = Object.freeze({ ...state.executions[index], status: "EXPIRED",
            finishedAt: now, errorCode: "DEADLINE_EXPIRED", leaseOwner: null, leaseExpiresAt: null, outputRef: null });
          state.events.push({ type: "EXECUTION_EXPIRED", executionId, at: now, source: "QUEUE_DEADLINE" });
        }
        state.queue = state.queue.filter(entry => !expiredQueued.includes(entry.executionId));
        return { ok: true, expired: expiredQueued };
      });
      if (!cleaned.ok) return cleaned;      return { ok: false, reason: "DEADLINE_EXPIRED", expired: expiredQueued, revision: cleaned.revision };
    }
    return this.#commit(expectedRevision, state => {      const ordered = [...state.queue].sort((a, b) =>
        b.priority - a.priority || a.enqueuedAt - b.enqueuedAt ||
        a.executionId.localeCompare(b.executionId)
      );
      const next = ordered[0];
      if (!next) return { ok: false, reason: "QUEUE_EMPTY" };
      const index = state.executions.findIndex(item => item.executionId === next.executionId);
      if (index < 0) return { ok: false, reason: "EXECUTION_NOT_FOUND" };
      const claimed = claimExecution(state.executions[index], { workerId, now, leaseMs });
      if (!claimed.ok) return claimed;
      state.executions[index] = claimed.execution;
      state.queue = state.queue.filter(item => item.executionId !== next.executionId);
      state.events.push({ type: "EXECUTION_CLAIMED", executionId: next.executionId, workerId, attempt: claimed.execution.attempt, at: now, source: "LOCAL_QUEUE" });
      return { ok: true, execution: clone(claimed.execution) };
    });
  }


  cancelExecution(executionId, { ownerId, ownerAal2 = false, now, reason = "OWNER_CANCELLED" }, expectedRevision = this.revision) {
    if (!Number.isFinite(now) || now < 0) throw new TypeError("now must be a non-negative finite timestamp");
    text(ownerId, "ownerId");
    text(reason, "reason");
    return this.#commit(expectedRevision, state => {
      const root = state.executions.find(item => item.executionId === executionId);
      if (!root) return { ok: false, reason: "EXECUTION_NOT_FOUND" };
      if (root.ownerId !== ownerId) return { ok: false, reason: "OWNER_MISMATCH" };
      if (ownerAal2 !== true) return { ok: false, reason: "AAL2_REQUIRED" };
      const descendants = new Set([executionId]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const item of state.executions) {
          if (item.parentExecutionId && descendants.has(item.parentExecutionId) && !descendants.has(item.executionId)) {
            descendants.add(item.executionId);
            changed = true;
          }
        }
      }
      const cancelled = [];
      for (let index = 0; index < state.executions.length; index += 1) {
        const item = state.executions[index];
        if (!descendants.has(item.executionId) || TERMINAL.has(item.status)) continue;
        state.executions[index] = Object.freeze({ ...item, status: "CANCELLED", finishedAt: now,
          leaseOwner: null, leaseExpiresAt: null, outputRef: null, errorCode: reason });
        state.events.push({ type: "EXECUTION_CANCELLED", executionId: item.executionId, reason, at: now });
        cancelled.push(item.executionId);
      }
      state.queue = state.queue.filter(entry => !descendants.has(entry.executionId));
      return { ok: true, cancelled };
    });
  }

  buildHierarchyReport(rootExecutionId) {
    const byParent = new Map();
    for (const execution of this.#state.executions) {
      const key = execution.parentExecutionId ?? null;
      if (!byParent.has(key)) byParent.set(key, []);
      byParent.get(key).push(execution);
    }
    const visited = new Set();
    const statuses = ["REQUESTED", "CLAIMED", "RUNNING", "SUCCEEDED", "FAILED", "CANCELLED", "EXPIRED"];
    const build = execution => {
      if (visited.has(execution.executionId)) throw new TypeError("Cycle detected in execution hierarchy");
      visited.add(execution.executionId);
      const children = (byParent.get(execution.executionId) ?? [])
        .sort((a, b) => a.createdAt - b.createdAt || a.executionId.localeCompare(b.executionId))
        .map(build);
      const descendantCounts = Object.fromEntries(statuses.map(status => [
        status, children.reduce((sum, child) => sum + (child.status === status ? 1 : 0) + child.descendantCounts[status], 0)
      ]));
      return { executionId: execution.executionId, taskId: execution.taskId, agentKey: execution.agentKey,
        status: execution.status, attempt: execution.attempt, outputRef: execution.outputRef,
        errorCode: execution.errorCode, checkpointId: this.readCheckpoint(execution.executionId)?.checkpointId ?? null,
        childCount: children.length, descendantCounts, children };
    };
    const root = this.getExecution(rootExecutionId);
    if (!root) return null;
    const tree = build(root);
    return { missionId: root.missionId, ownerId: root.ownerId, rootExecutionId,
      generatedAtRevision: this.revision, tree,
      totals: Object.fromEntries(statuses.map(status => [status,
        (tree.status === status ? 1 : 0) + tree.descendantCounts[status]])) };
  }

  createExecution(input, expectedRevision = this.revision) {
    const idempotencyKey = text(input?.idempotencyKey, "idempotencyKey");
    const envelope = createExecutionEnvelope(input);
    const parentExecutionId = input.parentExecutionId == null ? null : text(input.parentExecutionId, "parentExecutionId");
    if (parentExecutionId) {
      const parent = this.getExecution(parentExecutionId);
      if (!parent) return { ok: false, reason: "PARENT_NOT_FOUND" };
      if (parent.ownerId !== envelope.ownerId || parent.missionId !== envelope.missionId ||
          parent.agentKey !== envelope.parentAgentKey || parent.executionId === envelope.executionId) {
        return { ok: false, reason: "PARENT_SCOPE_MISMATCH" };
      }
    } else if (envelope.parentAgentKey) {
      return { ok: false, reason: "PARENT_EXECUTION_REQUIRED" };
    }

    const lookup = `${envelope.ownerId}:${idempotencyKey}`;
    const existingId = this.#idempotency.get(lookup);
    if (existingId) {
      const existing = this.getExecution(existingId);
      const sameIntent = existing.taskId === envelope.taskId &&
        existing.missionId === envelope.missionId &&
        existing.agentKey === envelope.agentKey &&
        existing.parentAgentKey === envelope.parentAgentKey &&
        existing.parentExecutionId === parentExecutionId;
      return sameIntent
        ? { ok: true, duplicate: true, execution: existing, revision: this.revision }
        : { ok: false, reason: "IDEMPOTENCY_CONFLICT" };
    }

    if (parentExecutionId) {
      const parent = this.getExecution(parentExecutionId);
      if (!parent || parent.status !== "RUNNING") return { ok: false, reason: "PARENT_NOT_RUNNING" };
    }

    const execution = Object.freeze({ ...envelope, parentExecutionId });
    const result = this.#commit(expectedRevision, state => {
      if (state.executions.some(item => item.executionId === execution.executionId)) {
        return { ok: false, reason: "EXECUTION_ID_EXISTS" };
      }
      state.executions.push(execution);
      state.contexts.push({ executionId: execution.executionId, privateMemory: {}, sharedInputs: {}, checkpoint: null });
      state.queue.push({ executionId: execution.executionId, enqueuedAt: execution.createdAt, priority: Number.isFinite(input.priority) ? input.priority : 0 });
      state.events.push({ type: "EXECUTION_REQUESTED", executionId: execution.executionId, at: execution.createdAt });
      return { ok: true, duplicate: false, execution: clone(execution) };
    });
    return result;
  }

  claim(executionId, options, expectedRevision = this.revision) {
    return this.#commit(expectedRevision, state => {
      const index = state.executions.findIndex(item => item.executionId === executionId);
      if (index < 0) return { ok: false, reason: "EXECUTION_NOT_FOUND" };
      const claimed = claimExecution(state.executions[index], options);
      if (!claimed.ok) return claimed;
      state.executions[index] = claimed.execution;
      state.queue = state.queue.filter(item => item.executionId !== executionId);
      state.events.push({ type: "EXECUTION_CLAIMED", executionId, workerId: options.workerId, attempt: claimed.execution.attempt, at: options.now });
      return { ok: true, execution: clone(claimed.execution) };
    });
  }

  start(executionId, options, expectedRevision = this.revision) {
    return this.#transition(executionId, { ...options, to: "RUNNING" }, expectedRevision);
  }

  transition(executionId, options, expectedRevision = this.revision) {
    return this.#transition(executionId, options, expectedRevision);
  }

  #transition(executionId, options, expectedRevision) {
    return this.#commit(expectedRevision, state => {
      const index = state.executions.findIndex(item => item.executionId === executionId);
      if (index < 0) return { ok: false, reason: "EXECUTION_NOT_FOUND" };
      if (TERMINAL.has(options.to) && state.executions.some(item =>
        item.parentExecutionId === executionId && !TERMINAL.has(item.status))) {
        return { ok: false, reason: "CHILDREN_INCOMPLETE" };
      }
      const changed = transitionExecution(state.executions[index], options);
      if (!changed.ok) return changed;
      state.executions[index] = changed.execution;
      state.events.push({ type: `EXECUTION_${options.to}`, executionId, workerId: options.workerId, at: options.now });
      return { ok: true, execution: clone(changed.execution) };
    });
  }

  renewLease(executionId, options, expectedRevision = this.revision) {
    return this.#commit(expectedRevision, state => {
      const index = state.executions.findIndex(item => item.executionId === executionId);
      if (index < 0) return { ok: false, reason: "EXECUTION_NOT_FOUND" };
      const renewed = renewExecutionLease(state.executions[index], options);
      if (!renewed.ok) return renewed;
      state.executions[index] = renewed.execution;
      state.events.push({ type: "LEASE_RENEWED", executionId, workerId: options.workerId, at: options.now });
      return { ok: true, execution: clone(renewed.execution) };
    });
  }

  checkpoint(executionId, { workerId, now, checkpointId, data }, expectedRevision = this.revision) {
    if (!Number.isFinite(now) || now < 0) throw new TypeError("now must be a non-negative finite timestamp");
    text(checkpointId, "checkpointId");
    assertJsonSafe(data);
    return this.#commit(expectedRevision, state => {
      const execution = state.executions.find(item => item.executionId === executionId);
      if (!execution) return { ok: false, reason: "EXECUTION_NOT_FOUND" };
      if (execution.status !== "RUNNING") return { ok: false, reason: "NOT_RUNNING" };
      if (execution.leaseOwner !== workerId) return { ok: false, reason: "LEASE_OWNER_MISMATCH" };
      if (execution.leaseExpiresAt == null || execution.leaseExpiresAt <= now) return { ok: false, reason: "LEASE_EXPIRED" };
      const context = state.contexts.find(item => item.executionId === executionId);
      context.checkpoint = { checkpointId, at: now, data: clone(data) };
      state.events.push({ type: "CHECKPOINT_SAVED", executionId, checkpointId, at: now });
      return { ok: true, checkpoint: clone(context.checkpoint) };
    });
  }
  readCheckpoint(executionId) {
    const context = this.#state.contexts.find(item => item.executionId === executionId);    return context?.checkpoint ? clone(context.checkpoint) : null;
  }

  writePrivateMemory(executionId, { workerId, now, key, value }, expectedRevision = this.revision) {
    if (!Number.isFinite(now) || now < 0) throw new TypeError("now must be a non-negative finite timestamp");
    text(key, "key");
    assertJsonSafe(value);
    return this.#commit(expectedRevision, state => {
      const execution = state.executions.find(item => item.executionId === executionId);
      if (!execution || execution.status !== "RUNNING") return { ok: false, reason: "NOT_RUNNING" };
      if (execution.leaseOwner !== workerId) return { ok: false, reason: "LEASE_OWNER_MISMATCH" };
      if (execution.leaseExpiresAt == null || execution.leaseExpiresAt <= now) return { ok: false, reason: "LEASE_EXPIRED" };
      const context = state.contexts.find(item => item.executionId === executionId);
      context.privateMemory[key] = clone(value);
      return { ok: true };
    });
  }

  readPrivateMemory(executionId, key, { workerId, now } = {}) {
    const execution = this.#state.executions.find(item => item.executionId === executionId);
    if (!execution || execution.status !== "RUNNING" || execution.leaseOwner !== workerId ||
        !Number.isFinite(now) || execution.leaseExpiresAt == null || execution.leaseExpiresAt <= now || execution.deadlineAt <= now) return null;
    const context = this.#state.contexts.find(item => item.executionId === executionId);
    return context && Object.hasOwn(context.privateMemory, key) ? clone(context.privateMemory[key]) : null;
  }

  shareExplicitInput(parentExecutionId, childExecutionId, { workerId, now, key, value }, expectedRevision = this.revision) {
    if (!Number.isFinite(now) || now < 0) throw new TypeError("now must be a non-negative finite timestamp");
    text(key, "key");
    assertJsonSafe(value);
    return this.#commit(expectedRevision, state => {
      const parent = state.executions.find(item => item.executionId === parentExecutionId);
      const child = state.executions.find(item => item.executionId === childExecutionId);
      if (!parent || !child || child.parentExecutionId !== parentExecutionId) return { ok: false, reason: "PARENT_CHILD_MISMATCH" };
      if (TERMINAL.has(child.status)) return { ok: false, reason: "CHILD_TERMINAL" };
      if (parent.status !== "RUNNING" || parent.leaseOwner !== workerId) return { ok: false, reason: "PARENT_LEASE_OWNER_MISMATCH" };
      if (parent.leaseExpiresAt == null || parent.leaseExpiresAt <= now) return { ok: false, reason: "LEASE_EXPIRED" };
      const childContext = state.contexts.find(item => item.executionId === childExecutionId);
      childContext.sharedInputs[key] = clone(value);
      state.events.push({ type: "EXPLICIT_INPUT_SHARED", executionId: childExecutionId, parentExecutionId, key, at: now });
      return { ok: true };
    });
  }

  readSharedInputs(executionId, { workerId, now } = {}) {
    const execution = this.#state.executions.find(item => item.executionId === executionId);
    if (!execution || execution.status !== "RUNNING" || execution.leaseOwner !== workerId ||
        !Number.isFinite(now) || execution.leaseExpiresAt == null || execution.leaseExpiresAt <= now || execution.deadlineAt <= now) return null;
    const context = this.#state.contexts.find(item => item.executionId === executionId);
    return context ? clone(context.sharedInputs) : null;
  }

  permissions(executionId, { workerId, now, granted, agentEnabled, ownerAal2 }) {
    const execution = this.getExecution(executionId);
    if (!execution || !ACTIVE.has(execution.status) || execution.leaseOwner !== workerId ||
        !Number.isFinite(now) || execution.leaseExpiresAt == null || execution.leaseExpiresAt <= now || execution.deadlineAt <= now) return [];
    return filterExecutionPermissions({ granted, agentEnabled, ownerAal2 });
  }

  recoverInterrupted({ now, maxAttempts = 3 }, expectedRevision = this.revision) {
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1) throw new RangeError("maxAttempts must be >= 1");
    if (!Number.isFinite(now) || now < 0) throw new TypeError("now must be a non-negative finite timestamp");
    return this.#commit(expectedRevision, state => {
      const recovered = [];
      for (let index = 0; index < state.executions.length; index += 1) {
        const execution = state.executions[index];
        if (!ACTIVE.has(execution.status)) continue;
        if (now < execution.deadlineAt && execution.leaseExpiresAt != null && execution.leaseExpiresAt > now) continue;
        if (now >= execution.deadlineAt) {
          const expired = expireExecution(execution, now);
          if (expired.ok) {
            state.executions[index] = expired.execution;
            state.events.push({ type: "EXECUTION_EXPIRED", executionId: execution.executionId, at: now });
            recovered.push({ executionId: execution.executionId, action: "EXPIRED" });
          }
          continue;
        }
        const context = state.contexts.find(item => item.executionId === execution.executionId);
        if (execution.attempt >= maxAttempts) {
          const expired = expireExecution(execution, now);
          state.executions[index] = expired.execution;
          state.events.push({ type: "RETRY_LIMIT_REACHED", executionId: execution.executionId, at: now });
          recovered.push({ executionId: execution.executionId, action: "RETRY_LIMIT_REACHED" });
          continue;
        }
        state.executions[index] = Object.freeze({
          ...execution, status: "REQUESTED", leaseOwner: null, leaseExpiresAt: null,
          startedAt: null, finishedAt: null, outputRef: null, errorCode: null
        });
        if (!state.queue.some(entry => entry.executionId === execution.executionId)) {
          state.queue.push({ executionId: execution.executionId, enqueuedAt: now, priority: 0 });
        }
        state.events.push({
          type: "EXECUTION_RECOVERED", executionId: execution.executionId,
          checkpointId: context?.checkpoint?.checkpointId ?? null, at: now
        });
        recovered.push({ executionId: execution.executionId, action: "REQUEUED", checkpointId: context?.checkpoint?.checkpointId ?? null });
      }
      return { ok: true, recovered };
    });
  }

  eventLog() { return clone(this.#state.events); }
}


/** Local-only deterministic worker harness; not a process or security sandbox. */
export class LocalWorkerSimulator {
  constructor({ workerId, leaseMs = 30000 }) {
    this.workerId = text(workerId, "workerId");
    if (!Number.isFinite(leaseMs) || leaseMs <= 0) throw new RangeError("leaseMs must be positive");
    this.leaseMs = leaseMs;
  }

  async runOnce(store, {
    now, clock = () => now, granted = [], agentEnabled = false, ownerAal2 = false,
    requiredPermissions = ["task.read"], maxAttempts = 3,
    handler = async execution => ({ outputRef: "local://" + execution.executionId + "/result" })
  } = {}) {
    const claimed = store.claimNext({ workerId: this.workerId, now, leaseMs: this.leaseMs });
    if (!claimed.ok) return claimed;
    const started = store.start(claimed.execution.executionId, { workerId: this.workerId, now });
    if (!started.ok) return started;
    const permissions = store.permissions(started.execution.executionId, {
      workerId: this.workerId, now, granted, agentEnabled, ownerAal2
    });
    if (!Array.isArray(requiredPermissions) || requiredPermissions.length === 0 ||
        !requiredPermissions.every(permission => typeof permission === "string" && permissions.includes(permission))) {
      const denied = store.transition(started.execution.executionId, {
        to: "FAILED", workerId: this.workerId, now, errorCode: "PERMISSION_DENIED"
      });
      return { ok: false, reason: "PERMISSION_DENIED", transition: denied };
    }
    const finalize = (to, finishedAt, extra = {}) => store.transition(started.execution.executionId, {
      to, workerId: this.workerId, now: finishedAt, ...extra
    });
    const staleOutcome = (transition, finishedAt) => {
      if (transition.ok) return null;
      const current = store.getExecution(started.execution.executionId);
      if (current?.status === "CANCELLED") return { ok: false, reason: "WORKER_CANCELLED", workerId: this.workerId, transition };
      if (current && ACTIVE.has(current.status) &&
          (transition.reason === "LEASE_EXPIRED" || transition.reason === "DEADLINE_EXPIRED")) {
        const recovery = store.recoverInterrupted({ now: finishedAt, maxAttempts });
        return { ok: false, reason: "WORKER_LEASE_LOST", workerId: this.workerId, transition, recovery };
      }
      return { ok: false, reason: "WORKER_FINALIZATION_REJECTED", workerId: this.workerId, transition };
    };
    try {
      const result = await handler(Object.freeze(clone(started.execution)));
      const finishedAt = clock();
      if (!Number.isFinite(finishedAt) || finishedAt < now) return { ok: false, reason: "INVALID_WORKER_CLOCK", workerId: this.workerId };
      if (!result || typeof result.outputRef !== "string" || !result.outputRef.trim()) {
        const failed = finalize("FAILED", finishedAt, { errorCode: "INVALID_WORKER_RESULT" });
        return staleOutcome(failed, finishedAt) ?? { ok: false, reason: "INVALID_WORKER_RESULT", transition: failed };
      }
      const completed = finalize("SUCCEEDED", finishedAt, { outputRef: result.outputRef });
      return staleOutcome(completed, finishedAt) ?? { ...completed, workerId: this.workerId };
    } catch (error) {
      const finishedAt = clock();
      if (!Number.isFinite(finishedAt) || finishedAt < now) return { ok: false, reason: "INVALID_WORKER_CLOCK", workerId: this.workerId };
      const failed = finalize("FAILED", finishedAt, { errorCode: error?.code || "WORKER_HANDLER_FAILED" });
      return staleOutcome(failed, finishedAt) ?? { ok: false, reason: "WORKER_HANDLER_FAILED", workerId: this.workerId, transition: failed };
    }
  }
}