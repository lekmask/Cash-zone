export type TelegramWebAppUser = {
  id: number;
  username?: string;
  first_name?: string;
  last_name?: string;
};

export type ValidatedTelegramInitData = {
  user: TelegramWebAppUser;
  startParam: string | null;
};

const bytesToHex = (bytes: Uint8Array) =>
  Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");

/**
 * Validates Telegram Mini App initData using Telegram's documented two-step
 * HMAC-SHA256 derivation. The optional clock value makes expiry checks testable.
 */
export async function validateTelegramInitData(
  initData: string,
  botToken: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): Promise<ValidatedTelegramInitData | null> {
  if (!initData || initData.length > 4096 || !botToken) return null;

  const params = new URLSearchParams(initData);
  const entries = Array.from(params.entries());
  if (new Set(entries.map(([key]) => key)).size !== entries.length) return null;

  const hash = params.get("hash");
  const authDateValue = params.get("auth_date");
  if (!hash || !/^[a-f0-9]{64}$/i.test(hash) || !authDateValue || !/^\\d+$/.test(authDateValue)) return null;
  const authDate = Number(authDateValue);
  if (!Number.isSafeInteger(authDate)) return null;
  if (authDate > nowSeconds + 30 || nowSeconds - authDate > 300) return null;

  const checkString = entries
    .filter(([key]) => key !== "hash")
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const encoder = new TextEncoder();
  const secretKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode("WebAppData"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const secret = await crypto.subtle.sign("HMAC", secretKey, encoder.encode(botToken));
  const signingKey = await crypto.subtle.importKey(
    "raw",
    secret,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const calculatedHash = bytesToHex(
    new Uint8Array(await crypto.subtle.sign("HMAC", signingKey, encoder.encode(checkString)))
  );

  const expectedHash = hash.toLowerCase();
  let hashDifference = 0;
  for (let index = 0; index < calculatedHash.length; index += 1) {
    hashDifference |= calculatedHash.charCodeAt(index) ^ expectedHash.charCodeAt(index);
  }
  if (hashDifference !== 0) return null;

  try {
    const user = JSON.parse(params.get("user") || "null");
    if (!Number.isSafeInteger(user?.id) || user.id <= 0) return null;
    const startParam = params.get("start_param");
    return {
      user: user as TelegramWebAppUser,
      startParam: typeof startParam === "string" ? startParam : null
    };
  } catch {
    return null;
  }
}
