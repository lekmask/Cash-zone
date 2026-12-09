import { evaluateOwnerTelegramLink } from "./owner-telegram-link-policy.ts";

Deno.test("allows a new Telegram identity to link to the authenticated OWNER", () => {
  const result = evaluateOwnerTelegramLink(null, "owner-user-1");
  if (!result.allowed || result.alreadyLinked) throw new Error("New OWNER link should be allowed");
});

Deno.test("allows an idempotent retry by the same OWNER", () => {
  const result = evaluateOwnerTelegramLink("owner-user-1", "owner-user-1");
  if (!result.allowed || !result.alreadyLinked) throw new Error("Same OWNER retry should be idempotent");
});

Deno.test("rejects a Telegram identity already linked to another OWNER", () => {
  const result = evaluateOwnerTelegramLink("owner-user-1", "owner-user-2");
  if (result.allowed || result.reason !== "linked_to_another_owner") {
    throw new Error("Cross-OWNER Telegram reassignment must be rejected");
  }
});

Deno.test("rejects missing or invalid OWNER identities", () => {
  for (const ownerId of [null, undefined, "", 42, {}]) {
    const result = evaluateOwnerTelegramLink(null, ownerId);
    if (result.allowed || result.reason !== "invalid_owner_identity") {
      throw new Error("Invalid OWNER identity must be rejected");
    }
  }
});
