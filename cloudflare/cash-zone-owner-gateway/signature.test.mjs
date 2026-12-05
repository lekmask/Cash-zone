import test from "node:test";
import assert from "node:assert/strict";
import { signRuntimePayload } from "./src/signature.js";

test("runtime signature is url-safe and bound to timestamp, request id and body", async () => {
  const secret = "a".repeat(48);
  const timestamp = "1796500000000";
  const requestId = "e9c25bd0-60b0-4b54-a41a-5f9787c06b0a";
  const body = JSON.stringify({ invocation_id: requestId, scheduled_at: "2026-12-05T00:00:00Z" });
  const signature = await signRuntimePayload(secret, timestamp, requestId, body);
  assert.match(signature, /^[A-Za-z0-9_-]{40,60}$/);
  assert.notEqual(signature, await signRuntimePayload(secret, timestamp, requestId, body + " "));
  assert.notEqual(signature, await signRuntimePayload(secret, timestamp, "00000000-0000-4000-8000-000000000000", body));
});
