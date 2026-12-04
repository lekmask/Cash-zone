const encoder = new TextEncoder();

export function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

export function encodeBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function signSchedulerPayload(secret, timestamp, requestId, body) {
  if (typeof secret !== "string" || secret.length < 32) throw new Error("SCHEDULER_SECRET_INVALID");
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}.${requestId}.${body}`));
  return encodeBase64Url(new Uint8Array(signature));
}

export async function verifySchedulerPayload({ secret, timestamp, requestId, body, signature, now = Date.now() }) {
  if (typeof secret !== "string" || secret.length < 32) return false;
  if (!/^\d{13}$/.test(String(timestamp))) return false;
  if (!/^[0-9a-f-]{36}$/i.test(String(requestId))) return false;
  if (typeof body !== "string" || body.length > 2048) return false;
  if (typeof signature !== "string" || !/^[A-Za-z0-9_-]{40,60}$/.test(signature)) return false;
  const sentAt = Number(timestamp);
  if (!Number.isSafeInteger(sentAt) || Math.abs(now - sentAt) > 5 * 60 * 1000) return false;
  try {
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    return await crypto.subtle.verify("HMAC", key, decodeBase64Url(signature), encoder.encode(`${timestamp}.${requestId}.${body}`));
  } catch {
    return false;
  }
}
