import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile("supabase/migrations/20261210235959_octopus_shared_conversations.sql", "utf8");
const config = await readFile("supabase/config.jsonc", "utf8");
const gateway = await readFile("supabase/functions/octopus-gateway/index.ts", "utf8");
const panel = await readFile("src/OctopusPanel.jsx", "utf8");
const provider = await readFile("supabase/functions/_shared/ai-provider.js", "utf8");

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
  assert.match(migration, /create table if not exists public\\.octopus_widget_layouts/);
  assert.match(migration, /octopus_widget_layouts_owner_read/);
  assert.match(gateway, /body\\.action === "layout_get"/);
  assert.match(gateway, /body\\.action === "layout_save"/);
  assert.match(gateway, /validateOctopusLayout/);
  assert.match(panel, /action: "layout_get"/);
  assert.match(panel, /action: "layout_save"/);
});

test("voice and AI status text does not claim unsupported real-time voice", () => {
  assert.match(panel, /IA gratuite \\+ voix du navigateur/);
  assert.match(panel, /voix conversationnelle temps réel reste à intégrer/);
  assert.match(panel, /routeur IA gratuit autorisé lorsque le fournisseur et ses permissions sont configurés/);
  assert.doesNotMatch(panel, /Pas de réponse IA active à ce stade/);
});
