import test from "node:test";
import assert from "node:assert/strict";
import { signSchedulerPayload, verifySchedulerPayload } from "./src/signature.js";

const secret = "a".repeat(64);
const timestamp = String(Date.now());
const requestId = "123e4567-e89b-12d3-a456-426614174000";
const body = JSON.stringify({ invocation_id: requestId, scheduled_at: new Date(Number(timestamp)).toISOString(), cron: "*/15 * * * *" });

test("accepts a correctly signed current scheduler payload", async () => {
  const signature = await signSchedulerPayload(secret, timestamp, requestId, body);
  assert.equal(await verifySchedulerPayload({ secret, timestamp, requestId, body, signature }), true);
});

test("rejects a modified payload", async () => {
  const signature = await signSchedulerPayload(secret, timestamp, requestId, body);
  assert.equal(await verifySchedulerPayload({ secret, timestamp, requestId, body: body + " ", signature }), false);
});

test("rejects an incorrect secret", async () => {
  const signature = await signSchedulerPayload(secret, timestamp, requestId, body);
  assert.equal(await verifySchedulerPayload({ secret: "b".repeat(64), timestamp, requestId, body, signature }), false);
});

test("rejects stale timestamps and malformed request IDs", async () => {
  const stale = String(Date.now() - 6 * 60 * 1000);
  const staleSignature = await signSchedulerPayload(secret, stale, requestId, body);
  assert.equal(await verifySchedulerPayload({ secret, timestamp: stale, requestId, body, signature: staleSignature }), false);
  const signature = await signSchedulerPayload(secret, timestamp, requestId, body);
  assert.equal(await verifySchedulerPayload({ secret, timestamp, requestId: "bad", body, signature }), false);
  assert.equal(await verifySchedulerPayload({ secret, timestamp, requestId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", body, signature }), false);
  const future = String(Date.now() + 6 * 60 * 1000);
  const futureSignature = await signSchedulerPayload(secret, future, requestId, body);
  assert.equal(await verifySchedulerPayload({ secret, timestamp: future, requestId, body, signature: futureSignature }), false);
});

test("rejects short secrets and oversized payloads", async () => {
  assert.equal(await verifySchedulerPayload({ secret: "short", timestamp, requestId, body, signature: "x".repeat(43) }), false);
  assert.equal(await verifySchedulerPayload({ secret, timestamp, requestId, body: "x".repeat(2049), signature: "x".repeat(43) }), false);
});
