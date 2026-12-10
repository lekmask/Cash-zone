import test from "node:test";
import assert from "node:assert/strict";
import { validateAgentManifest } from "../src/octopus/agent-registry.js";

const valid = {
  id: "memory-observer",
  version: "1.0.0",
  capabilities: ["memory_read", "reporting"],
  scopes: ["memory:read", "conversation:read"],
  protocols: ["mcp"],
  state: "OBSERVE_ONLY"
};

test("agent manifest is declarative, scoped and inactive by default", () => {
  const result = validateAgentManifest({ ...valid, state: undefined });
  assert.equal(result.ok, true);
  assert.equal(result.value.state, "INACTIVE");
  assert.equal(result.value.ownerApprovalRequired, true);
});

test("agent manifest rejects unknown scopes and capabilities", () => {
  assert.equal(validateAgentManifest({ ...valid, scopes: ["admin:*"] }).code, "INVALID_SCOPES");
  assert.equal(validateAgentManifest({ ...valid, capabilities: ["shell"] }).code, "INVALID_CAPABILITIES");
});

test("agent manifest rejects executable endpoints and handlers as unknown fields", () => {
  assert.equal(validateAgentManifest({ ...valid, endpoint: "https://example.invalid/run" }).code, "UNKNOWN_MANIFEST_FIELD");
  assert.equal(validateAgentManifest({ ...valid, execute: "run arbitrary tool" }).code, "UNKNOWN_MANIFEST_FIELD");
  assert.equal(validateAgentManifest({ ...valid, handler: "run" }).code, "UNKNOWN_MANIFEST_FIELD");
});

test("agent manifest cannot activate itself", () => {
  assert.equal(validateAgentManifest({ ...valid, state: "ACTIVE" }).code, "ACTIVATION_REQUIRES_OWNER_GATE");
});

test("agent manifest rejects unknown fields instead of accepting hidden metadata", () => {
  assert.equal(validateAgentManifest({ ...valid, endpoint: "https://example.invalid" }).code, "UNKNOWN_MANIFEST_FIELD");
  assert.equal(validateAgentManifest({ ...valid, custom: { command: "run" } }).code, "UNKNOWN_MANIFEST_FIELD");
});

test("observe-only agents cannot declare write capabilities or scopes", () => {
  assert.equal(validateAgentManifest({ ...valid, capabilities: ["memory_write"] }).code, "OBSERVE_ONLY_WRITE_PERMISSION_FORBIDDEN");
  assert.equal(validateAgentManifest({ ...valid, scopes: ["repo:write"] }).code, "OBSERVE_ONLY_WRITE_PERMISSION_FORBIDDEN");
  assert.equal(validateAgentManifest({ ...valid, scopes: ["conversation:append"] }).code, "OBSERVE_ONLY_WRITE_PERMISSION_FORBIDDEN");
});

test("inactive agents remain non-executable even when an owner later reviews write scopes", () => {
  const result = validateAgentManifest({ ...valid, state: "INACTIVE", capabilities: ["memory_write"], scopes: ["memory:write"] });
  assert.equal(result.ok, true);
  assert.equal(result.value.state, "INACTIVE");
  assert.equal(result.value.ownerApprovalRequired, true);
});
