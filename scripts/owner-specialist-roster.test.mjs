import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { enrichSpecialistRoster, eligibleSpecialists, selectSpecialistHierarchy } from "../supabase/functions/_shared/owner-specialist-roster.js";

test("unregistered manifest roles remain ineligible and retain assistant parent metadata", () => {
  const manifest = [
    { slug: "system-cartographer", assistant_of: null },
    { slug: "assistant-system-cartographer", assistant_of: "system-cartographer" },
    { slug: "blomp-memory-manager", assistant_of: null },
    { slug: "assistant-blomp-memory-manager", assistant_of: "blomp-memory-manager" },
    { slug: "execution-integration-main", assistant_of: null },
    { slug: "assistant-supabase-integration", assistant_of: "execution-integration-main", supervisor_key: "deputy-foreman" }
  ];
  const roster = manifest.map(item => ({ slug: item.slug, name: item.slug }));
  const enriched = enrichSpecialistRoster(roster, [], manifest);
  assert.equal(enriched.length, 6);
  assert.deepEqual(eligibleSpecialists(enriched), []);
  assert.equal(enriched.find(x => x.slug === "assistant-system-cartographer").assistant_of, "system-cartographer");
  assert.equal(enriched.find(x => x.slug === "assistant-blomp-memory-manager").assistant_of, "blomp-memory-manager");
  assert.equal(enriched.find(x => x.slug === "assistant-supabase-integration").assistant_of, "execution-integration-main");
  assert.equal(enriched.find(x => x.slug === "assistant-supabase-integration").supervisor_key, "deputy-foreman");
});

test("registered enabled specialists are eligible; disabled or hierarchy-drifted profiles are not", () => {
  const manifest = [
    { slug: "database-architecture", assistant_of: null },
    { slug: "assistant-database-architecture", assistant_of: "database-architecture" },
    { slug: "disabled-specialist", assistant_of: null },
    { slug: "drifted-assistant", assistant_of: "database-architecture" }
  ];
  const roster = manifest.map(item => ({ slug: item.slug, name: item.slug }));
  const roles = [
    { agent_key: "database-architecture", assistant_of: null, enabled: true, runtime_status: "CONFIGURED" },
    { agent_key: "assistant-database-architecture", assistant_of: "database-architecture", enabled: true, runtime_status: "CONFIGURED" },
    { agent_key: "disabled-specialist", assistant_of: null, enabled: false, runtime_status: "DISABLED" },
    { agent_key: "drifted-assistant", assistant_of: null, enabled: true, runtime_status: "CONFIGURED" }
  ];
  const enriched = enrichSpecialistRoster(roster, roles, manifest);
  assert.deepEqual(eligibleSpecialists(enriched).map(x => x.slug), [
    "database-architecture", "assistant-database-architecture"
  ]);
});

test("assistant roles are never reclassified as primaries when their registry row is missing", () => {
  const manifest = [
    { slug: "parent", assistant_of: null },
    { slug: "child", assistant_of: "parent" }
  ];
  const enriched = enrichSpecialistRoster(
    manifest.map(x => ({ slug: x.slug })),
    [{ agent_key: "parent", assistant_of: null, enabled: true, runtime_status: "CONFIGURED" }],
    manifest
  );
  const eligible = eligibleSpecialists(enriched);
  assert.equal(eligible.length, 1);
  assert.equal(eligible[0].slug, "parent");
  assert.equal(enriched.find(x => x.slug === "child").assistant_of, "parent");
});


