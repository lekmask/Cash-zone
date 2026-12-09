import test from "node:test";
import assert from "node:assert/strict";
import { LocalDurableRuntimeStore, LocalWorkerSimulator } from "../supabase/functions/_shared/owner-specialist-orchestrator.js";

const root = overrides => ({
  executionId: "root", taskId: "root-task", missionId: "adversarial-mission",
  ownerId: "owner-adversarial", agentKey: "deputy-foreman", parentAgentKey: null,
  idempotencyKey: "root-idem", createdAt: 10, deadlineAt: 10_000, ...overrides
});
const child = overrides => ({
  executionId: "child", taskId: "child-task", missionId: "adversarial-mission",
  ownerId: "owner-adversarial", agentKey: "security-rls", parentAgentKey: "deputy-foreman",
  parentExecutionId: "root", idempotencyKey: "child-idem", createdAt: 20,
  deadlineAt: 9_000, ...overrides
});
function start(store, id, workerId, now, leaseMs = 500) {
  const claimed = store.claim(id, { workerId, now, leaseMs });
  assert.equal(claimed.ok, true);
  const started = store.start(id, { workerId, now: now + 1 });
  assert.equal(started.ok, true);
  return started.execution;
}
function makeRunningParent() {
  const store = new LocalDurableRuntimeStore();
  assert.equal(store.createExecution(root()).ok, true);
  start(store, "root", "worker-root", 100, 2_000);
  return store;
}
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
const workerAccess = {
  granted: ["task.read"], agentEnabled: true, ownerAal2: true
};

test("concurrent duplicate submissions create one execution and return one idempotent replay", async () => {
  const store = new LocalDurableRuntimeStore();
  const results = await Promise.all([
    Promise.resolve().then(() => store.createExecution(root())),
    Promise.resolve().then(() => store.createExecution(root({ executionId: "root-replay" }))),
    Promise.resolve().then(() => store.createExecution(root({ executionId: "root-replay-2" })))
  ]);
  assert.equal(results.filter(result => result.ok && !result.duplicate).length, 1);
  assert.equal(results.filter(result => result.ok && result.duplicate).length, 2);
  assert.equal(store.snapshot().executions.length, 1);
  assert.equal(store.snapshot().queue.length, 1);
});

test("idempotency key cannot replay a different parent, mission, agent or task intent", () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(root());
  for (const changed of [
    { taskId: "forged-task" }, { missionId: "other-mission" },
    { agentKey: "other-agent" }, { parentAgentKey: "fake-parent" },
    { parentExecutionId: "unknown-parent" }
  ]) {
    const result = store.createExecution(root({ executionId: "replay-" + Object.keys(changed)[0], ...changed }));
    assert.equal(result.ok, false);
  }
  assert.equal(store.snapshot().executions.length, 1);
});

test("concurrent workers cannot claim the same queue item or execute its handler twice", async () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(root());
  const revision = store.revision;
  const claims = await Promise.all(Array.from({ length: 12 }, (_, index) =>
    Promise.resolve().then(() => store.claimNext({ workerId: "worker-" + index, now: 100, leaseMs: 500 }, revision))
  ));
  assert.equal(claims.filter(item => item.ok).length, 1);
  assert.equal(claims.filter(item => item.reason === "REVISION_CONFLICT").length, 11);
  assert.equal(store.getExecution("root").attempt, 1);

  const otherStore = new LocalDurableRuntimeStore();
  otherStore.createExecution(root());
  const gate = deferred();
  let handlerCalls = 0;
  const firstWorker = new LocalWorkerSimulator({ workerId: "worker-first", leaseMs: 500 });
  const secondWorker = new LocalWorkerSimulator({ workerId: "worker-second", leaseMs: 500 });
  const running = firstWorker.runOnce(otherStore, {
    now: 100, ...workerAccess,
    handler: async () => { handlerCalls += 1; await gate.promise; return { outputRef: "local://once" }; }
  });
  const second = await secondWorker.runOnce(otherStore, { now: 100, ...workerAccess });
  assert.equal(second.reason, "QUEUE_EMPTY");
  gate.resolve();
  assert.equal((await running).ok, true);
  assert.equal(handlerCalls, 1);
});

