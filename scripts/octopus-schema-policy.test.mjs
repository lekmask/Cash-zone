import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile("supabase/migrations/20261210235959_octopus_shared_conversations.sql", "utf8");
const config = await readFile("supabase/config.jsonc", "utf8");
const gateway = await readFile("supabase/functions/octopus-gateway/index.ts", "utf8");
const validation = await readFile("supabase/functions/_shared/octopus-validation.js", "utf8");
const panel = await readFile("src/OctopusPanel.jsx", "utf8");
const provider = await readFile("supabase/functions/_shared/ai-provider.js", "utf8");
const storageAdapter = await readFile("supabase/functions/_shared/storage-adapter.ts", "utf8");
const integrationPlan = await readFile("docs/OCTOPUS-PARALLEL-INTEGRATION-PLAN.md", "utf8");

test("OCTOPUS schema is additive and uses a single canonical identity per owner", () => {
  assert.match(migration, /create table if not exists public\.octopus_conversations/);
  assert.match(migration, /unique \(owner_user_id, identity_key\)/);
  assert.match(migration, /identity_key = 'octopus_owner'/);
  assert.match(migration, /create table if not exists public\.octopus_events/);
  assert.match(migration, /create table if not exists public\.octopus_widget_layouts/);
});

test("RLS permits owner reads and reserves writes to service role", () => {
  assert.match(migration, /enable row level security/);
  assert.match(migration, /owner_user_id = \(select auth\.uid\(\)\)/);
  assert.match(migration, /revoke all on table public\.octopus_events from public, anon, authenticated/);
  assert.match(migration, /grant all on table public\.octopus_events to service_role/);
  assert.match(migration, /grant all on table public\.octopus_conversations to service_role/);
  assert.match(migration, /grant all on table public\.octopus_widget_layouts to service_role/);
});

test("gateway is JWT-protected and validates OWNER plus recent MFA", () => {
  assert.match(config, /"octopus-gateway": \{\s*"verify_jwt": true\s*\}/);
  assert.match(gateway, /auth\.getUser\(token\)/);
  assert.match(gateway, /profile\?\.role !== "OWNER"/);
  assert.match(gateway, /hasRecentAal2\(token\)/);
  assert.match(gateway, /SUPABASE_SERVICE_ROLE_KEY/);
});

test("browser UI only submits OWNER messages through the gateway", () => {
  assert.match(panel, /append_user_message/);
  assert.match(panel, /get_or_create/);
  assert.match(panel, /history/);
  assert.match(panel, /layout_get/);
  assert.match(panel, /layout_save/);
  assert.match(gateway, /body\.action === "layout_save"/);
  assert.match(gateway, /body\.action === "layout_get"/);
  assert.match(panel, /action: "respond"/);
  assert.match(panel, /routeur IA gratuit autorisé/);
});

test("OCTOPUS replies use the shared free-only provider router and permission gate", () => {
  assert.match(gateway, /generateFreeAI/);
  assert.match(gateway, /requireAgentPermission/);
  assert.match(gateway, /body\.action === "respond"/);
  assert.match(provider, /AI_ZERO_SPEND_CONFIRMED/);
  assert.match(provider, /AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED/);
  assert.match(provider, /model\.endsWith\(":free"\)/);
  assert.match(provider, /AI_PAID_MODEL_BLOCKED/);
  assert.match(provider, /AI_FREE_QUOTA_EXHAUSTED/);
  assert.match(provider, /Aucun secours payant n.a été appelé/);
});


test("shared widget layout is backed by an owner-scoped table and validated gateway actions", () => {
  assert.ok(migration.includes("create table if not exists public.octopus_widget_layouts"));
  assert.ok(migration.includes("octopus_widget_layouts_owner_read"));
  assert.ok(gateway.includes('body.action === "layout_get"'));
  assert.ok(gateway.includes('body.action === "layout_save"'));
  assert.ok(gateway.includes("validateOctopusLayout"));
  assert.ok(panel.includes('action: "layout_get"'));
  assert.ok(panel.includes('action: "layout_save"'));
});

test("OCTOPUS memory widget reads Blomp status without enabling storage writes", () => {
  assert.ok(panel.includes('functions.invoke("memory-cloud", { body: { action: "status" } })'));
  assert.ok(panel.includes("Aucun compte Blomp S3 actif détecté"));
  assert.ok(panel.includes("cible FTP/SFTP à intégrer"));
  assert.ok(panel.includes("aucune écriture lancée"));
  assert.ok(panel.includes("uploads ${memoryStatus.uploads_enabled ? \"autorisés\" : \"verrouillés\"}"));
  assert.ok(panel.includes("mémoire IA ${memoryStatus.ai_memory_writes_enabled ? \"autorisée\" : \"verrouillée\"}"));
  assert.ok(panel.includes("aller-retour non vérifié"));
});

test("voice and AI status text does not claim unsupported real-time voice", () => {
  assert.ok(panel.includes("IA gratuite + voix du navigateur"));
  assert.ok(panel.includes("conversation vocale temps réel reste à intégrer"));
  assert.ok(panel.includes("routeur IA gratuit autorisé lorsque le fournisseur et ses permissions sont configurés"));
  assert.ok(!panel.includes("Pas de réponse IA active à ce stade"));
});


test("OCTOPUS parallel integration plan preserves zero-cost and external-operation gates", () => {
  assert.match(integrationPlan, /Aucun merge, changement de `main`, déploiement, migration distante/);
  assert.match(integrationPlan, /Les agents restent inactifs par défaut/);
  assert.match(integrationPlan, /aucune écriture mémoire distante ne doit être activée/);
  assert.match(integrationPlan, /transport avancé qu'après validation de la machine hôte/);
  assert.match(integrationPlan, /iPhone SE\/iPhone 13/);
  assert.match(integrationPlan, /ne documente pas un endpoint FTP\/SFTP natif/i);
});


test("storage contract distinguishes Blomp Swift from SFTP and legacy S3", () => {
  assert.match(storageAdapter, /StorageProtocol = "s3" \| "swift" \| "sftp" \| "ftps"/);
  assert.match(storageAdapter, /"blomp_s3" \| "blomp_swift"/);
  assert.match(integrationPlan, /Swift n'est pas FTP\/SFTP/);
});


test("gateway enforces OWNER AAL2 before privileged service-role access", () => {
  const ownerCheck = gateway.indexOf('profile?.role !== "OWNER"');
  const aal2Check = gateway.indexOf("hasRecentAal2(token)");
  const serviceClient = gateway.indexOf("createClient(url, serviceKey");
  assert.ok(ownerCheck >= 0 && aal2Check > ownerCheck && serviceClient > aal2Check);
});

test("model generation is gated by server-side permission before provider invocation", () => {
  const permissionGate = gateway.indexOf('requireAgentPermission(admin, ownerAccountId, "owner-control-agent", "models.select")');
  const providerCall = gateway.indexOf("generateFreeAI({");
  assert.ok(permissionGate >= 0 && providerCall > permissionGate);
});

test("assistant and agent event types cannot be submitted through the browser append path", () => {
  assert.match(gateway, /validateOctopusAppend\(body, auth\.user\.id\)/);
  assert.match(validation, /body\.event_type !== "USER_MESSAGE"/);
  assert.match(validation, /event_type: "USER_MESSAGE"/);
});
