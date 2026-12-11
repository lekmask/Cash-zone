import { claimTelegramInitDataReplay } from "./telegram-init-data-replay.ts";

function replayStore(options: { cleanupError?: boolean; insertError?: { code?: string } } = {}) {
  const rows = new Set<string>();
  const storedRows: Array<{ init_data_hash: string; expires_at: string }> = [];
  return {
    rows,
    storedRows,
    admin: {
      from(table: string) {
        if (table !== "telegram_auth_replays") throw new Error("Unexpected table");
        return {
          delete() {
            return {
              async lt(column: string, value: string) {
                if (column !== "expires_at" || !value) throw new Error("Unexpected cleanup filter");
                return { error: options.cleanupError ? { code: "XX000" } : null };
              }
            };
          },
          async insert(row: { init_data_hash: string; expires_at: string }) {
            if (options.insertError) return { error: options.insertError };
            if (rows.has(row.init_data_hash)) return { error: { code: "23505" } };
            rows.add(row.init_data_hash);
            storedRows.push(row);
            return { error: null };
          }
        };
      }
    }
  };
}

Deno.test("claims a Telegram initData digest once and rejects replay", async () => {
  const store = replayStore();
  const now = new Date("2026-12-11T12:00:00.000Z");
  const payload = "auth_date=1800000000&query_id=unique-signed-payload";

  const first = await claimTelegramInitDataReplay(store.admin, payload, now);
  const second = await claimTelegramInitDataReplay(store.admin, payload, now);

  if (!first.ok) throw new Error("First claim must succeed");
  if (second.ok || second.reason !== "replay") throw new Error("Second claim must be rejected as replay");
  if (store.storedRows.length !== 1) throw new Error("Replay must not create another row");
  if (store.storedRows[0].init_data_hash === payload) throw new Error("Raw Telegram initData must never be stored");
  if (!/^[0-9a-f]{64}$/.test(store.storedRows[0].init_data_hash)) throw new Error("Expected a SHA-256 digest");
});

Deno.test("fails closed when replay cleanup or insertion fails", async () => {
  const cleanupFailure = await claimTelegramInitDataReplay(
    replayStore({ cleanupError: true }).admin,
    "signed-payload",
    new Date("2026-12-11T12:00:00.000Z")
  );
  if (cleanupFailure.ok || cleanupFailure.reason !== "store_error") {
    throw new Error("Cleanup failure must fail closed");
  }

  const insertFailure = await claimTelegramInitDataReplay(
    replayStore({ insertError: { code: "XX000" } }).admin,
    "signed-payload",
    new Date("2026-12-11T12:00:00.000Z")
  );
  if (insertFailure.ok || insertFailure.reason !== "store_error") {
    throw new Error("Insert failure must fail closed");
  }
});