test("expired leases are reclaimed by a new worker and stale worker cannot finalize or write", () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(root());
  start(store, "root", "worker-old", 100, 50);
  const reclaimed = store.claim("root", { workerId: "worker-new", now: 151, leaseMs: 500 });
  assert.equal(reclaimed.ok, true);
  assert.equal(reclaimed.execution.attempt, 2);
  assert.equal(store.start("root", { workerId: "worker-new", now: 152 }).ok, true);
  assert.equal(store.transition("root", {
    to: "SUCCEEDED", workerId: "worker-old", now: 153, outputRef: "local://stale"
  }).reason, "LEASE_OWNER_MISMATCH");
  assert.equal(store.writePrivateMemory("root", {
    workerId: "worker-old", now: 153, key: "stale", value: "must-not-write"
  }).reason, "LEASE_OWNER_MISMATCH");
  assert.equal(store.writePrivateMemory("root", {
    workerId: "worker-new", now: 153, key: "fresh", value: "allowed"
  }).ok, true);
  assert.equal(store.readPrivateMemory("root", "stale", { workerId: "worker-new", now: 154 }), null);
});

test("a worker that finishes after lease expiry is rejected and the task is safely requeued", async () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(root());
  const gate = deferred();
  let clockNow = 120;
  const worker = new LocalWorkerSimulator({ workerId: "slow-worker", leaseMs: 100 });
  const running = worker.runOnce(store, {
    now: 100, clock: () => clockNow, ...workerAccess,
    handler: async () => { await gate.promise; return { outputRef: "local://late-result" }; }
  });
  clockNow = 250;
  gate.resolve();
  const result = await running;
  assert.equal(result.reason, "WORKER_LEASE_LOST");
  assert.equal(store.getExecution("root").status, "REQUESTED");
  assert.equal(store.getExecution("root").outputRef, null);
  assert.deepEqual(store.listQueue().map(item => item.executionId), ["root"]);
});

test("a worker cannot resurrect a task cancelled while its handler is pending", async () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(root());
  const gate = deferred();
  const worker = new LocalWorkerSimulator({ workerId: "cancel-race-worker", leaseMs: 500 });
  const running = worker.runOnce(store, {
    now: 100, ...workerAccess,
    handler: async () => { await gate.promise; return { outputRef: "local://after-cancel" }; }
  });
  const cancelled = store.cancelExecution("root", {
    ownerId: "owner-adversarial", ownerAal2: true, now: 130, reason: "OWNER_STOP"
  });
  assert.deepEqual(cancelled.cancelled, ["root"]);
  gate.resolve();
  const result = await running;
  assert.equal(result.reason, "WORKER_CANCELLED");
  assert.equal(store.getExecution("root").status, "CANCELLED");
  assert.equal(store.getExecution("root").outputRef, null);
  assert.equal(store.listQueue().length, 0);
});

test("queued tasks past deadline expire and are removed instead of blocking the queue", () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(root({ deadlineAt: 50 }));
  store.createExecution(root({
    executionId: "next", taskId: "next-task", idempotencyKey: "next-idem",
    agentKey: "ci-quality", createdAt: 11, deadlineAt: 500
  }));
  const expired = store.claimNext({ workerId: "worker", now: 50, leaseMs: 100 });
  assert.equal(expired.reason, "DEADLINE_EXPIRED");
  assert.equal(store.getExecution("root").status, "EXPIRED");
  assert.deepEqual(store.listQueue().map(item => item.executionId), ["next"]);
  const next = store.claimNext({ workerId: "worker", now: 51, leaseMs: 100 });
  assert.equal(next.execution.executionId, "next");
});

test("recovery at the absolute deadline expires the task and never requeues it", () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(root({ deadlineAt: 200 }));
  start(store, "root", "worker", 100, 500);
  const result = store.recoverInterrupted({ now: 200, maxAttempts: 4 });
  assert.deepEqual(result.recovered, [{ executionId: "root", action: "EXPIRED" }]);
  assert.equal(store.getExecution("root").status, "EXPIRED");
  assert.equal(store.listQueue().length, 0);
});

test("corrupted snapshots reject duplicate queue entries, invalid states, secrets and malformed contexts", () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(root());
  const duplicateQueue = store.snapshot();
  duplicateQueue.queue.push({ ...duplicateQueue.queue[0] });
  assert.throws(() => new LocalDurableRuntimeStore(duplicateQueue), /Invalid local queue entry/);

  const badStatus = store.snapshot();
  badStatus.executions[0].status = "RUNNING_WITHOUT_LEASE";
  assert.throws(() => new LocalDurableRuntimeStore(badStatus), /Invalid execution lifecycle data/);

  const leakedSecret = store.snapshot();
  leakedSecret.contexts[0].privateMemory = { api_key: "must-not-load" };
  assert.throws(() => new LocalDurableRuntimeStore(leakedSecret), /Sensitive fields or unsafe fields/);

  const malformed = store.snapshot();
  malformed.contexts[0].sharedInputs = [];
  assert.throws(() => new LocalDurableRuntimeStore(malformed), /malformed execution context/);
});

