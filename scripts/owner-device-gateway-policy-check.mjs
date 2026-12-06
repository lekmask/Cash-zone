import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const [migration, gateway, cryptoClient, config, ownerStudio, panel, environmentPanel] = await Promise.all([
  readFile("supabase/migrations/20261206020000_owner_device_gateway_v2.sql", "utf8"),
  readFile("supabase/functions/owner-device-command/index.ts", "utf8"),
  readFile("src/owner-device-crypto.js", "utf8"),
  readFile("supabase/config.jsonc", "utf8"),
  readFile("src/OwnerStudio.jsx", "utf8"),
  readFile("src/OwnerDeviceGatewayPanel.jsx", "utf8"),
  readFile("src/EnvironmentAwarenessPanel.jsx", "utf8")
]);

assert.match(config, /"owner-device-command"\s*:\s*\{\s*"verify_jwt"\s*:\s*true/s);
assert.match(gateway, /auth\.getUser\(token\)/);
assert.match(gateway, /hasAal2\(token\)/);
assert.match(gateway, /resolveOwnerAccountId\(user\)/);
assert.match(gateway, /crypto\.subtle\.verify/);
assert.match(gateway, /revoked_at/);
assert.match(gateway, /owner_device_submit_command/);
assert.match(gateway, /owner_device_pilotage_decision/);
assert.match(gateway, /owner_device_revoke_device/);
assert.match(ownerStudio, /section === "Environnement"[\\s\\S]*EnvironmentAwarenessPanel supabase=\\{supabase\\} session=\\{session\\}/);
assert.match(environmentPanel, /OwnerDeviceGatewayPanel supabase=\\{supabase\\} session=\\{session\\}/);
assert.match(panel, /prepareOwnerDeviceEnrollment/);
assert.match(panel, /signOwnerDeviceRequest/);
assert.match(panel, /owner-device-command/);
assert.match(migration, /unique\s*\(owner_id,\s*request_id\)/i);
assert.match(migration, /payload_hash is distinct from p_payload_hash/i);
assert.match(migration, /'PILOTAGE_REVIEW'/);
assert.match(migration, /revoke insert, update, delete on table public\.owner_agent_tasks from public, anon, authenticated/i);
assert.match(migration, /v_command\.device_id = p_approver_device_id/);
assert.doesNotMatch(migration, /v_command\.actor_user_id = p_approver_user_id/);
assert.match(migration, /owner_device_command_events_immutable/);
assert.match(migration, /set search_path = pg_catalog, public, auth, pg_temp/i);
assert.match(migration, /owner_device_sync_task_terminal_state/);
assert.match(migration, /owner_device_revoke_device/);
assert.match(migration, /REQUESTING_DEVICE_REVOKED/);
assert.match(migration, /owner_device_commands c[\s\S]*c\.status='APPROVED'/);
assert.match(migration, /revoke all on public\.owner_device_command_events from public, anon, authenticated, service_role/i);
assert.match(cryptoClient, /exportKey\("jwk", pair\.privateKey\)/);
assert.match(cryptoClient, /false, \["sign"\]/);
assert.match(cryptoClient, /indexedDB\.open/);
assert.doesNotMatch(cryptoClient, /(?:window\\.)?localStorage\\.(?:getItem|setItem|removeItem)/);
assert.match(cryptoClient, /crypto\.subtle\.sign/);

console.log("OWNER paired-device gateway policy checks passed (static contract checks only).");
