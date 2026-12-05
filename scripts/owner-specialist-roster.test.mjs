import test from "node:test";
import assert from "node:assert/strict";
import { enrichSpecialistRoster, eligibleSpecialists } from "../supabase/functions/_shared/owner-specialist-roster.js";

test("unregistered manifest roles remain ineligible and retain assistant parent metadata", () => {
  const manifest = [
    { slug: "system-cartographer", assistant_of: null },
    { slug: "assistant-system-cartographer", assistant_of: "system-cartographer" },
    { slug: "blomp-memory-manager", assistant_of: null },
    { slug: "assistant-blomp-memory-manager", assistant_of: "blomp-memory-manager" },
    { slug: "execution-integration-main", assistant_of: null },
    { slug: "assistant-supabase-integration", assistant_of: "execution-integration-main" }
  ];
  const roster = manifest.map(item => ({ slug: item.slug, name: item.slug }));
  const enriched = enrichSpecialistRoster(roster, [], manifest);
  assert.equal(enriched.length, 6);
  assert.deepEqual(eligibleSpecialists(enriched), []);
  assert.equal(enriched.find(x => x.slug === "assistant-system-cartographer").assistant_of, "system-cartographer");
  assert.equal(enriched.find(x => x.slug === "assistant-blomp-memory-manager").assistant_of, "blomp-memory-manager");
  assert.equal(enriched.find(x => x.slug === "assistant-supabase-integration").assistant_of, "execution-integration-main");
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