test("corrupted snapshots reject hierarchy cycles and broken parent links", () => {
  const store = makeRunningParent();
  store.createExecution(child());
  const cycle = store.snapshot();
  cycle.executions.find(item => item.executionId === "root").parentExecutionId = "child";
  cycle.executions.find(item => item.executionId === "root").parentAgentKey = "security-rls";
  assert.throws(() => new LocalDurableRuntimeStore(cycle), /Cycle detected/);

  const broken = store.snapshot();
  broken.executions.find(item => item.executionId === "child").parentAgentKey = "not-the-parent";
  assert.throws(() => new LocalDurableRuntimeStore(broken), /Invalid parent-child relationship/);
});

test("corrupted snapshots reject terminal parents with active children", () => {
  const store = makeRunningParent();
  store.createExecution(child());
  const inconsistent = store.snapshot();
  const parent = inconsistent.executions.find(item => item.executionId === "root");
  parent.status = "SUCCEEDED";
  parent.leaseOwner = null;
  parent.leaseExpiresAt = null;
  parent.startedAt = 120;
  parent.finishedAt = 150;
  parent.errorCode = null;
  parent.outputRef = "local://invalid-parent-result";
  assert.throws(
    () => new LocalDurableRuntimeStore(inconsistent),
    /Terminal parent cannot have non-terminal child execution/
  );
});

test("three-level parent-child cancellation revokes every descendant lease", () => {
  const store = makeRunningParent();
  store.createExecution(child());
  start(store, "child", "worker-child", 120, 1_000);
  store.createExecution({
    executionId: "grandchild", taskId: "grandchild-task", missionId: "adversarial-mission",
    ownerId: "owner-adversarial", agentKey: "ci-quality", parentAgentKey: "security-rls",
    parentExecutionId: "child", idempotencyKey: "grandchild-idem", createdAt: 130, deadlineAt: 8_000
  });
  const result = store.cancelExecution("root", {
    ownerId: "owner-adversarial", ownerAal2: true, now: 140
  });
  assert.deepEqual(result.cancelled.sort(), ["child", "grandchild", "root"]);
  for (const id of result.cancelled) {
    const execution = store.getExecution(id);
    assert.equal(execution.status, "CANCELLED");
    assert.equal(execution.leaseOwner, null);
    assert.equal(execution.leaseExpiresAt, null);
  }
});

test("parent cannot mutate shared inputs after its child has reached a terminal state", () => {
  const store = makeRunningParent();
  store.createExecution(child());
  start(store, "child", "worker-child", 120, 1_000);
  const failed = store.transition("child", {
    to: "FAILED", workerId: "worker-child", now: 130, errorCode: "CHILD_FAILED"
  });
  assert.equal(failed.ok, true);
  const before = store.snapshot().contexts.find(context => context.executionId === "child").sharedInputs;
  const shared = store.shareExplicitInput("root", "child", {
    workerId: "worker-root", now: 140, key: "late-parent-instruction", value: { shouldNotApply: true }
  });
  assert.deepEqual(shared, { ok: false, reason: "CHILD_TERMINAL" });
  const after = store.snapshot().contexts.find(context => context.executionId === "child").sharedInputs;
  assert.deepEqual(after, before);
});

test("checkpoint and private memory survive restart but remain scoped to their execution", () => {
  const store = makeRunningParent();
  store.createExecution(child());
  start(store, "child", "worker-child", 120, 1_000);
  store.writePrivateMemory("child", {
    workerId: "worker-child", now: 130, key: "cursor", value: { offset: 7 }
  });
  store.checkpoint("child", {
    workerId: "worker-child", now: 131, checkpointId: "cp-adversarial",
    data: { phase: "resume", offset: 7 }
  });
  const restored = new LocalDurableRuntimeStore(JSON.parse(JSON.stringify(store.snapshot())));
  assert.deepEqual(restored.readCheckpoint("child").data, { phase: "resume", offset: 7 });
  assert.deepEqual(restored.readPrivateMemory("child", "cursor", { workerId: "worker-child", now: 132 }), { offset: 7 });
  start(restored, "child", "worker-reclaimed", 1_200, 1_000);
  assert.deepEqual(restored.readPrivateMemory("child", "cursor", { workerId: "worker-reclaimed", now: 1_201 }), { offset: 7 });
  assert.equal(restored.readPrivateMemory("root", "cursor", { workerId: "worker-reclaimed", now: 1_201 }), null);
});

