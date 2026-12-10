/**
 * OCTOPUS message contract.
 *
 * This module performs shape validation and client-side preflight only.
 * It is NOT an authentication or authorization boundary: the server must
 * resolve the OWNER identity from the verified session and enforce every
 * permission and approval independently.
 */
export const OCTOPUS_IDENTITY_KEY = "octopus_owner";
export const OCTOPUS_SURFACES = Object.freeze(["cash_zone", "owner_workspace"]);
export const OCTOPUS_EVENT_TYPES = Object.freeze([
  "USER_MESSAGE",
  "ASSISTANT_MESSAGE",
  "AGENT_REPORT",
  "SYSTEM_EVENT"
]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_CONTENT_LENGTH = 12000;
const MAX_METADATA_KEYS = 24;
const OWNER_APPROVAL_ACTIONS = new Set([
  "production.write",
  "production.deploy",
  "production.migration",
  "secrets.write",
  "payments.execute",
  "withdrawals.execute",
  "agents.activate",
  "permissions.change",
  "provider.paid"
]);

export function isUuid(value) {
  return typeof value === "string" && UUID.test(value);
}

export function createOctopusEnvelope({
  eventId,
  conversationId,
  surface,
  eventType,
  actorId,
  content,
  missionId = null,
  taskId = null,
  source = "octopus_ui",
  metadata = {}
}) {
  if (!isUuid(eventId)) throw new TypeError("eventId must be a UUID");
  if (!isUuid(conversationId)) throw new TypeError("conversationId must be a UUID");
  if (!OCTOPUS_SURFACES.includes(surface)) throw new TypeError("Unknown OCTOPUS surface");
  if (!OCTOPUS_EVENT_TYPES.includes(eventType)) throw new TypeError("Unknown OCTOPUS event type");
  if (typeof actorId !== "string" || !/^[a-z0-9][a-z0-9._:-]{1,95}$/i.test(actorId)) {
    throw new TypeError("Invalid actorId");
  }
  if (typeof content !== "string" || !content.trim() || content.length > MAX_CONTENT_LENGTH) {
    throw new TypeError("Content must be non-empty and within the size limit");
  }
  if (missionId !== null && !isUuid(missionId)) throw new TypeError("Invalid missionId");
  if (taskId !== null && !isUuid(taskId)) throw new TypeError("Invalid taskId");
  if (typeof source !== "string" || !/^[a-z0-9][a-z0-9._:-]{1,63}$/i.test(source)) {
    throw new TypeError("Invalid source");
  }
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new TypeError("Metadata must be an object");
  }
  const metadataKeys = Object.keys(metadata);
  if (metadataKeys.length > MAX_METADATA_KEYS) throw new TypeError("Too many metadata fields");

  return Object.freeze({
    event_id: eventId,
    conversation_id: conversationId,
    identity_key: OCTOPUS_IDENTITY_KEY,
    surface,
    event_type: eventType,
    actor_id: actorId,
    mission_id: missionId,
    task_id: taskId,
    source,
    content: content.trim(),
    metadata: Object.freeze({ ...metadata })
  });
}

/**
 * UI hint only. The server must repeat this check against authenticated
 * identity, current grants, action context and a fresh OWNER approval.
 */
export function getOctopusActionPreflight(action, { ownerApprovalId = null } = {}) {
  if (typeof action !== "string" || !/^[a-z][a-z0-9]*(?:[._][a-z0-9]+)+$/.test(action)) {
    return Object.freeze({ allowed: false, requiresOwnerApproval: false, reason: "INVALID_ACTION" });
  }
  if (OWNER_APPROVAL_ACTIONS.has(action)) {
    return Object.freeze({
      allowed: false,
      requiresOwnerApproval: true,
      reason: ownerApprovalId ? "SERVER_APPROVAL_VALIDATION_REQUIRED" : "OWNER_APPROVAL_REQUIRED"
    });
  }
  return Object.freeze({
    allowed: true,
    requiresOwnerApproval: false,
    reason: "SERVER_PERMISSION_CHECK_REQUIRED"
  });
}
