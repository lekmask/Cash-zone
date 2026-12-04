const encoder = new TextEncoder();
const decoder = new TextDecoder();

function decodeBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

export async function verifySchedulerPayload(
  payload: { secret?: string; timestamp?: string; requestId?: string; body?: string },
  signature: string
): Promise<boolean> {
  const { secret, timestamp, requestId, body } = payload;
  if (typeof secret !== "string" || secret.length < 32) return false;
  if (!/^\d{13}$/.test(String(timestamp))) return false;
  if (!/^[0-9a-f-]{36}$/i.test(String(requestId))) return false;
  if (typeof body !== "string" || body.length > 2048) return false;
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(signature)) return false;
  const sentAt = Number(timestamp);
  if (!Number.isSafeInteger(sentAt) || Math.abs(Date.now() - sentAt) > 5 * 60 * 1000) return false;
  try {
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    return await crypto.subtle.verify("HMAC", key, decodeBase64Url(signature), encoder.encode(`${timestamp}.${requestId}.${body}`));
  } catch {
    return false;
  }
}
