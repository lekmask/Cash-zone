const ID = /^[a-z][a-z0-9-]{1,63}$/;
const VERSION = /^\d+\.\d+\.\d+$/;
const CAPABILITIES = new Set(["conversation", "research", "code_review", "memory_read", "memory_write", "reporting"]);
const SCOPES = new Set(["conversation:read", "conversation:append", "memory:read", "memory:write", "repo:read", "repo:write", "web:read"]);
const PROTOCOLS = new Set(["mcp", "a2a"]);
const ALLOWED_FIELDS = new Set(["id", "version", "capabilities", "scopes", "protocols", "state"]);

export function validateAgentManifest(manifest) {
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) return { ok: false, code: "INVALID_MANIFEST" };
  if (Object.keys(manifest).some(key => !ALLOWED_FIELDS.has(key))) return { ok: false, code: "UNKNOWN_MANIFEST_FIELD" };
  if (!ID.test(manifest.id || "") || !VERSION.test(manifest.version || "")) return { ok: false, code: "INVALID_ID_OR_VERSION" };
  if (!Array.isArray(manifest.capabilities) || manifest.capabilities.length > 12
    || !manifest.capabilities.every(value => CAPABILITIES.has(value))) return { ok: false, code: "INVALID_CAPABILITIES" };
  if (!Array.isArray(manifest.scopes) || manifest.scopes.length > 12
    || !manifest.scopes.every(value => SCOPES.has(value))) return { ok: false, code: "INVALID_SCOPES" };
  if (!Array.isArray(manifest.protocols) || manifest.protocols.length > 2
    || !manifest.protocols.every(value => PROTOCOLS.has(value))) return { ok: false, code: "INVALID_PROTOCOLS" };
  if (manifest.state !== undefined && manifest.state !== "INACTIVE" && manifest.state !== "OBSERVE_ONLY") {
    return { ok: false, code: "ACTIVATION_REQUIRES_OWNER_GATE" };
  }
  const state = manifest.state || "INACTIVE";
  const writeCapabilities = new Set(["memory_write"]);
  const writeScopes = new Set(["conversation:append", "memory:write", "repo:write"]);
  if (state === "OBSERVE_ONLY" && (
    manifest.capabilities.some(value => writeCapabilities.has(value))
    || manifest.scopes.some(value => writeScopes.has(value))
  )) return { ok: false, code: "OBSERVE_ONLY_WRITE_PERMISSION_FORBIDDEN" };
  return {
    ok: true,
    value: Object.freeze({
      id: manifest.id,
      version: manifest.version,
      capabilities: [...new Set(manifest.capabilities)],
      scopes: [...new Set(manifest.scopes)],
      protocols: [...new Set(manifest.protocols)],
      state,
      ownerApprovalRequired: true
    })
  };
}
