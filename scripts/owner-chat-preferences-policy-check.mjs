import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(path, "utf8");
const [migration, gateway, studio] = await Promise.all([
  read("supabase/migrations/20261206030000_owner_chat_preferences.sql"),
  read("supabase/functions/owner-agent-command/index.ts"),
  read("src/OwnerStudio.jsx")
]);

assert.match(migration, /create table if not exists public\.owner_chat_preferences/i);
assert.match(migration, /enable row level security/i);
assert.match(migration, /revoke all .* from anon, authenticated/i);
assert.match(migration, /grant all .* to service_role/i);
for (const value of ["concise", "balanced", "detailed", "general", "audit", "implementation", "recent", "extended"]) {
  assert.ok(migration.includes(value), `missing preference constraint: ${value}`);
}

const aal2Guard = gateway.indexOf("if (!hasAal2(token))");
const preferencesRoute = gateway.indexOf('body?.action === "chat_preferences"');
assert.ok(aal2Guard >= 0 && preferencesRoute > aal2Guard, "preference routes must remain behind the OWNER AAL2 guard");
assert.match(gateway, /profile\?\.role !== "OWNER"/);
assert.match(gateway, /resolveOwnerAccountId\(user\)/);
assert.match(gateway, /normalizeOwnerChatSettings\(body\.settings\)/);
assert.match(gateway, /\.upsert\([\s\S]*owner_id: ownerId[\s\S]*response_style:[\s\S]*prompt_mode:[\s\S]*thread_depth:/);

assert.match(studio, /action: "chat_preferences"/, "OwnerStudio must load server-side preferences");
assert.match(studio, /action: "save_chat_preferences"/, "OwnerStudio must persist changes server-side");
assert.match(studio, /updateChatSettings\(\{ responseStyle:/);
assert.match(studio, /updateChatSettings\(\{ promptMode:/);
assert.match(studio, /updateChatSettings\(\{ threadDepth:/);
assert.doesNotMatch(studio, /localStorage|sessionStorage|indexedDB/, "shared chat preferences must not be device-local");
console.log("OWNER chat preferences persistence policy checks passed.");
