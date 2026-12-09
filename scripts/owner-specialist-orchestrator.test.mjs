import test from "node:test";
import assert from "node:assert/strict";
import { LocalDurableRuntimeStore, LocalWorkerSimulator } from "../supabase/functions/_shared/owner-specialist-orchestrator.js";

const rootInput = overrides => ({
  executionId: "parent-exec",
  taskId: "parent-task",
  missionId: "mission-42",
  ownerId: "owner-1",
  agentKey: "deputy-foreman",
  parentAgentKey: null,
  idempotencyKey: "mission-42:parent",
  createdAt: 100,
  deadlineAt: 10_000,
  ...overrides
});

function runningParent(store = new LocalDurableRuntimeStore()) {
  const created = store.createExecution(rootInput());
  assert.equal(created.ok, true);
  const claimed = store.claim("parent-exec", { workerId: "worker-parent", now: 110, leaseMs: 2_000 });
  assert.equal(claimed.ok, true);
  const started = store.start("parent-exec", { workerId: "worker-parent", now: 120 });
  assert.equal(started.ok, true);
  return store;
}

function childInput(overrides = {}) {
  return {
    executionId: "child-exec",
    taskId: "child-task",
    missionId: "mission-42",
    ownerId: "owner-1",
    agentKey: "database-architecture",
    parentAgentKey: "deputy-foreman",
    parentExecutionId: "parent-exec",
    idempotencyKey: "mission-42:database-architecture",
    createdAt: 130,
    deadlineAt: 9_000,
    ...overrides
  };
}

test("parent-child coordination requires a running, same-owner and same-mission parent", () => {
  const store = new LocalDurableRuntimeStore();
  assert.deepEqual(store.createExecution(childInput()), { ok: false, reason: "PARENT_NOT_FOUND" });
  store.createExecution(rootInput());
  assert.deepEqual(store.createExecution(childInput()), { ok: false, reason: "PARENT_NOT_RUNNING" });
  runningParent(store);
  assert.equal(store.createExecution(childInput()).ok, true);
  assert.deepEqual(store.createExecution(childInput({ executionId: "bad-child", ownerId: "other-owner" })), {
    ok: false, reason: "PARENT_SCOPE_MISMATCH"
  });
  assert.deepEqual(store.createExecution(childInput({ executionId: "bad-mission", missionId: "other-mission" })), {
    ok: false, reason: "PARENT_SCOPE_MISMATCH"
  });
  assert.deepEqual(store.createExecution(childInput({ executionId: "bad-parent", parentAgentKey: "wrong-parent" })), {
    ok: false, reason: "PARENT_SCOPE_MISMATCH"
  });
});

test("revision compare-and-swap permits only one simulated atomic claim", () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(rootInput());
  const revision = store.revision;
  const first = store.claim("parent-exec", { workerId: "worker-a", now: 110, leaseMs: 500 }, revision);
  const second = store.claim("parent-exec", { workerId: "worker-b", now: 110, leaseMs: 500 }, revision);
  assert.equal(first.ok, true);
  assert.deepEqual(second, { ok: false, reason: "REVISION_CONFLICT", revision: store.revision });
  assert.equal(store.getExecution("parent-exec").leaseOwner, "worker-a");
});

test("idempotency index survives snapshot export and restore", () => {
  const store = new LocalDurableRuntimeStore();
  const first = store.createExecution(rootInput());
  const restored = new LocalDurableRuntimeStore(JSON.parse(JSON.stringify(store.snapshot())));
  const duplicate = restored.createExecution(rootInput({ executionId: "different-id" }));
  assert.equal(duplicate.ok, true);
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.execution.executionId, first.execution.executionId);
  assert.equal(restored.snapshot().executions.length, 1);
  assert.deepEqual(restored.createExecution(rootInput({ taskId: "changed-intent" })), { ok: false, reason: "IDEMPOTENCY_CONFLICT" });
});

