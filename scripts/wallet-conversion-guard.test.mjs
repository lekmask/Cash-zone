import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("../docs/20261205230000_guard_missing_poker_wallet.sql", import.meta.url), "utf8");
const start = sql.indexOf("create or replace function public.convert_free_to_poker");
const end = sql.indexOf("$function$;", start);
const fn = sql.slice(start, end);

test("conversion checks the destination POKER wallet before any balance update", () => {
  const targetCheck = fn.indexOf("if v_poker.id is null then");
  const firstUpdate = fn.indexOf("update public.wallets");
  assert.notEqual(targetCheck, -1);
  assert.notEqual(firstUpdate, -1);
  assert.ok(targetCheck < firstUpdate, "missing POKER wallet must fail before the FREE debit");
  assert.match(fn, /Portefeuille POKER indisponible/);
});

test("both wallet rows are locked before the conversion writes", () => {
  const freeLock = fn.indexOf("wallet_type='FREE'");
  const pokerLock = fn.indexOf("wallet_type='POKER'");
  const firstUpdate = fn.indexOf("update public.wallets");
  assert.ok(freeLock >= 0 && pokerLock > freeLock && firstUpdate > pokerLock);
  assert.match(fn, /where user_id=auth\.uid\(\) and wallet_type='FREE'\s+for update/);
  assert.match(fn, /where user_id=auth\.uid\(\) and wallet_type='POKER'\s+for update/);
});

test("conversion preserves the existing 2:1 ratio and transaction ledger", () => {
  assert.match(fn, /v_poker_amount := p_free \/ 2/);
  assert.match(fn, /'CONVERSION_TO_POKER'/);
  assert.match(fn, /'CONVERSION_FROM_FREE'/);
});

test("conversion retains authentication, amount validation, and client grants", () => {
  assert.match(fn, /if auth\.uid\(\) is null then/);
  assert.match(fn, /p_free <> round\(p_free,6\)/);
  assert.match(sql, /revoke all on function public\.convert_free_to_poker\(numeric\) from public, anon/);
  assert.match(sql, /grant execute on function public\.convert_free_to_poker\(numeric\) to authenticated/);
});
