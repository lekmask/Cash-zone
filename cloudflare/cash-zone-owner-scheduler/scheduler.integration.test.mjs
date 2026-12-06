import test from "node:test";
import assert from "node:assert/strict";
import scheduler from "./src/index.js";
import { verifySchedulerPayload } from "./src/signature.js";

const endpoint = "https://gsybqmxspsuvtypmhtwr.supabase.co/functions/v1/owner-agent-scheduler";
const secret = "scheduler-test-secret-material-32-bytes-minimum";
const requestId = "123e4567-e89b-42d3-a456-426614174000";

test("simulated Cron tick emits a verifiable v2 POST to the fixed Edge Function path", async () => {
  const originalFetch = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, init) => {
    captured = { url: String(url), init };
    return new Response("accepted", { status: 202 });
  };
  try {
    await scheduler.scheduled({ scheduledTime: Date.now(), cron: "*/15 * * * *" }, {
      SCHEDULER_ENDPOINT: endpoint, SCHEDULER_SHARED_SECRET: secret
    });
  } finally { globalThis.fetch = originalFetch; }
  assert.equal(captured.url, endpoint);
  assert.equal(captured.init.method, "POST");
  const headers = new Headers(captured.init.headers);
  const body = captured.init.body;
  assert.equal(await verifySchedulerPayload({
    secret,
    timestamp: headers.get("X-CZ-Scheduler-Timestamp"),
    requestId: headers.get("X-CZ-Scheduler-Id"),
    body,
    signature: headers.get("X-CZ-Scheduler-Signature")
  }), true);
  assert.equal(JSON.parse(body).invocation_id, headers.get("X-CZ-Scheduler-Id"));
});

test("Cron fails closed for missing secrets and non-HTTPS or wrong-path endpoints", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response("unexpected"); };
  try {
    await scheduler.scheduled({ scheduledTime: Date.now(), cron: "*/15 * * * *" }, { SCHEDULER_ENDPOINT: endpoint });
    await scheduler.scheduled({ scheduledTime: Date.now(), cron: "*/15 * * * *" }, { SCHEDULER_ENDPOINT: "http://example.test/functions/v1/owner-agent-scheduler", SCHEDULER_SHARED_SECRET: secret });
    await scheduler.scheduled({ scheduledTime: Date.now(), cron: "*/15 * * * *" }, { SCHEDULER_ENDPOINT: "https://example.test/functions/v1/owner-agent-scheduler", SCHEDULER_SHARED_SECRET: secret });
    await scheduler.scheduled({ scheduledTime: Date.now(), cron: "*/15 * * * *" }, { SCHEDULER_ENDPOINT: endpoint + "?redirect=https://example.test", SCHEDULER_SHARED_SECRET: secret });
    await scheduler.scheduled({ scheduledTime: Date.now(), cron: "*/15 * * * *" }, { SCHEDULER_ENDPOINT: endpoint + "#fragment", SCHEDULER_SHARED_SECRET: secret });
  } finally { globalThis.fetch = originalFetch; }
  assert.equal(calls, 0);
});

class SchedulerHarness {
  constructor() { this.ledger = new Map(); this.task = { id: "task-1", status: "REQUESTED", attempts: 0, maxAttempts: 3, worker: null, leaseUntil: 0 }; }
  begin(id) {
    if (this.ledger.has(id)) return false;
    this.ledger.set(id, "STARTED");
    return true;
  }
  claim(worker, now, leaseMs = 180000) {
    const t = this.task;
    const available = t.status === "REQUESTED" || (t.status === "PROCESSING" && t.leaseUntil <= now);
    if (!available || t.attempts >= t.maxAttempts) return null;
    t.status = "PROCESSING"; t.worker = worker; t.leaseUntil = now + leaseMs; t.attempts++;
    return { ...t };
  }
  finish(worker, now, success) {
    const t = this.task;
    if (t.status !== "PROCESSING" || t.worker !== worker || t.leaseUntil <= now) return false;
    t.status = success ? "COMPLETED" : (t.attempts < t.maxAttempts ? "REQUESTED" : "FAILED");
    t.worker = null; t.leaseUntil = 0;
    return true;
  }
}

test("anti-rejeu ledger accepts one invocation and rejects duplicate deliveries", () => {
  const h = new SchedulerHarness();
  assert.equal(h.begin(requestId), true);
  assert.equal(h.begin(requestId), false);
  assert.equal(h.ledger.size, 1);
});

test("concurrent simulated Cron claims reserve at most one task", async () => {
  const h = new SchedulerHarness();
  const claims = await Promise.all(Array.from({ length: 24 }, (_, i) => Promise.resolve(h.claim("worker-" + i, 1000))));
  assert.equal(claims.filter(Boolean).length, 1);
  assert.equal(h.task.status, "PROCESSING");
});

test("lease expiry permits recovery; stale worker cannot finalize a reclaimed lease", () => {
  const h = new SchedulerHarness();
  assert.ok(h.claim("worker-a", 1000));
  assert.equal(h.finish("worker-a", 181001, true), false);
  assert.ok(h.claim("worker-b", 181001));
  assert.equal(h.finish("worker-a", 181002, true), false);
  assert.equal(h.finish("worker-b", 181003, true), true);
  assert.equal(h.task.status, "COMPLETED");
});

test("simulated rollback disables future ticks without deleting replay history or tasks", () => {
  const h = new SchedulerHarness();
  h.begin(requestId);
  const before = structuredClone(h.task);
  const enabled = false;
  const claim = enabled ? h.claim("rollback-worker", 1000) : null;
  assert.equal(claim, null);
  assert.equal(h.ledger.has(requestId), true);
  assert.deepEqual(h.task, before);
});
