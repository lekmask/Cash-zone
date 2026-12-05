export function offerwallSignaturePayload(userId: string, transactionId: string, currencyAmount: string): string {
  // Offerwall.GG documents exactly these three signed postback fields.
  return `${userId}:${transactionId}:${currencyAmount}`;
}
export async function signOfferwallPostback(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
export function safeEqualOfferwallHex(a: string, b: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(a) || !/^[a-f0-9]{64}$/i.test(b) || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
export type OfferwallTestMode = "test" | "live" | "invalid";
export function classifyOfferwallTestFlag(value: string): OfferwallTestMode {
  if (value === "1") return "test";
  if (value === "0") return "live";
  return "invalid";
}
