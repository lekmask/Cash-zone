const VALID_STATES = new Set(["UNKNOWN", "DISCOVERED", "ENROLLED", "HEALTHY", "STALE", "DEGRADED", "OFFLINE", "REVOKED", "BLOCKED"]);
const REQUIRED_OBSERVATION_FIELDS = ["observed_at", "source", "environment", "confidence", "expires_at"];

const parseTime = value => {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
};

/**
 * Classify one server-originated observation without inferring health from absence.
 * Client-provided device labels are metadata only and must never be treated as identity proof.
 */
export function classifyEnvironmentObservation(observation, now = Date.now()) {
  if (!observation || typeof observation !== "object" || Array.isArray(observation)) return "UNKNOWN";
  if (REQUIRED_OBSERVATION_FIELDS.some(key => observation[key] == null || observation[key] === "")) return "UNKNOWN";

  const observedAt = parseTime(observation.observed_at);
  const expiresAt = parseTime(observation.expires_at);
  if (observedAt === null || expiresAt === null || observedAt > now || expiresAt <= observedAt) return "UNKNOWN";
  if (expiresAt <= now) return "STALE";

  const state = String(observation.state || "UNKNOWN").toUpperCase();
  if (!VALID_STATES.has(state)) return "UNKNOWN";
  if (state === "HEALTHY" && Number(observation.confidence) < 0.8) return "DEGRADED";
  return state;
}

/**
 * Build a deterministic, read-only inventory view. The caller must supply observations
 * obtained from trusted server endpoints; this helper does not authenticate devices.
 */
export function buildEnvironmentInventory(items = [], now = Date.now()) {
  if (!Array.isArray(items)) throw new TypeError("Environment inventory must be an array.");

  const seen = new Set();
  return items.map(item => {
    if (!item || typeof item !== "object" || !item.id || !item.kind) {
      throw new TypeError("Each inventory item requires id and kind.");
    }
    const key = String(item.kind) + ":" + String(item.id);
    if (seen.has(key)) throw new TypeError("Duplicate environment inventory identity: " + key);
    seen.add(key);

    const observation = item.observation || null;
    return Object.freeze({
      id: String(item.id),
      kind: String(item.kind),
      label: String(item.label || item.id),
      state: classifyEnvironmentObservation(observation, now),
      observedAt: observation?.observed_at || null,
      source: observation?.source || null,
      environment: observation?.environment || null,
      confidence: Number.isFinite(Number(observation?.confidence)) ? Number(observation.confidence) : null,
      // Deliberately omit credentials, tokens, secrets, precise location and sensor payloads.
    });
  });
}
