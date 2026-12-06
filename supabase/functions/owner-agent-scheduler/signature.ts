const encoder = new TextEncoder();
const SIGNED_METHOD = "POST";
const SIGNED_PATH = "/functions/v1/owner-agent-scheduler";
function decodeBase64Url(value: string) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(value)) throw new Error("SCHEDULER_SIGNATURE_ENCODING_INVALID");
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}
async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
export async function verifySchedulerPayload(payload: { secret?: string; timestamp?: string; requestId?: string; body?: string }, signature: string): Promise<boolean> {
  const { secret, timestamp, requestId, body } = payload;
  if (typeof secret !== "string" || encoder.encode(secret).length < 32) return false;
  if (!/^\d{13}$/.test(String(timestamp))) return false;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(requestId))) return false;
  if (typeof body !== "string" || encoder.encode(body).length > 2048) return false;
  if (typeof signature !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(signature)) return false;
  const sentAt = Number(timestamp);
  if (!Number.isSafeInteger(sentAt) || Math.abs(Date.now() - sentAt) > 120_000) return false;
  try {
    const bodyHash = await sha256Hex(body);
    const canonical = \`v2\n\${SIGNED_METHOD}\n\${SIGNED_PATH}\n\${timestamp}\n\${requestId}\n\${bodyHash}\`;
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    return await crypto.subtle.verify("HMAC", key, decodeBase64Url(signature), encoder.encode(canonical));
  } catch { return false; }
}
