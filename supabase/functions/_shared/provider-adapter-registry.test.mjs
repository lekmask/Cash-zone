import test from "node:test";
import assert from "node:assert/strict";
import { ADMISSION_STATES, PROVIDERS, listProviders, listAdapters, resolveAdapterInvocation } from "./provider-adapter-registry.js";

test("provider catalog is metadata-only and Blomp remains FTP/SFTP", () => {
  assert.equal(PROVIDERS.blomp.protocolRequired, "FTP_OR_SFTP");
  assert.equal(PROVIDERS.blomp.credentialLocation, "server_secret");
  assert.equal(PROVIDERS.blomp.admission, "DISCOVERED");
  assert.equal(listProviders().length, Object.keys(PROVIDERS).length);
  assert.ok(!JSON.stringify(PROVIDERS).match(/(?:sk-|Bearer |password|secret_value)/i));
});

test("reviewed adapters remain blocked until explicit OWNER validation", () => {
  assert.deepEqual(resolveAdapterInvocation({
    adapterId: "github-readonly-runtime", providerId: "github",
    operation: "github.list_pull_requests", capability: "read"
  }).reason, "ADAPTER_NOT_ADMITTED");
  assert.equal(resolveAdapterInvocation({
    adapterId: "github-readonly-runtime", providerId: "github",
    operation: "github.delete_repository", capability: "write"
  }).reason, "OPERATION_NOT_ALLOWLISTED");
});

test("unknown, mismatched and write capabilities fail closed", () => {
  assert.equal(resolveAdapterInvocation({
    adapterId: "missing", providerId: "github", operation: "github.list_pull_requests", capability: "read"
  }).reason, "ADAPTER_NOT_REGISTERED");
  assert.equal(resolveAdapterInvocation({
    adapterId: "github-readonly-runtime", providerId: "stripe", operation: "github.list_pull_requests", capability: "read"
  }).reason, "PROVIDER_NOT_BOUND_TO_ADAPTER");
  assert.equal(resolveAdapterInvocation({
    adapterId: "github-readonly-runtime", providerId: "github", operation: "github.list_pull_requests", capability: "write"
  }).reason, "CAPABILITY_NOT_GRANTED");
});

test("provider lifecycle has explicit gates and blocked states", () => {
  assert.ok(ADMISSION_STATES.includes("OWNER_VALIDATED"));
  assert.ok(ADMISSION_STATES.includes("SUSPENDED"));
  assert.ok(listAdapters().every(adapter => adapter.admission === "REVIEWED"));
  assert.ok(listAdapters().every(adapter => resolveAdapterInvocation({
    adapterId: adapter.adapterId, providerId: adapter.providerIds[0],
    operation: adapter.operations[0], capability: adapter.capabilities[0]
  }).reason === "ADAPTER_NOT_ADMITTED"));
});
