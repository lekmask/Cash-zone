type ReplayAdmin = {
  from: (table: string) => {
    delete: () => {
      lt: (column: string, value: string) => PromiseLike<{ error: { code?: string } | null }>;
    };
    insert: (row: { init_data_hash: string; expires_at: string }) =>
      PromiseLike<{ error: { code?: string } | null }>;
  };
};

export type TelegramReplayClaim =
  | { ok: true }
  | { ok: false; reason: "replay" | "store_error" };

const REPLAY_WINDOW_MS = 5 * 60 * 1000;

/**
 * Atomically claims a Telegram initData payload in a service-role-only table.
 * The unique hash prevents the same signed payload from minting multiple sessions.
 */
export async function claimTelegramInitDataReplay(
  admin: ReplayAdmin,
  initData: string,
  now = new Date()
): Promise<TelegramReplayClaim> {
  if (typeof initData !== "string" || !initData || !(now instanceof Date) || !Number.isFinite(now.getTime())) {
    return { ok: false, reason: "store_error" };
  }

  try {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(initData));
    const initDataHash = Array.from(new Uint8Array(digest), byte =>
      byte.toString(16).padStart(2, "0")
    ).join("");
    const expiresAt = new Date(now.getTime() + REPLAY_WINDOW_MS).toISOString();

    const { error: cleanupError } = await admin
      .from("telegram_auth_replays")
      .delete()
      .lt("expires_at", now.toISOString());
    if (cleanupError) return { ok: false, reason: "store_error" };

    const { error } = await admin.from("telegram_auth_replays").insert({
      init_data_hash: initDataHash,
      expires_at: expiresAt
    });
    if (error?.code === "23505") return { ok: false, reason: "replay" };
    if (error) return { ok: false, reason: "store_error" };
    return { ok: true };
  } catch {
    return { ok: false, reason: "store_error" };
  }
}
