import { validateTelegramInitData } from "./telegram-init-data.ts";
import { resolveTelegramAccountTarget } from "./telegram-account-link.ts";

const BOT_TOKEN = "123456:unit-test-token";
const NOW = 1_800_000_000;

async function signedInitData(
  fields: Record<string, string>,
  botToken = BOT_TOKEN
): Promise<string> {
  const entries = Object.entries(fields);
  const checkString = entries
    .sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const encoder = new TextEncoder();
  const secretKey = await crypto.subtle.importKey(
    "raw", encoder.encode("WebAppData"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const secret = await crypto.subtle.sign("HMAC", secretKey, encoder.encode(botToken));
  const signingKey = await crypto.subtle.importKey(
    "raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", signingKey, encoder.encode(checkString)));
  const hash = Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
  const params = new URLSearchParams();
  for (const [key, value] of entries) params.append(key, value);
  params.append("hash", hash);
  return params.toString();
}

const baseFields = (authDate = String(NOW)) => ({
  auth_date: authDate,
  query_id: "AAE-unit-test",
  user: JSON.stringify({ id: 123456789, username: "cashzone_test" }),
  start_param: "ref_TEST1234"
});

Deno.test("accepts valid signed initData and preserves signed referral start_param", async () => {
  const initData = await signedInitData(baseFields());
  const result = await validateTelegramInitData(initData, BOT_TOKEN, NOW);
  if (!result) throw new Error("Expected valid Telegram initData to be accepted");
  if (result.user.id !== 123456789) throw new Error("Unexpected Telegram user ID");
  if (result.startParam !== "ref_TEST1234") throw new Error("Signed referral parameter was not preserved");
});

Deno.test("rejects a modified payload", async () => {
  const initData = await signedInitData(baseFields());
  const modified = initData.replace("cashzone_test", "attacker_test");
  const result = await validateTelegramInitData(modified, BOT_TOKEN, NOW);
  if (result !== null) throw new Error("Modified initData must be rejected");
});

Deno.test("rejects expired authentication data", async () => {
  const initData = await signedInitData(baseFields(String(NOW - 301)));
  const result = await validateTelegramInitData(initData, BOT_TOKEN, NOW);
  if (result !== null) throw new Error("Expired initData must be rejected");
});

Deno.test("rejects authentication dates too far in the future", async () => {
  const initData = await signedInitData(baseFields(String(NOW + 31)));
  const result = await validateTelegramInitData(initData, BOT_TOKEN, NOW);
  if (result !== null) throw new Error("Future-dated initData must be rejected");
});

Deno.test("rejects duplicate query parameters", async () => {
  const initData = await signedInitData(baseFields());
  const result = await validateTelegramInitData(`${initData}&auth_date=${NOW}`, BOT_TOKEN, NOW);
  if (result !== null) throw new Error("Duplicate query parameters must be rejected");
});

Deno.test("rejects an invalid Telegram user payload", async () => {
  const initData = await signedInitData({ ...baseFields(), user: JSON.stringify({ id: -1 }) });
  const result = await validateTelegramInitData(initData, BOT_TOKEN, NOW);
  if (result !== null) throw new Error("Invalid Telegram user ID must be rejected");
});

Deno.test("rejects malformed or oversized input and an empty bot token", async () => {
  if (await validateTelegramInitData("", BOT_TOKEN, NOW) !== null) throw new Error("Empty input accepted");
  if (await validateTelegramInitData("x".repeat(4097), BOT_TOKEN, NOW) !== null) throw new Error("Oversized input accepted");
  const valid = await signedInitData(baseFields());
  if (await validateTelegramInitData(valid, "", NOW) !== null) throw new Error("Empty bot token accepted");
});

Deno.test("rejects a missing authentication date", async () => {
  const fields = baseFields();
  delete (fields as Partial<typeof fields>).auth_date;
  const initData = await signedInitData(fields);
  const result = await validateTelegramInitData(initData, BOT_TOKEN, NOW);
  if (result !== null) throw new Error("Missing auth_date must be rejected");
});


Deno.test("links a signed-in email account when the Telegram identity is not yet linked", () => {
  const target = resolveTelegramAccountTarget({ authenticatedUserId: "user-a" });
  if (target.kind !== "link" || target.userId !== "user-a") {
    throw new Error("Expected the existing authenticated account to be linked");
  }
});

Deno.test("reuses an existing Telegram account when the signed-in user matches", () => {
  const target = resolveTelegramAccountTarget({
    telegramUserId: "user-a",
    authenticatedUserId: "user-a"
  });
  if (target.kind !== "existing" || target.userId !== "user-a") {
    throw new Error("Expected the matching Telegram account to be reused");
  }
});

Deno.test("rejects attempts to switch a Telegram identity to a different account", () => {
  const target = resolveTelegramAccountTarget({
    telegramUserId: "user-a",
    authenticatedUserId: "user-b"
  });
  if (target.kind !== "conflict") {
    throw new Error("A conflicting Telegram account must never be merged");
  }
});

Deno.test("rejects conflicting OWNER and legacy Telegram links", () => {
  const target = resolveTelegramAccountTarget({
    ownerUserId: "owner-a",
    telegramUserId: "user-b"
  });
  if (target.kind !== "conflict") {
    throw new Error("Conflicting OWNER and Telegram links must be rejected");
  }
});

Deno.test("creates a Telegram-only account only when no account is signed in or linked", () => {
  const target = resolveTelegramAccountTarget({});
  if (target.kind !== "create") {
    throw new Error("Expected new Telegram identity creation");
  }
});
