import test from "node:test";
import assert from "node:assert/strict";
import { buildEnvironmentInventory, classifyEnvironmentObservation } from "./environment-awareness.js";

const now = Date.parse("2026-12-06T12:00:00.000Z");
const fresh = {
  observed_at: "2026-12-06T11:59:00.000Z",
  expires_at: "2026-12-06T12:05:00.000Z",
  source: "owner-gateway",
  environment: "staging",
  confidence: 0.95,
  state: "HEALTHY"
};

test("missing telemetry is UNKNOWN, never HEALTHY", () => {
  assert.equal(classifyEnvironmentObservation(null, now), "UNKNOWN");
  assert.equal(classifyEnvironmentObservation({ state: "HEALTHY" }, now), "UNKNOWN");
});

test("fresh signed-source metadata can report HEALTHY", () => {
  assert.equal(classifyEnvironmentObservation(fresh, now), "HEALTHY");
});

test("expired observations become STALE", () => {
  assert.equal(classifyEnvironmentObservation({ ...fresh, expires_at: "2026-12-06T11:59:30.000Z" }, now), "STALE");
});

test("low-confidence healthy observations are downgraded", () => {
  assert.equal(classifyEnvironmentObservation({ ...fresh, confidence: 0.4 }, now), "DEGRADED");
});

test("future or malformed timestamps remain UNKNOWN", () => {
  assert.equal(classifyEnvironmentObservation({ ...fresh, observed_at: "2026-12-06T12:01:00.000Z" }, now), "UNKNOWN");
  assert.equal(classifyEnvironmentObservation({ ...fresh, expires_at: "not-a-date" }, now), "UNKNOWN");
});

test("inventory keeps device records separate and omits sensitive fields", () => {
  const inventory = buildEnvironmentInventory([
    { id: "se-enrollment", kind: "device", label: "iPhone SE", observation: fresh },
    { id: "13-enrollment", kind: "device", label: "iPhone 13", observation: null }
  ], now);
  assert.deepEqual(inventory.map(item => item.state), ["HEALTHY", "UNKNOWN"]);
  assert.equal(inventory[0].id, "se-enrollment");
  assert.equal("token" in inventory[0], false);
  assert.equal("location" in inventory[0], false);
});

test("duplicate inventory identities are rejected", () => {
  assert.throws(() => buildEnvironmentInventory([
    { id: "device-1", kind: "device" },
    { id: "device-1", kind: "device" }
  ], now), /Duplicate environment inventory identity/);
});
