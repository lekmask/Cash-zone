export type OwnerTelegramLinkDecision =
  | { allowed: true; alreadyLinked: boolean }
  | { allowed: false; reason: "linked_to_another_owner" | "invalid_owner_identity" };

/**
 * Prevents one Telegram identity from being claimed by a different OWNER.
 * A repeat request from the same OWNER is idempotently allowed.
 */
export function evaluateOwnerTelegramLink(
  existingOwnerId: unknown,
  requestingOwnerId: unknown
): OwnerTelegramLinkDecision {
  if (typeof requestingOwnerId !== "string" || requestingOwnerId.trim().length === 0) {
    return { allowed: false, reason: "invalid_owner_identity" };
  }
  if (existingOwnerId !== null && existingOwnerId !== undefined &&
      (typeof existingOwnerId !== "string" || existingOwnerId !== requestingOwnerId)) {
    return { allowed: false, reason: "linked_to_another_owner" };
  }
  return {
    allowed: true,
    alreadyLinked: existingOwnerId === requestingOwnerId
  };
}
