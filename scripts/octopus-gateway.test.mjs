import test from "node:test";
import assert from "node:assert/strict";
import { validateOctopusAppend, validateOctopusLayout, isUuid } from "../supabase/functions/_shared/octopus-validation.js";

const userId = "a7a7a7a7-1111-4111-8111-a7a7a7a7a7a7";
const eventId = "b8b8b8b8-2222-4222-8222-b8b8b8b8b8b8";
const conversationId = "c9c9c9c9-3333-4333-8333-c9c9c9c9c9c9";
const base = {
  event_id: eventId, conversation_id: conversationId,
  surface: "cash_zone", event_type: "USER_MESSAGE",
  content: "Bonjour Octopus", metadata: { client_version: "test" }
};

test("accepts a user message and derives actor identity from the verified session", () => {
  const result = validateOctopusAppend(base, userId);
  assert.equal(result.ok, true);
  assert.equal(result.value.actor_id, userId);
  assert.equal(result.value.source, "octopus_ui");
  assert.equal(result.value.content, "Bonjour Octopus");
});

test("rejects malformed identifiers and unsupported surfaces", () => {
  assert.equal(isUuid(userId), true);
  assert.equal(isUuid("invalid"), false);
  assert.equal(validateOctopusAppend({ ...base, event_id: "invalid" }, userId).code, "INVALID_ID");
  assert.equal(validateOctopusAppend({ ...base, surface: "unknown" }, userId).code, "INVALID_SURFACE");
});

test("browser cannot forge assistant or agent events", () => {
  assert.equal(validateOctopusAppend({ ...base, event_type: "AGENT_REPORT" }, userId).code, "EVENT_TYPE_FORBIDDEN");
  assert.equal(validateOctopusAppend({ ...base, event_type: "ASSISTANT_MESSAGE" }, userId).code, "EVENT_TYPE_FORBIDDEN");
});

test("rejects oversized content and invalid actors", () => {
  assert.equal(validateOctopusAppend({ ...base, content: "x".repeat(12001) }, userId).code, "INVALID_CONTENT");
  assert.equal(validateOctopusAppend(base, "not-a-user-id").code, "INVALID_ACTOR");
});

test("bounds metadata and rejects empty messages", () => {
  const many = Object.fromEntries(Array.from({ length: 13 }, (_, index) => ["k" + index, true]));
  assert.equal(validateOctopusAppend({ ...base, metadata: many }, userId).code, "INVALID_METADATA");
  assert.equal(validateOctopusAppend({ ...base, content: "  " }, userId).code, "INVALID_CONTENT");
});

test("validates a shared widget layout and rejects unknown widgets", () => {
  const valid = validateOctopusLayout({
    order: ["agents", "status", "memory"],
    visible: { status: true, memory: false, agents: true }
  });
  assert.equal(valid.ok, true);
  assert.deepEqual(valid.value.order, ["agents", "status", "memory"]);
  assert.equal(valid.value.visible.memory, false);
  assert.equal(validateOctopusLayout({
    order: ["agents", "agents", "memory"],
    visible: { status: true, memory: true, agents: true }
  }).code, "INVALID_WIDGET_ORDER");
  assert.equal(validateOctopusLayout({
    order: ["agents", "status", "memory"],
    visible: { status: true, memory: "yes", agents: true }
  }).code, "INVALID_WIDGET_VISIBILITY");
});

import { readFileSync } from "node:fs";

const gatewaySource = readFileSync(new URL("../supabase/functions/octopus-gateway/index.ts", import.meta.url), "utf8");
const panelSource = readFileSync(new URL("../src/OctopusPanel.jsx", import.meta.url), "utf8");

test("shared history polling stays behind the owner-scoped gateway", () => {
  assert.match(panelSource, /setInterval\(pollHistory, 4000\)/);
  assert.match(panelSource, /clearInterval\(timer\)/);
  assert.match(panelSource, /invoke\(\{ action: "history", conversation_id: conversationId \}\)/);
  assert.doesNotMatch(panelSource, /from\(["']octopus_events["']\)/);
});

test("history endpoint returns the newest 200 events in chronological order", () => {
  assert.match(gatewaySource, /order\("created_at", \{ ascending: false \}\)[\s\S]*?order\("id", \{ ascending: false \}\)\.limit\(200\)/);
  assert.match(gatewaySource, /items: \(data \|\| \[\]\)\.reverse\(\)/);
});

test("gateway rejects JSON null, arrays and primitive request bodies before property access", () => {
  assert.match(gatewaySource, /if \(!body \|\| typeof body !== "object" \|\| Array\.isArray\(body\)\)/);
  assert.match(gatewaySource, /Invalid request body/);
});
