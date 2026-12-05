import { decryptBlompPayload, encryptBlompPayload } from "./blomp-storage-runtime.ts";

Deno.test("Blomp payload encryption round-trips with AES-256-GCM", async () => {
  const encryptionKey = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
  const account = { id: "11111111-1111-4111-8111-111111111111", encryptionKey };
  const plaintext = new TextEncoder().encode("CASH ZONE persistent memory");
  const encrypted = await encryptBlompPayload(account, plaintext, "owner/test/object.json");
  if (encrypted.byteLength <= plaintext.byteLength) throw new Error("Ciphertext framing missing");
  const decrypted = await decryptBlompPayload(account, encrypted, "owner/test/object.json");
  if (new TextDecoder().decode(decrypted) !== new TextDecoder().decode(plaintext)) {
    throw new Error("AES-GCM round-trip mismatch");
  }
});

Deno.test("Blomp payload encryption authenticates account identity and ciphertext", async () => {
  const encryptionKey = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
  const account = { id: "11111111-1111-4111-8111-111111111111", encryptionKey };
  const otherAccount = { id: "22222222-2222-4222-8222-222222222222", encryptionKey };
  const objectKey = "owner/test/object.json";
  const encrypted = await encryptBlompPayload(account, new TextEncoder().encode("private"), objectKey);
  let crossAccountRejected = false;
  try { await decryptBlompPayload(otherAccount, encrypted, objectKey); } catch { crossAccountRejected = true; }
  if (!crossAccountRejected) throw new Error("Ciphertext decrypted under a different account identity");

  let crossObjectRejected = false;
  try { await decryptBlompPayload(account, encrypted, "owner/test/other-object.json"); } catch { crossObjectRejected = true; }
  if (!crossObjectRejected) throw new Error("Ciphertext decrypted under a different object key");

  const tampered = encrypted.slice();
  tampered[tampered.length - 1] ^= 0x01;
  let tamperRejected = false;
  try { await decryptBlompPayload(account, tampered, "owner/test/object.json"); } catch { tamperRejected = true; }
  if (!tamperRejected) throw new Error("Tampered ciphertext was accepted");
});