test("each child has a separate private memory namespace and receives only explicit parent inputs", () => {
  const store = runningParent();
  assert.equal(store.createExecution(childInput()).ok, true);
  assert.deepEqual(store.transition("parent-exec", { to: "SUCCEEDED", workerId: "worker-parent", now: 135, outputRef: "local://parent" }), { ok: false, reason: "CHILDREN_INCOMPLETE" });
  assert.deepEqual(store.transition("parent-exec", { to: "FAILED", workerId: "worker-parent", now: 135, errorCode: "PARENT_FAILURE" }), { ok: false, reason: "CHILDREN_INCOMPLETE" });
  store.claim("child-exec", { workerId: "worker-child", now: 140, leaseMs: 1_000 });
  store.start("child-exec", { workerId: "worker-child", now: 150 });

  assert.equal(store.writePrivateMemory("parent-exec", {
    workerId: "worker-parent", now: 160, key: "notes", value: { plan: "private parent note" }
  }).ok, true);
  assert.equal(store.writePrivateMemory("child-exec", {
    workerId: "worker-child", now: 160, key: "notes", value: { plan: "child-only note" }
  }).ok, true);
  assert.deepEqual(store.readPrivateMemory("parent-exec", "notes", { workerId: "worker-parent", now: 170 }), { plan: "private parent note" });
  assert.deepEqual(store.readPrivateMemory("child-exec", "notes", { workerId: "worker-child", now: 170 }), { plan: "child-only note" });
  assert.equal(store.readPrivateMemory("parent-exec", "notes", { workerId: "worker-child" }), null);
  assert.deepEqual(store.readSharedInputs("child-exec", { workerId: "worker-child", now: 170 }), {});

  assert.equal(store.shareExplicitInput("parent-exec", "child-exec", {
    workerId: "worker-parent", now: 170, key: "approved-task-brief", value: { scope: "read-only", task: "inspect schema" }
  }).ok, true);
  assert.deepEqual(store.readSharedInputs("child-exec", { workerId: "worker-child", now: 170 }), {
    "approved-task-brief": { scope: "read-only", task: "inspect schema" }
  });
  assert.equal(store.readSharedInputs("parent-exec", { workerId: "worker-parent", now: 170 }).hasOwnProperty("approved-task-brief"), false);
});

test("private context rejects stale workers and sensitive credential-shaped fields", () => {
  const store = runningParent();
  assert.equal(store.writePrivateMemory("parent-exec", {
    workerId: "intruder", now: 160, key: "x", value: "no"
  }).reason, "LEASE_OWNER_MISMATCH");
  assert.throws(() => store.writePrivateMemory("parent-exec", {
    workerId: "worker-parent", now: 160, key: "x", value: { api_key: "never-store" }
  }), /Sensitive fields/);
  assert.throws(() => store.shareExplicitInput("parent-exec", "parent-exec", {
    workerId: "worker-parent", now: 160, key: "secret", value: { access_token: "never-share" }
  }), /Sensitive fields/);
});

test("checkpoint survives simulated process restart and recovery requeues the interrupted child", () => {
  const store = runningParent();
  store.createExecution(childInput());
  store.claim("child-exec", { workerId: "worker-child", now: 140, leaseMs: 200 });
  store.start("child-exec", { workerId: "worker-child", now: 150 });
  const checkpoint = store.checkpoint("child-exec", {
    workerId: "worker-child", now: 160, checkpointId: "checkpoint-1",
    data: { phase: "schema-scan", completedItems: ["users", "profiles"] }
  });
  assert.equal(checkpoint.ok, true);

  const restarted = new LocalDurableRuntimeStore(JSON.parse(JSON.stringify(store.snapshot())));
  assert.deepEqual(restarted.readCheckpoint("child-exec"), {
    checkpointId: "checkpoint-1", at: 160,
    data: { phase: "schema-scan", completedItems: ["users", "profiles"] }
  });
  const recovery = restarted.recoverInterrupted({ now: 350, maxAttempts: 3 });
  assert.deepEqual(recovery.recovered, [{
    executionId: "child-exec", action: "REQUEUED", checkpointId: "checkpoint-1"
  }]);
  assert.equal(restarted.getExecution("child-exec").status, "REQUESTED");
  assert.deepEqual(restarted.listQueue().map(item => item.executionId), ["child-exec"]);
  const reclaimed = restarted.claim("child-exec", { workerId: "worker-child-2", now: 360, leaseMs: 500 });
  assert.equal(reclaimed.execution.attempt, 2);
  assert.deepEqual(restarted.readCheckpoint("child-exec").data.completedItems, ["users", "profiles"]);
});