test("permission bypass attempts cannot invoke worker handlers", async () => {
  for (const access of [
    { granted: ["task.read"], agentEnabled: true, ownerAal2: false },
    { granted: ["task.read"], agentEnabled: false, ownerAal2: true },
    { granted: ["secrets.read", "billing.spend", "deploy.production"], agentEnabled: true, ownerAal2: true }
  ]) {
    const store = new LocalDurableRuntimeStore();
    store.createExecution(root());
    const worker = new LocalWorkerSimulator({ workerId: "denied-worker", leaseMs: 500 });
    let invoked = false;
    const result = await worker.runOnce(store, {
      now: 100, ...access, requiredPermissions: ["task.read"],
      handler: async () => { invoked = true; return { outputRef: "local://forbidden" }; }
    });
    assert.equal(result.reason, "PERMISSION_DENIED");
    assert.equal(invoked, false);
    assert.equal(store.getExecution("root").errorCode, "PERMISSION_DENIED");
  }
  const store = new LocalDurableRuntimeStore();
  store.createExecution(root());
  const worker = new LocalWorkerSimulator({ workerId: "scope-worker", leaseMs: 500 });
  const result = await worker.runOnce(store, {
    now: 100, ...workerAccess, requiredPermissions: ["secrets.read"],
    handler: async () => ({ outputRef: "local://forbidden" })
  });
  assert.equal(result.reason, "PERMISSION_DENIED");

  const emptyPermissionStore = new LocalDurableRuntimeStore();
  emptyPermissionStore.createExecution(root());
  let emptyPermissionHandlerInvoked = false;
  const emptyPermissionResult = await worker.runOnce(emptyPermissionStore, {
    now: 100, ...workerAccess, requiredPermissions: [],
    handler: async () => {
      emptyPermissionHandlerInvoked = true;
      return { outputRef: "local://empty-permission-bypass" };
    }
  });
  assert.equal(emptyPermissionResult.reason, "PERMISSION_DENIED");
  assert.equal(emptyPermissionHandlerInvoked, false);
});

test("non-JSON objects and prototype-pollution keys are rejected from checkpoints", () => {
  const store = makeRunningParent();
  assert.throws(() => store.checkpoint("root", {
    workerId: "worker-root", now: 110, checkpointId: "date", data: new Date()
  }), /plain JSON objects/);
  const polluted = JSON.parse('{"__proto__":{"polluted":true}}');
  assert.throws(() => store.checkpoint("root", {
    workerId: "worker-root", now: 110, checkpointId: "polluted", data: polluted
  }), /unsafe fields/);
});

test("idempotency index survives snapshot restore and returned snapshots are defensive copies", () => {
  const store = new LocalDurableRuntimeStore();
  assert.equal(store.createExecution(root()).ok, true);
  const externalSnapshot = store.snapshot();
  const restored = new LocalDurableRuntimeStore(externalSnapshot);

  externalSnapshot.executions[0].taskId = "tampered-after-restore";
  externalSnapshot.queue.length = 0;
  assert.equal(restored.getExecution("root").taskId, "root-task");
  assert.equal(restored.listQueue().length, 1);

  const replay = restored.createExecution(root({ executionId: "new-id-after-restart" }));
  assert.equal(replay.ok, true);
  assert.equal(replay.duplicate, true);
  assert.equal(replay.execution.executionId, "root");
  assert.equal(restored.snapshot().executions.length, 1);

  const exported = restored.snapshot();
  exported.executions[0].taskId = "tampered-export";
  exported.events.length = 0;
  assert.equal(restored.getExecution("root").taskId, "root-task");
  assert.ok(restored.eventLog().length > 0);
});

test("lease expiry is exclusive at the exact boundary for renewals, checkpoints and memory writes", () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(root());
  start(store, "root", "boundary-worker", 100, 50);

  assert.equal(store.renewLease("root", {
    workerId: "boundary-worker", now: 150, leaseMs: 100
  }).reason, "LEASE_EXPIRED");
  assert.equal(store.checkpoint("root", {
    workerId: "boundary-worker", now: 150, checkpointId: "boundary", data: { step: 1 }
  }).reason, "LEASE_EXPIRED");
  assert.equal(store.writePrivateMemory("root", {
    workerId: "boundary-worker", now: 150, key: "boundary", value: "must-not-write"
  }).reason, "LEASE_EXPIRED");
  assert.equal(store.readPrivateMemory("root", "boundary", {
    workerId: "boundary-worker", now: 150
  }), null);

  const recovered = store.recoverInterrupted({ now: 150, maxAttempts: 3 });
  assert.deepEqual(recovered.recovered, [{ executionId: "root", action: "REQUEUED", checkpointId: null }]);
  assert.equal(store.getExecution("root").status, "REQUESTED");
  assert.deepEqual(store.listQueue().map(item => item.executionId), ["root"]);
});

