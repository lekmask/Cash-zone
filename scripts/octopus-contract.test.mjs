import test from "node:test";
import assert from "node:assert/strict";
import {
  OCTOPUS_IDENTITY_KEY,
  createOctopusEnvelope,
  getOctopusActionPreflight,
  isUuid
} from "../src/octopus/octopus-contract.js";

const eventId = "a7a7a7a7-1111-4111-8111-a7a7a7a7a7a7";
const conversationId = "b8b8b8b8-2222-4222-8222-b8b8b8b8b8b8";

test("creates a shared-identity envelope for either surface", () => {
  const event = createOctopusEnvelope({
    eventId, conversationId, surface: "owner_workspace",
    eventType: "USER_MESSAGE", actorId: "owner-session",
    content: "Bonjour Octopus"
  });
  assert.equal(event.identity_key, OCTOPUS_IDENTITY_KEY);
  assert.equal(event.conversation_id, conversationId);
  assert.equal(event.surface, "owner_workspace");
  assert.equal(event.content, "Bonjour Octopus");
});

test("rejects malformed identifiers and unsupported surfaces", () => {
  assert.equal(isUuid(conversationId), true);
  assert.equal(isUuid("not-a-uuid"), false);
  assert.throws(() => createOctopusEnvelope({
    eventId, conversationId: "bad", surface: "unknown",
    eventType: "USER_MESSAGE", actorId: "owner", content: "Hi"
  }), /conversationId/);
  assert.throws(() => createOctopusEnvelope({
    eventId, conversationId, surface: "unknown",
    eventType: "USER_MESSAGE", actorId: "owner", content: "Hi"
  }), /surface/);
});

test("rejects oversized content and invalid mission references", () => {
  assert.throws(() => createOctopusEnvelope({
    eventId, conversationId, surface: "cash_zone",
    eventType: "USER_MESSAGE", actorId: "owner",
    content: "x".repeat(12001)
  }), /size limit/);
  assert.throws(() => createOctopusEnvelope({
    eventId, conversationId, surface: "cash_zone",
    eventType: "AGENT_REPORT", actorId: "foreman",
    content: "Rapport", missionId: "bad"
  }), /missionId/);
});

test("marks protected actions as requiring OWNER approval", () => {
  assert.deepEqual(getOctopusActionPreflight("production.deploy"), {
    allowed: false, requiresOwnerApproval: true, reason: "OWNER_APPROVAL_REQUIRED"
  });
  assert.equal(
    getOctopusActionPreflight("production.deploy", { ownerApprovalId: "approval-1" }).allowed,
    false
  );
});

test("does not mistake ordinary actions for authorization", () => {
  assert.deepEqual(getOctopusActionPreflight("conversation.read"), {
    allowed: true, requiresOwnerApproval: false, reason: "SERVER_PERMISSION_CHECK_REQUIRED"
  });
  assert.equal(getOctopusActionPreflight("bad action").allowed, false);
});