test("recovery expires deadlines and stops retrying after the configured attempt cap", () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(rootInput({ deadlineAt: 300 }));
  store.claim("parent-exec", { workerId: "worker-a", now: 110, leaseMs: 500 });
  const expired = store.recoverInterrupted({ now: 300, maxAttempts: 3 });
  assert.deepEqual(expired.recovered, [{ executionId: "parent-exec", action: "EXPIRED" }]);
  assert.equal(store.getExecution("parent-exec").errorCode, "DEADLINE_EXPIRED");

  const retryStore = new LocalDurableRuntimeStore();
  retryStore.createExecution(rootInput());
  retryStore.claim("parent-exec", { workerId: "worker-a", now: 110, leaseMs: 100 });
  const exhausted = retryStore.recoverInterrupted({ now: 210, maxAttempts: 1 });
  assert.deepEqual(exhausted.recovered, [{ executionId: "parent-exec", action: "RETRY_LIMIT_REACHED" }]);
  assert.equal(retryStore.getExecution("parent-exec").status, "EXPIRED");
});

test("permissions are lease-bound, AAL2-gated and allowlisted on every request", () => {
  const store = runningParent();
  const grants = ["project.read", "github.read", "deploy.production", "billing.spend"];
  assert.deepEqual(store.permissions("parent-exec", {
    workerId: "intruder", now: 160, granted: grants, agentEnabled: true, ownerAal2: true
  }), []);
  assert.deepEqual(store.permissions("parent-exec", {
    workerId: "worker-parent", now: 160, granted: grants, agentEnabled: true, ownerAal2: false
  }), []);
  assert.deepEqual(store.permissions("parent-exec", {
    workerId: "worker-parent", now: 160, granted: grants, agentEnabled: true, ownerAal2: true
  }), ["github.read", "project.read"]);
});

test("snapshot validation rejects orphaned contexts and duplicate execution identifiers", () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(rootInput());
  const orphan = store.snapshot();
  orphan.contexts.push({ executionId: "missing", privateMemory: {}, sharedInputs: {}, checkpoint: null });
  assert.throws(() => new LocalDurableRuntimeStore(orphan), /Orphan or duplicate execution context/);
  const duplicate = store.snapshot();
  duplicate.executions.push({ ...duplicate.executions[0] });
  assert.throws(() => new LocalDurableRuntimeStore(duplicate), /Duplicate or missing executionId/);
});

test("runtime coordinator source is local-only and does not instantiate external clients", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../supabase/functions/_shared/owner-specialist-orchestrator.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /createClient\s*\(|fetch\s*\(|Deno\.env|process\.env/);
  assert.match(source, /snapshot\(\)/);
  assert.match(source, /recoverInterrupted\(/);
});


test("local queue is priority ordered, snapshot-restorable and removes claimed items", () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(rootInput({ priority: 1 }));
  store.createExecution(rootInput({
    executionId: "urgent-exec", taskId: "urgent-task", idempotencyKey: "urgent-key",
    agentKey: "security-rls", priority: 9, createdAt: 101
  }));
  assert.deepEqual(store.listQueue().map(item => item.executionId), ["urgent-exec", "parent-exec"]);
  const restored = new LocalDurableRuntimeStore(JSON.parse(JSON.stringify(store.snapshot())));
  const claimed = restored.claimNext({ workerId: "worker-urgent", now: 120, leaseMs: 500 });
  assert.equal(claimed.execution.executionId, "urgent-exec");
  assert.deepEqual(restored.listQueue().map(item => item.executionId), ["parent-exec"]);
});

test("simultaneous queue claims with one expected revision have one winner", async () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(rootInput());
  const revision = store.revision;
  const claims = await Promise.all([
    Promise.resolve().then(() => store.claimNext({ workerId: "worker-a", now: 110, leaseMs: 500 }, revision)),
    Promise.resolve().then(() => store.claimNext({ workerId: "worker-b", now: 110, leaseMs: 500 }, revision)),
    Promise.resolve().then(() => store.claimNext({ workerId: "worker-c", now: 110, leaseMs: 500 }, revision))
  ]);
  assert.equal(claims.filter(item => item.ok).length, 1);
  assert.equal(claims.filter(item => item.reason === "REVISION_CONFLICT").length, 2);
  assert.equal(store.getExecution("parent-exec").attempt, 1);
});

