import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const edge = await readFile(new URL("../supabase/functions/ayet-rewards/index.ts", import.meta.url), "utf8");
const migration = await readFile(new URL("../supabase/migrations/20261202003642_add_ayet_rewards_integration.sql", import.meta.url), "utf8");

for (const token of [
  'if (req.method !== "GET")',
  "new Set(entries.map(([key]) => key)).size !== entries.length",
  "X-Ayetstudios-Security-Hash",
  "hmacSha256(publisherKey, canonical)",
  "UNKNOWN_ADSLOT",
  "isUuid(externalIdentifier)",
  "Math.abs(amount) > 1000000",
  'service.rpc("apply_ayet_reward"',
]) assert.ok(edge.includes(token), `Missing AYET callback safeguard: ${token}`);

for (const token of [
  "transaction_id text primary key",
  "alter table public.ayet_reward_events enable row level security",
  "from public, anon, authenticated",
  "to service_role",
  "Service role required",
  "greatest(0, v_wallet.balance + p_amount)",
  "on conflict (transaction_id) do nothing",
]) assert.ok(migration.includes(token), `Missing AYET database safeguard: ${token}`);

console.log("AYET callback safeguards verified (static checks only; no wallet was credited).");
