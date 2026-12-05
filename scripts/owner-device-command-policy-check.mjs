import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const edge = await readFile("supabase/functions/owner-device-command/index.ts", "utf8");
const client = await readFile("src/OwnerDeviceCommandCenter.jsx", "utf8");
const studio = await readFile("src/OwnerStudio.jsx", "utf8");
const migration = await readFile("supabase/migrations/20261205290000_shared_owner_device_command_center.sql", "utf8");

assert.match(edge, /auth\.getUser\(token\)/, "the Edge Function must validate the bearer session");
assert.match(edge, /hasAal2\(token\)/, "the Edge Function must require AAL2");
assert.match(edge, /resolveOwnerAccountId\(userClient\)/, "the Edge Function must resolve the canonical OWNER account");
assert.match(edge, /new Set\(\["iPhone SE", "iPhone 13"\]\)/, "only the two approved device labels are accepted");
assert.match(edge, /request_id/, "commands must carry an idempotency key");
assert.match(edge, /\.eq\("owner_id", ownerId\)/, "reads and writes must be scoped to the canonical OWNER");
assert.doesNotMatch(edge, /\.from\(["'](?:wallets|transactions|withdrawals|ledger_entries)["']\)/i, "device commands must not touch financial tables");
assert.doesNotMatch(client, /SUPABASE_SERVICE_ROLE_KEY|service_role|\.from\(["'](?:wallets|transactions|owner_device_commands)["']\)/i, "the browser must not hold service credentials or access command/financial tables directly");
assert.match(client, /supabase\.functions\.invoke\("owner-device-command"/, "the client must use the server gateway only");
assert.match(studio, /VITE_OWNER_DEVICE_COMMAND_ENABLED === "true"/, "the command center must remain hidden unless explicitly enabled after deployment");
assert.match(studio, /ownerDeviceCommandEnabled && section === "Centre de commande"/, "the command center UI must be feature-gated");
assert.match(migration, /enable row level security/i, "the command ledger must have RLS enabled");
assert.match(migration, /force row level security/i, "the command ledger must force RLS");
assert.match(migration, /revoke all on table public\.owner_device_commands from public, anon, authenticated/i, "browser roles must have no direct table privileges");
assert.match(migration, /grant all on table public\.owner_device_commands to service_role/i, "only the server role receives direct table privileges");

console.log("OWNER device command policy checks passed: AAL2, owner scoping, idempotency, feature flag and no financial writes.");