test("simulated worker completes tasks and reports handler failures without external access", async () => {
  const store = new LocalDurableRuntimeStore();
  store.createExecution(rootInput());
  store.createExecution(rootInput({
    executionId: "failure-exec", taskId: "failure-task", idempotencyKey: "failure-key",
    agentKey: "ci-quality", createdAt: 101
  }));
  const worker = new LocalWorkerSimulator({ workerId: "worker-sim", leaseMs: 500 });
  const success = await worker.runOnce(store, {
    now: 110, granted: ["task.read"], agentEnabled: true, ownerAal2: true
  });
  assert.equal(success.ok, true);
  assert.equal(store.getExecution("parent-exec").status, "SUCCEEDED");
  const failure = await worker.runOnce(store, {
    now: 120, granted: ["task.read"], agentEnabled: true, ownerAal2: true,
    handler: async () => { const error = new Error("simulated failure"); error.code = "MODEL_UNAVAILABLE"; throw error; }
  });
  assert.equal(failure.ok, false);
  assert.equal(store.getExecution("failure-exec").status, "FAILED");
  assert.equal(store.getExecution("failure-exec").errorCode, "MODEL_UNAVAILABLE");
  assert.deepEqual(await worker.runOnce(store, { now: 130 }), { ok: false, reason: "QUEUE_EMPTY" });
});

test("OWNER cancellation cascades to queued and running descendants and clears leases", () => {
  const store = runningParent();
  assert.equal(store.createExecution(childInput()).ok, true);
  store.claim("child-exec", { workerId: "worker-child", now: 140, leaseMs: 1_000 });
  store.start("child-exec", { workerId: "worker-child", now: 150 });
  assert.deepEqual(store.cancelExecution("parent-exec", { ownerId: "wrong-owner", ownerAal2: true, now: 160 }), {
    ok: false, reason: "OWNER_MISMATCH"
  });
  assert.deepEqual(store.cancelExecution("parent-exec", { ownerId: "owner-1", now: 160 }), {
    ok: false, reason: "AAL2_REQUIRED"
  });
  const cancelled = store.cancelExecution("parent-exec", { ownerId: "owner-1", ownerAal2: true, now: 160, reason: "OWNER_STOP" });
  assert.deepEqual(cancelled.cancelled.sort(), ["child-exec", "parent-exec"]);
  for (const id of cancelled.cancelled) {
    const execution = store.getExecution(id);
    assert.equal(execution.status, "CANCELLED");
    assert.equal(execution.leaseOwner, null);
    assert.equal(execution.leaseExpiresAt, null);
  }
  assert.equal(store.listQueue().length, 0);
});

test("hierarchical report aggregates specialist statuses and checkpoint references", () => {
  const store = runningParent();
  store.createExecution(childInput());
  store.claim("child-exec", { workerId: "worker-child", now: 140, leaseMs: 1_000 });
  store.start("child-exec", { workerId: "worker-child", now: 150 });
  store.checkpoint("child-exec", {
    workerId: "worker-child", now: 160, checkpointId: "child-checkpoint",
    data: { phase: "review" }
  });
  const report = store.buildHierarchyReport("parent-exec");
  assert.equal(report.missionId, "mission-42");
  assert.equal(report.tree.agentKey, "deputy-foreman");
  assert.equal(report.tree.children[0].agentKey, "database-architecture");
  assert.equal(report.tree.children[0].checkpointId, "child-checkpoint");
  assert.equal(report.totals.RUNNING, 2);
  assert.equal(report.totals.REQUESTED, 0);
});

test("cancelled executions stay terminal across recovery and snapshot restore", () => {
  const store = runningParent();
  store.createExecution(childInput());
  store.cancelExecution("parent-exec", { ownerId: "owner-1", ownerAal2: true, now: 180 });
  const restored = new LocalDurableRuntimeStore(JSON.parse(JSON.stringify(store.snapshot())));
  const recovery = restored.recoverInterrupted({ now: 500, maxAttempts: 3 });
  assert.deepEqual(recovery.recovered, []);
  assert.equal(restored.getExecution("child-exec").status, "CANCELLED");
  assert.equal(restored.listQueue().length, 0);
});


test("worker fails closed when AAL2, agent enablement or task permission is absent", async () => {
  for (const options of [
    { granted: ["task.read"], agentEnabled: true, ownerAal2: false },
    { granted: ["task.read"], agentEnabled: false, ownerAal2: true },
    { granted: ["project.read"], agentEnabled: true, ownerAal2: true }
  ]) {
    const store = new LocalDurableRuntimeStore();
    store.createExecution(rootInput());
    const worker = new LocalWorkerSimulator({ workerId: "worker-denied", leaseMs: 500 });
    let invoked = false;
    const result = await worker.runOnce(store, {
      now: 110, ...options,
      handler: async () => { invoked = true; return { outputRef: "local://should-not-run" }; }
    });
    assert.equal(result.reason, "PERMISSION_DENIED");
    assert.equal(invoked, false);
    assert.equal(store.getExecution("parent-exec").errorCode, "PERMISSION_DENIED");
  }
});