test("six absent production roles keep consultative, allowlisted permissions and valid parent links", async () => {
  const manifest = JSON.parse(await readFile(new URL("../supabase/functions/_shared/owner-agent-domains.json", import.meta.url), "utf8"));
  const expected = new Set([
    "system-cartographer",
    "assistant-system-cartographer",
    "blomp-memory-manager",
    "assistant-blomp-memory-manager",
    "execution-integration-main",
    "assistant-supabase-integration"
  ]);
  const entries = manifest.specialists.filter(item => expected.has(item.slug));
  assert.equal(entries.length, expected.size);
  const allowed = new Set([
    "roles.read", "audit.read", "web.search", "web.fetch", "files.read",
    "tools.catalog.read", "tools.invoke.read", "network.allowlisted",
    "models.select", "data.classify", "memory.read.own", "memory.write.own"
  ]);
  const bySlug = new Map(manifest.specialists.map(item => [item.slug, item]));
  for (const entry of entries) {
    assert.equal(entry.agent_type, "AI_SPECIALIST", entry.slug);
    assert.equal(entry.execution_mode, "CONSULTATIVE", entry.slug);
    assert.equal(entry.supervisor_key, "deputy-foreman", entry.slug);
    assert.ok(Array.isArray(entry.permissions), entry.slug);
    assert.ok(entry.permissions.every(permission => allowed.has(permission)), entry.slug);
    if (entry.assistant_of) {
      const parent = bySlug.get(entry.assistant_of);
      assert.ok(parent, `${entry.slug} parent must exist in the manifest`);
      assert.equal(parent.assistant_of ?? null, null, `${entry.slug} parent must be a primary role`);
    }
  }
});

