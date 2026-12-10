import test from "node:test";
import assert from "node:assert/strict";
import { signSchedulerPayload, verifySchedulerPayload, canonicalSchedulerMessage } from "./src/signature.js";

const secret = "a".repeat(64);
const requestId = "123e4567-e89b-42d3-a456-426614174000";
const timestamp = String(Date.now());
const body = JSON.stringify({ invocation_id: requestId, scheduled_at: new Date(Number(timestamp)).toISOString(), cron: "*/15 * * * *" });

test("HMAC v2 signs the canonical method, path, timestamp, UUID and SHA-256 body digest", async () => {
  const canonical = await canonicalSchedulerMessage(timestamp, requestId, body);
  assert.match(canonical, /^v2\nPOST\n\/functions\/v1\/owner-agent-scheduler\n\d{13}\n[0-9a-f-]{36}\n[0-9a-f]{64}$/);
  const signature = await signSchedulerPayload(secret, timestamp, requestId, body);
  assert.match(signature, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(await verifySchedulerPayload({ secret, timestamp, requestId, body, signature }), true);
});

test("rejects body tampering, wrong key and legacy v1 signatures", async () => {
  const signature = await signSchedulerPayload(secret, timestamp, requestId, body);
  assert.equal(await verifySchedulerPayload({ secret, timestamp, requestId, body: body + " ", signature }), false);
  assert.equal(await verifySchedulerPayload({ secret: "b".repeat(64), timestamp, requestId, body, signature }), false);
  const legacy = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const oldBytes = await crypto.subtle.sign("HMAC", legacy, new TextEncoder().encode(timestamp + "." + requestId + "." + body));
  const oldSignature = Buffer.from(oldBytes).toString("base64url");
  assert.equal(await verifySchedulerPayload({ secret, timestamp, requestId, body, signature: oldSignature }), false);
});

test("enforces the two-minute window, strict v4 UUID, signature encoding and payload size", async () => {
  const signature = await signSchedulerPayload(secret, timestamp, requestId, body);
  assert.equal(await verifySchedulerPayload({ secret, timestamp: String(Date.now() - 120001), requestId, body, signature }), false);
  assert.equal(await verifySchedulerPayload({ secret, timestamp, requestId: "123e4567-e89b-12d3-a456-426614174000", body, signature }), false);
  assert.equal(await verifySchedulerPayload({ secret, timestamp, requestId, body, signature: "x".repeat(42) }), false);
  assert.equal(await verifySchedulerPayload({ secret, timestamp, requestId, body: "x".repeat(2049), signature }), false);
  assert.equal(await verifySchedulerPayload({ secret: "short", timestamp, requestId, body, signature }), false);
});
