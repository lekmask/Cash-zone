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

Deno.test("Blomp archive PUT uses the expected S3 request through an injected mock transport", async () => {
  const { putBlompEncryptedObject } = await import("./blomp-storage-runtime.ts");
  const encrypted = new Uint8Array([67, 90, 69, 78, 67, 49, 1, 2, 3]);
  const captured: Array<Record<string, unknown>> = [];
  const mockAccount = { bucket: "cash-zone-test", client: {} } as any;
  await putBlompEncryptedObject(mockAccount, "owner/test/archive.json", encrypted, async command => {
    captured.push(command.input as unknown as Record<string, unknown>);
    return {};
  });
  if (captured.length !== 1) throw new Error("Expected exactly one mocked S3 PUT");
  const input = captured[0];
  if (input.Bucket !== "cash-zone-test") throw new Error("Unexpected bucket");
  if (input.Key !== "owner/test/archive.json") throw new Error("Unexpected object key");
  if (input.ContentType !== "application/octet-stream") throw new Error("Unexpected content type");
  if (input.ContentLength !== encrypted.byteLength) throw new Error("Unexpected content length");
  if (input.Body !== encrypted) throw new Error("Encrypted body must be passed unchanged");
});

Deno.test("Blomp archive PUT rejects invalid keys and empty encrypted bodies before transport", async () => {
  const { putBlompEncryptedObject } = await import("./blomp-storage-runtime.ts");
  let sends = 0;
  const mockAccount = { bucket: "cash-zone-test", client: {} } as any;
  const send = async () => { sends += 1; return {}; };
  let keyRejected = false;
  try { await putBlompEncryptedObject(mockAccount, "", new Uint8Array([1]), send); } catch { keyRejected = true; }
  let bodyRejected = false;
  try { await putBlompEncryptedObject(mockAccount, "owner/test/archive.json", new Uint8Array(), send); } catch { bodyRejected = true; }
  if (!keyRejected || !bodyRejected) throw new Error("Invalid S3 PUT arguments were not rejected");
  if (sends !== 0) throw new Error("Invalid S3 PUT unexpectedly reached transport");
});

Deno.test("concurrent Blomp archive retries converge on one deterministic mock object key", async () => {
  const { putBlompEncryptedObject } = await import("./blomp-storage-runtime.ts");
  const objects = new Map<string, Uint8Array>();
  let putCount = 0;
  const mockAccount = { bucket: "cash-zone-test", client: {} } as any;
  const key = "owner/test/agents/owner-control-agent/conversations/thread/request.json";
  const encrypted = new Uint8Array([67, 90, 69, 78, 67, 49, 4, 5, 6]);
  const send = async (command: any) => {
    putCount += 1;
    const input = command.input as { Key: string; Body: Uint8Array };
    await Promise.resolve();
    objects.set(input.Key, input.Body);
    return {};
  };
  await Promise.all([
    putBlompEncryptedObject(mockAccount, key, encrypted, send),
    putBlompEncryptedObject(mockAccount, key, encrypted, send)
  ]);
  if (putCount !== 2) throw new Error("Expected two simulated concurrent PUT attempts");
  if (objects.size !== 1 || !objects.has(key)) throw new Error("Concurrent retries did not converge on the deterministic object key");
  if (objects.get(key)?.byteLength !== encrypted.byteLength) throw new Error("Mock object body was not retained");
});


Deno.test("Blomp encrypted S3 GET validates the request and returns mocked ciphertext", async () => {
  const { getBlompEncryptedObject } = await import("./blomp-storage-runtime.ts");
  const expected = new Uint8Array([67, 90, 69, 78, 67, 49, 9, 8, 7]);
  const mockAccount = { bucket: "cash-zone-test", client: {} } as any;
  let calls = 0;
  const stored = await getBlompEncryptedObject(mockAccount, "owner/test/archive.json", async command => {
    calls += 1;
    const input = command.input as { Bucket: string; Key: string };
    if (input.Bucket !== "cash-zone-test") throw new Error("Unexpected GET bucket");
    if (input.Key !== "owner/test/archive.json") throw new Error("Unexpected GET key");
    return { Body: { transformToByteArray: async () => expected } };
  });
  if (calls !== 1) throw new Error("Expected exactly one mocked S3 GET");
  if (stored !== expected) throw new Error("GET helper must return the downloaded ciphertext bytes");
});

Deno.test("Blomp encrypted S3 GET rejects invalid keys and missing bodies", async () => {
  const { getBlompEncryptedObject } = await import("./blomp-storage-runtime.ts");
  const mockAccount = { bucket: "cash-zone-test", client: {} } as any;
  let sends = 0;
  let keyRejected = false;
  try {
    await getBlompEncryptedObject(mockAccount, "", async () => { sends += 1; return {}; });
  } catch { keyRejected = true; }
  let bodyRejected = false;
  try {
    await getBlompEncryptedObject(mockAccount, "owner/test/missing.json", async () => {
      sends += 1;
      return {};
    });
  } catch { bodyRejected = true; }
  if (!keyRejected || !bodyRejected) throw new Error("Invalid GET input or missing body was not rejected");
  if (sends !== 1) throw new Error("Invalid GET key unexpectedly reached transport");
});

Deno.test("mocked S3 PUT then GET restores and decrypts the original Blomp archive", async () => {
  const { getBlompEncryptedObject, putBlompEncryptedObject } = await import("./blomp-storage-runtime.ts");
  const encryptionKey = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
  const account = {
    id: "33333333-3333-4333-8333-333333333333",
    encryptionKey,
    bucket: "cash-zone-test",
    client: {}
  } as any;
  const key = "owner/test/restore/conversation.json";
  const plaintext = new TextEncoder().encode(JSON.stringify({
    version: 1,
    conversation_id: "mock-conversation",
    messages: [{ role: "user", content: "isolated restore test" }]
  }));
  const encrypted = await encryptBlompPayload(account, plaintext, key);
  const objects = new Map<string, Uint8Array>();
  await putBlompEncryptedObject(account, key, encrypted, async command => {
    const input = command.input as { Bucket: string; Key: string; Body: Uint8Array };
    if (input.Bucket !== "cash-zone-test") throw new Error("Unexpected PUT bucket");
    objects.set(input.Key, input.Body);
    return {};
  });
  const downloaded = await getBlompEncryptedObject(account, key, async command => {
    const input = command.input as { Bucket: string; Key: string };
    if (input.Bucket !== "cash-zone-test") throw new Error("Unexpected GET bucket");
    const body = objects.get(input.Key);
    return body ? { Body: { transformToByteArray: async () => body } } : {};
  });
  const restored = await decryptBlompPayload(account, downloaded, key);
  if (new TextDecoder().decode(restored) !== new TextDecoder().decode(plaintext)) {
    throw new Error("Mocked S3 restore did not reproduce the original plaintext");
  }
  const record = JSON.parse(new TextDecoder().decode(restored));
  if (record.messages?.[0]?.content !== "isolated restore test") {
    throw new Error("Restored archive content did not match");
  }
});