test("inspector and foreman wire the registration and hierarchy eligibility gate", async () => {
  const inspector = await readFile(new URL("../supabase/functions/owner-architecture-inspector/index.ts", import.meta.url), "utf8");
  const foreman = await readFile(new URL("../supabase/functions/owner-control-agent/index.ts", import.meta.url), "utf8");
  assert.match(inspector, /import \{ enrichSpecialistRoster \} from ["']\.\.\/_shared\/owner-specialist-roster\.js["']/);
  assert.match(inspector, /enrichSpecialistRoster\(roster \|\| \[\], agentRoles \|\| \[\], manifest\.specialists\)/);
  assert.match(foreman, /import \{ eligibleSpecialists, selectSpecialistHierarchy \} from ["']\.\.\/_shared\/owner-specialist-roster\.js["']/);
  assert.match(foreman, /const eligibleRoster = eligibleSpecialists\(roster\)/);
});


test("OWNER Edge handlers emit sanitized structured diagnostics for uncaught failures", async () => {
  const files = [
    ["owner-architecture-inspector", "../supabase/functions/owner-architecture-inspector/index.ts"],
    ["owner-control-agent", "../supabase/functions/owner-control-agent/index.ts"]
  ];
  for (const [name, path] of files) {
    const source = await readFile(new URL(path, import.meta.url), "utf8");
    assert.match(source, /event: "owner_edge_unhandled_exception"/, name);
    assert.match(source, /request_id: diagnosticRequestId/, name);
    assert.match(source, /stage: diagnosticStage/, name);
    assert.match(source, /error_name: error instanceof Error \? error\.name : "UnknownError"/, name);
    assert.match(source, /code: "OWNER_EDGE_UNHANDLED"/, name);
    assert.doesNotMatch(source, /error\.message\s*\}\s*\)\s*;?\s*\/\/.*log/i, name);
  }
});


test("supervisor_key is preserved separately from assistant_of", () => {
  const manifest = [
    { slug: "deputy-foreman", supervisor_key: "owner-control-agent" },
    { slug: "database-architecture", supervisor_key: "deputy-foreman" },
    { slug: "assistant-database-architecture", supervisor_key: "deputy-foreman", assistant_of: "database-architecture" }
  ];
  const roster = manifest.map(item => ({ slug: item.slug }));
  const roles = [
    { agent_key: "deputy-foreman", assistant_of: null, enabled: true, runtime_status: "CONFIGURED" },
    { agent_key: "database-architecture", assistant_of: null, enabled: true, runtime_status: "CONFIGURED" },
    { agent_key: "assistant-database-architecture", assistant_of: "database-architecture", enabled: true, runtime_status: "CONFIGURED" }
  ];
  const enriched = enrichSpecialistRoster(roster, roles, manifest);
  assert.equal(enriched.find(x => x.slug === "deputy-foreman").supervisor_key, "owner-control-agent");
  assert.equal(enriched.find(x => x.slug === "database-architecture").supervisor_key, "deputy-foreman");
  assert.equal(enriched.find(x => x.slug === "assistant-database-architecture").assistant_of, "database-architecture");
  assert.equal(enriched.find(x => x.slug === "assistant-database-architecture").supervisor_key, "deputy-foreman");
});

test("specialist hierarchy selects only eligible direct reports and pairs assistants with selected parents", () => {
  const manifest = [
    { slug: "deputy-foreman", supervisor_key: "owner-control-agent" },
    { slug: "database-architecture", supervisor_key: "deputy-foreman", keywords: ["database", "migration"] },
    { slug: "assistant-database-architecture", supervisor_key: "deputy-foreman", assistant_of: "database-architecture", keywords: ["database"] },
    { slug: "security-rls", supervisor_key: "deputy-foreman", keywords: ["security"] },
    { slug: "assistant-security-rls", supervisor_key: "deputy-foreman", assistant_of: "security-rls", keywords: ["security"] },
    { slug: "orphan-assistant", supervisor_key: "deputy-foreman", assistant_of: "not-selected", keywords: ["database"] }
  ];
  const roster = manifest.map(item => ({ slug: item.slug, name: item.slug, keywords: item.keywords || [] }));
  const roles = manifest.filter(item => item.slug !== "orphan-assistant").map(item => ({
    agent_key: item.slug, assistant_of: item.assistant_of || null, enabled: true, runtime_status: "CONFIGURED"
  }));
  const enriched = enrichSpecialistRoster(roster, roles, manifest);
  const selected = selectSpecialistHierarchy(enriched, "database migration", {
    deputySlug: "deputy-foreman", mandatorySlugs: ["database-architecture"],
    maxPrimary: 3, maxAssistants: 2
  });
  assert.equal(selected.deputy.slug, "deputy-foreman");
  assert.deepEqual(selected.primary.map(item => item.slug), ["database-architecture"]);
  assert.deepEqual(selected.assistants.map(item => item.slug), ["assistant-database-architecture"]);
  assert.equal(selected.assistants.every(item => selected.primary.some(parent => parent.slug === item.assistant_of)), true);
  assert.equal(selected.assistants.some(item => item.slug === "orphan-assistant"), false);
});

test("specialist hierarchy enforces its per-request execution limits", () => {
  const manifest = [
    { slug: "deputy-foreman", supervisor_key: "owner-control-agent" },
    { slug: "database-architecture", supervisor_key: "deputy-foreman", keywords: ["database"] },
    { slug: "security-rls", supervisor_key: "deputy-foreman", keywords: ["database"] },
    { slug: "queue-orchestration", supervisor_key: "deputy-foreman", keywords: ["database"] },
    { slug: "assistant-database-architecture", supervisor_key: "deputy-foreman", assistant_of: "database-architecture" },
    { slug: "assistant-security-rls", supervisor_key: "deputy-foreman", assistant_of: "security-rls" },
    { slug: "assistant-queue-orchestration", supervisor_key: "deputy-foreman", assistant_of: "queue-orchestration" }
  ];
  const roster = manifest.map(item => ({ slug: item.slug, keywords: item.keywords || [] }));
  const roles = manifest.map(item => ({ agent_key: item.slug, assistant_of: item.assistant_of || null, enabled: true, runtime_status: "CONFIGURED" }));
  const enriched = enrichSpecialistRoster(roster, roles, manifest);
  const selected = selectSpecialistHierarchy(enriched, "database", {
    deputySlug: "deputy-foreman", maxPrimary: 2, maxAssistants: 1
  });
  assert.equal(selected.primary.length, 2);
  assert.equal(selected.assistants.length, 1);
});
