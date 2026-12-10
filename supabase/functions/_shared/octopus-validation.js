export const OCTOPUS_IDENTITY_KEY = "octopus_owner";
export const OCTOPUS_SURFACES = Object.freeze(["cash_zone", "owner_workspace"]);
export const OCTOPUS_EVENT_TYPES = Object.freeze([
  "USER_MESSAGE", "ASSISTANT_MESSAGE", "AGENT_REPORT", "SYSTEM_EVENT"
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value) {
  return typeof value === "string" && UUID.test(value);
}

export function validateOctopusAppend(body, authenticatedUserId) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, code: "INVALID_BODY" };
  if (!isUuid(body.event_id) || !isUuid(body.conversation_id)) return { ok: false, code: "INVALID_ID" };
  if (!OCTOPUS_SURFACES.includes(body.surface)) return { ok: false, code: "INVALID_SURFACE" };
  // Browser clients may append only their own user messages. Assistant and agent
  // events are reserved for a separately authenticated server-side dispatcher.
  if (body.event_type !== "USER_MESSAGE") return { ok: false, code: "EVENT_TYPE_FORBIDDEN" };
  if (typeof body.content !== "string" || !body.content.trim() || body.content.length > 12000) {
    return { ok: false, code: "INVALID_CONTENT" };
  }
  if (typeof authenticatedUserId !== "string" || !isUuid(authenticatedUserId)) {
    return { ok: false, code: "INVALID_ACTOR" };
  }
  const metadata = body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)
    ? body.metadata : {};
  if (Object.keys(metadata).length > 12) return { ok: false, code: "INVALID_METADATA" };
  return {
    ok: true,
    value: {
      event_id: body.event_id,
      conversation_id: body.conversation_id,
      surface: body.surface,
      event_type: "USER_MESSAGE",
      actor_id: authenticatedUserId,
      source: "octopus_ui",
      content: body.content.trim(),
      metadata
    }
  };
}


const WIDGET_KEYS = Object.freeze(["status", "memory", "agents"]);
export function validateOctopusLayout(layout) {
  if (!layout || typeof layout !== "object" || Array.isArray(layout)) return { ok: false, code: "INVALID_LAYOUT" };
  if (!Array.isArray(layout.order) || layout.order.length !== WIDGET_KEYS.length
    || new Set(layout.order).size !== WIDGET_KEYS.length
    || !layout.order.every(key => WIDGET_KEYS.includes(key))) {
    return { ok: false, code: "INVALID_WIDGET_ORDER" };
  }
  if (!layout.visible || typeof layout.visible !== "object" || Array.isArray(layout.visible)
    || !WIDGET_KEYS.every(key => typeof layout.visible[key] === "boolean")) {
    return { ok: false, code: "INVALID_WIDGET_VISIBILITY" };
  }
  return {
    ok: true,
    value: {
      order: [...layout.order],
      visible: Object.fromEntries(WIDGET_KEYS.map(key => [key, layout.visible[key]]))
    }
  };
}
