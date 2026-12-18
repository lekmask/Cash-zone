import { verifySchedulerPayload } from "./signature.ts";

const encoder = new TextEncoder();
const secret = "scheduler-test-secret-material-32-bytes-minimum";
const requestId = "123e4567-e89b-42d3-a456-426614174000";
async function signV2(timestamp: string, body: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(body));
  const hex = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  const canonical = "v2\nPOST\n/functions/v1/owner-agent-scheduler\n" + timestamp + "\n" + requestId + "\n" + hex;
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(canonical));
  return btoa(String.fromCharCode(...new Uint8Array(signature))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
Deno.test("Edge Function accepts the canonical Worker HMAC v2 message", async () => {
  const timestamp = String(Date.now());
  const body = JSON.stringify({ invocation_id: requestId, scheduled_at: new Date(Number(timestamp)).toISOString(), cron: "*/15 * * * *" });
  const signature = await signV2(timestamp, body);
  if (!await verifySchedulerPayload({ secret, timestamp, requestId, body }, signature)) throw new Error("HMAC v2 signature rejected");
});
Deno.test("Edge Function rejects tampering, legacy v1, stale timestamps and invalid UUIDs", async () => {
  const timestamp = String(Date.now());
  const body = JSON.stringify({ invocation_id: requestId, scheduled_at: new Date(Number(timestamp)).toISOString() });
  const signature = await signV2(timestamp, body);
  if (await verifySchedulerPayload({ secret, timestamp, requestId, body: body + " ", }, signature)) throw new Error("Tampered body accepted");
  const stale = String(Date.now() - 120001);
  const staleSignature = await signV2(stale, body);
  if (await verifySchedulerPayload({ secret, timestamp: stale, requestId, body }, staleSignature)) throw new Error("Stale signature accepted");
  if (await verifySchedulerPayload({ secret, timestamp, requestId: "123e4567-e89b-12d3-a456-426614174000", body }, signature)) throw new Error("Non-v4 UUID accepted");
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const legacyBytes = await crypto.subtle.sign("HMAC", key, encoder.encode(timestamp + "." + requestId + "." + body));
  const legacy = btoa(String.fromCharCode(...new Uint8Array(legacyBytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  if (await verifySchedulerPayload({ secret, timestamp, requestId, body }, legacy)) throw new Error("Legacy v1 signature accepted");
});
