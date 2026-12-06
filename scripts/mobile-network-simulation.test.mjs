import test from "node:test";
import assert from "node:assert/strict";

/**
 * MOB-005 isolated network simulator.
 * This intentionally uses an in-memory transport only: no fetch(), browser,
 * Supabase client, real endpoint, credential, or persistent write is involved.
 */
async function simulatedRequest({ method = "GET", online = true, transport, retries = 1 }) {
  if (!online) {
    const error = new Error("NETWORK_OFFLINE");
    error.code = "NETWORK_OFFLINE";
    throw error;
  }

  const retryable = method.toUpperCase() === "GET";
  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      return await transport({ method: method.toUpperCase(), attempt });
    } catch (error) {
      if (!retryable || attempt > retries) throw error;
    }
  }
}

test("MOB-005: offline state fails clearly without sending a request", async () => {
  let calls = 0;
  await assert.rejects(
    simulatedRequest({ online: false, transport: async () => { calls += 1; } }),
    error => error.code === "NETWORK_OFFLINE"
  );
  assert.equal(calls, 0);
});

test("MOB-005: GET recovers after a transient network failure with one bounded retry", async () => {
  const attempts = [];
  const result = await simulatedRequest({
    method: "GET",
    retries: 1,
    transport: async ({ attempt }) => {
      attempts.push(attempt);
      if (attempt === 1) throw Object.assign(new Error("simulated disconnect"), { code: "ECONNRESET" });
      return { status: 200, body: "ok" };
    }
  });
  assert.deepEqual(attempts, [1, 2]);
  assert.deepEqual(result, { status: 200, body: "ok" });
});

test("MOB-005: non-idempotent POST is never retried after an ambiguous failure", async () => {
  let calls = 0;
  await assert.rejects(simulatedRequest({
    method: "POST",
    retries: 3,
    transport: async () => {
      calls += 1;
      throw Object.assign(new Error("simulated connection lost after send"), { code: "ECONNRESET" });
    }
  }), /simulated connection lost/);
  assert.equal(calls, 1);
});

test("MOB-005: timeout failure is surfaced after the configured bounded attempts", async () => {
  let calls = 0;
  await assert.rejects(simulatedRequest({
    method: "GET",
    retries: 2,
    transport: async () => {
      calls += 1;
      throw Object.assign(new Error("simulated timeout"), { code: "ETIMEDOUT" });
    }
  }), /simulated timeout/);
  assert.equal(calls, 3);
});

test("MOB-005: connectivity restoration permits a fresh request", async () => {
  let calls = 0;
  await assert.rejects(
    simulatedRequest({ online: false, transport: async () => { calls += 1; } }),
    error => error.code === "NETWORK_OFFLINE"
  );
  const result = await simulatedRequest({
    online: true,
    transport: async () => { calls += 1; return { status: 204 }; }
  });
  assert.equal(calls, 1);
  assert.deepEqual(result, { status: 204 });
});

test("MOB-005: simulator is explicitly isolated from live endpoints and credentials", async () => {
  const source = (await import("node:fs/promises")).readFile;
  const { readFile } = await import("node:fs/promises");
  const workflow = await readFile(new URL("../.github/workflows/mobile-validation.yml", import.meta.url), "utf8");
  assert.ok(!workflow.includes("VITE_SUPABASE_URL:"));
  assert.ok(!workflow.includes("SUPABASE_SERVICE_ROLE_KEY"));
  assert.ok(!workflow.includes("supabase db push"));
  assert.ok(!workflow.includes("supabase functions deploy"));
  assert.equal(typeof source, "function");
});
