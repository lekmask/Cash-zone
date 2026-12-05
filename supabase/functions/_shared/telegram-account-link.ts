export type TelegramAccountTargetInput = {
  ownerUserId?: string | null;
  telegramUserId?: string | null;
  authenticatedUserId?: string | null;
};

export type TelegramAccountTarget =
  | { kind: "conflict"; userId: null }
  | { kind: "existing"; userId: string }
  | { kind: "link"; userId: string }
  | { kind: "create"; userId: null };

/**
 * Resolve an account without ever merging two different Supabase identities.
 * A signed-in email account can claim an unlinked Telegram identity; an
 * already-linked Telegram identity can only resolve to that same account.
 */
export function resolveTelegramAccountTarget(
  input: TelegramAccountTargetInput
): TelegramAccountTarget {
  const ids = [
    input.ownerUserId,
    input.telegramUserId,
    input.authenticatedUserId
  ].filter((value): value is string => Boolean(value));
  if (new Set(ids).size > 1) return { kind: "conflict", userId: null };

  const userId = ids[0] ?? null;
  if (!userId) return { kind: "create", userId: null };
  if (input.ownerUserId || input.telegramUserId) return { kind: "existing", userId };
  return { kind: "link", userId };
}