test("worker completion exactly at the absolute deadline is rejected and expires the execution", async () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(root({ deadlineAt: 200 }));
  const worker = new LocalWorkerSimulator({ workerId: "deadline-boundary-worker", leaseMs: 1_000 });
  const result = await worker.runOnce(store, {
    now: 100, clock: () => 200, ...workerAccess,
    handler: async () => ({ outputRef: "local://must-not-complete" })
  });

  assert.equal(result.reason, "WORKER_LEASE_LOST");
  assert.equal(store.getExecution("root").status, "EXPIRED");
  assert.equal(store.getExecution("root").errorCode, "DEADLINE_EXPIRED");
  assert.equal(store.getExecution("root").outputRef, null);
  assert.equal(store.listQueue().length, 0);
});

test("snapshot validation rejects impossible lease and terminal lifecycle combinations", () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(root());
  const requestedWithLease = store.snapshot();
  requestedWithLease.executions[0].leaseOwner = "forged-worker";
  requestedWithLease.executions[0].leaseExpiresAt = 900;
  assert.throws(() => new LocalDurableRuntimeStore(requestedWithLease), /Invalid REQUESTED execution lease state/);

  const activeWithoutLease = store.snapshot();
  Object.assign(activeWithoutLease.executions[0], {
    status: "RUNNING", startedAt: 20, leaseOwner: null, leaseExpiresAt: null
  });
  assert.throws(() => new LocalDurableRuntimeStore(activeWithoutLease), /Invalid active execution lease state/);

  const successfulWithoutOutput = store.snapshot();
  Object.assign(successfulWithoutOutput.executions[0], {
    status: "SUCCEEDED", startedAt: 20, finishedAt: 30,
    leaseOwner: null, leaseExpiresAt: null
  });
  successfulWithoutOutput.queue = [];
  assert.throws(() => new LocalDurableRuntimeStore(successfulWithoutOutput), /Invalid successful execution output/);
});

test("snapshot restore preserves idempotency and snapshots cannot mutate live store state", () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(root());
  const external = store.snapshot();
  const restored = new LocalDurableRuntimeStore(external);
  external.executions[0].taskId = "tampered-outside";
  const replay = restored.createExecution(root({ executionId: "restored-replay" }));
  assert.equal(replay.ok, true);
  assert.equal(replay.duplicate, true);
  assert.equal(replay.execution.taskId, "root-task");

  const returned = restored.snapshot();
  returned.queue.length = 0;
  returned.executions[0].status = "FAILED";
  assert.equal(restored.listQueue().length, 1);
  assert.equal(restored.getExecution("root").status, "REQUESTED");
});

test("lease and deadline boundaries are closed at exact expiry timestamps", () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(root({ deadlineAt: 500 }));
  start(store, "root", "boundary-worker", 100, 50);
  assert.equal(store.writePrivateMemory("root", {
    workerId: "boundary-worker", now: 151, key: "at-expiry", value: true
  }).reason, "LEASE_EXPIRED");
  const recovered = store.recoverInterrupted({ now: 150, maxAttempts: 3 });
  assert.equal(recovered.recovered[0].action, "REQUEUED");

  const deadlineStore = new LocalDurableRuntimeStore();
  deadlineStore.createExecution(root({ deadlineAt: 500 }));
  start(deadlineStore, "root", "deadline-worker", 100, 1_000);
  assert.equal(deadlineStore.readPrivateMemory("root", "x", {
    workerId: "deadline-worker", now: 500
  }), null);
  const expired = deadlineStore.recoverInterrupted({ now: 500, maxAttempts: 3 });
  assert.equal(expired.recovered[0].action, "EXPIRED");
});

test("adversarial source guard proves the coordinator has no external clients or network calls", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../supabase/functions/_shared/owner-specialist-orchestrator.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /createClient\s*\(|fetch\s*\(|Deno\.env|process\.env/);
  assert.match(source, /Cycle detected in execution hierarchy/);
  assert.match(source, /WORKER_LEASE_LOST/);
  assert.match(source, /QUEUE_DEADLINE/);
});
