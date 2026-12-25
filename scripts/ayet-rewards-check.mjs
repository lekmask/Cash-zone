import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const edge = await readFile(new URL("../supabase/functions/ayet-rewards/index.ts", import.meta.url), "utf8");
const migration = await readFile(new URL("../supabase/migrations/20261202003642_add_ayet_rewards_integration.sql", import.meta.url), "utf8");
const chargebackMigration = await readFile(new URL("../supabase/migrations/20261206010000_ayet_chargeback_idempotency.sql", import.meta.url), "utf8");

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
]) assert.ok(migration.includes(token), `Missing AYET historical baseline safeguard: ${token}`);

for (const token of [
  "primary key (transaction_id, callback_type)",
  "auth.jwt()->>'role'",
  "on conflict (transaction_id, callback_type) do nothing",
  "recovery_due",
  "recovery_due = greatest(0, abs(amount) - abs(wallet_delta))",
  "recovered_amount",
  "Original conversion not found",
  "left(p_transaction_id, 2) = 'r-'",
  "substring(p_transaction_id from 3)",
  "where transaction_id = v_original_transaction_id",
  "v_credit.user_id <> p_user_id",
  "least(v_wallet.balance, abs(v_amount))",
]) assert.ok(chargebackMigration.includes(token), `Missing AYET chargeback safeguard: ${token}`);

console.log("AYET callback safeguards verified (static checks only; no wallet was credited).");
