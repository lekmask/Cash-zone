import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { enrichSpecialistRoster, selectSpecialistHierarchy } from "../supabase/functions/_shared/owner-specialist-roster.js";

test("isolated hierarchy selection keeps deputy, primary specialists and assistants distinct", () => {
  const manifest = [
    { slug: "deputy-foreman", supervisor_key: "owner-control-agent" },
    { slug: "database-architecture", supervisor_key: "deputy-foreman", keywords: ["database"] },
    { slug: "assistant-database-architecture", supervisor_key: "deputy-foreman", assistant_of: "database-architecture" },
    { slug: "assistant-orphan", supervisor_key: "deputy-foreman", assistant_of: "missing-parent" }
  ];
  const roster = manifest.map(item => ({ slug: item.slug, keywords: item.keywords || [] }));
  const roles = manifest.slice(0, 3).map(item => ({
    agent_key: item.slug, assistant_of: item.assistant_of || null, enabled: true, runtime_status: "CONFIGURED"
  }));
  const enriched = enrichSpecialistRoster(roster, roles, manifest);
  const selected = selectSpecialistHierarchy(enriched, "database migration", {
    deputySlug: "deputy-foreman", mandatorySlugs: ["database-architecture"], maxPrimary: 3, maxAssistants: 2
  });
  assert.equal(selected.deputy.slug, "deputy-foreman");
  assert.equal(selected.deputy.supervisor_key, "owner-control-agent");
  assert.deepEqual(selected.primary.map(item => item.slug), ["database-architecture"]);
  assert.deepEqual(selected.assistants.map(item => item.slug), ["assistant-database-architecture"]);
  assert.ok(selected.assistants.every(item => selected.primary.some(parent => parent.slug === item.assistant_of)));
});

test("isolated selection enforces caps and excludes disabled agents", () => {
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
  const roles = manifest.map(item => ({
    agent_key: item.slug, assistant_of: item.assistant_of || null,
    enabled: item.slug !== "security-rls", runtime_status: "CONFIGURED"
  }));
  const enriched = enrichSpecialistRoster(roster, roles, manifest);
  const selected = selectSpecialistHierarchy(enriched, "database", {
    deputySlug: "deputy-foreman", maxPrimary: 2, maxAssistants: 1
  });
  assert.equal(selected.primary.length, 2);
  assert.equal(selected.assistants.length, 1);
  assert.equal(selected.primary.some(item => item.slug === "security-rls"), false);
});

test("this test suite is isolated: it does not construct service clients or make network calls", async () => {
  const source = await readFile(new URL(import.meta.url), "utf8");
  assert.doesNotMatch(source, /createClient\s*\(/);
  assert.doesNotMatch(source, /fetch\s*\(/);
  assert.doesNotMatch(source, /\.from\s*\(/);
  assert.doesNotMatch(source, /\.rpc\s*\(/);
  assert.doesNotMatch(source, /Deno\.env/);
});

test("foreman source executes each specialist separately and routes assistant output to its parent", async () => {
  const source = await readFile(new URL("../supabase/functions/owner-control-agent/index.ts", import.meta.url), "utf8");
  assert.match(source, /selectedHierarchy\.primary\.map\(specialist => executeSpecialist/);
  assert.match(source, /selectedHierarchy\.assistants\.map\(specialist =>/);
  assert.match(source, /Parent direct :/);
  assert.match(source, /selectedHierarchy\.deputy/);
  assert.match(source, /executeSpecialist\(selectedHierarchy\.deputy, deputyContext\)/);
  assert.match(source, /execution_mode: "separate_model_call"/);
  assert.doesNotMatch(source, /Tu es un collège d'experts métiers CASH ZONE/);
});

test("independent specialist runtimes remain explicitly unimplemented until lifecycle and isolation contracts exist", async () => {
  const doc = await readFile(new URL("../docs/architecture/owner-specialist-runtime-contract.md", import.meta.url), "utf8");
  assert.match(doc, /ne constitue PAS encore un runtime autonome indépendant/i);
  assert.match(doc, /lease/i);
  assert.match(doc, /idempot/i);
  assert.match(doc, /permissions sont recalculées côté serveur/i);
  assert.match(doc, /SPECIFIED_NOT_IMPLEMENTED/);
  assert.match(doc, /Aucune migration, écriture Supabase\/Blomp, activation d'agent, dépense ou déploiement/i);
});

test("SFTPGo zero-cost plan keeps production namespaces inaccessible until a free host and encryption bridge are proven", async () => {
  const doc = await readFile(new URL("../docs/architecture/sftpgo-blomp-zero-cost.md", import.meta.url), "utf8");
  assert.match(doc, /hôte gratuit permanent.*n'est validé/i);
  assert.match(doc, /SFTP uniquement/i);
  assert.match(doc, /bucket.*test/i);
  assert.match(doc, /AES-GCM/i);
  assert.match(doc, /Aucune écriture Blomp ou Supabase/i);
  assert.match(doc, /carte bancaire obligatoire/i);
});

test("roles with an incorrect supervisor are not dispatched", () => {
  const manifest = [
    { slug: "deputy-foreman", supervisor_key: "wrong-foreman" },
    { slug: "database-architecture", supervisor_key: "wrong-deputy", keywords: ["database"] }
  ];
  const roster = manifest.map(item => ({ slug: item.slug, keywords: item.keywords || [] }));
  const roles = manifest.map(item => ({
    agent_key: item.slug, assistant_of: null, enabled: true, runtime_status: "CONFIGURED"
  }));
  const selected = selectSpecialistHierarchy(enrichSpecialistRoster(roster, roles, manifest), "database");
  assert.equal(selected.deputy, null);
  assert.deepEqual(selected.primary, []);
  assert.deepEqual(selected.assistants, []);
});
