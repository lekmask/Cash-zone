import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "npm:@aws-sdk/client-s3";
import {
  BLOMP_S3_ENDPOINT,
  BLOMP_S3_REGION,
  isValidBlompCredentials,
  type BlompNamespace
} from "./blomp-account-security.ts";

export type ResolvedBlompAccount = {
  id: string;
  bucket: string;
  endpoint: string;
  region: string;
  client: S3Client;
  encryptionKey: CryptoKey;
};

const OBJECT_MAGIC = new TextEncoder().encode("CZENC1");
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}
const OBJECT_IV_BYTES = 12;

export async function resolveBlompStorageAccount(
  admin: any,
  ownerId: string,
  namespace: BlompNamespace,
  requestedAccountId?: string,
  allowNonActive = false
): Promise<ResolvedBlompAccount> {
  let accountId = requestedAccountId || "";
  if (!accountId) {
    const { data: route, error: routeError } = await admin.from("memory_storage_routes")
      .select("storage_account_id")
      .eq("owner_id", ownerId)
      .eq("namespace", namespace)
      .eq("is_primary", true)
      .maybeSingle();
    if (routeError || !route?.storage_account_id) throw new Error("BLOMP_ROUTE_NOT_CONFIGURED");
    accountId = route.storage_account_id;
  }

  const { data: account, error: accountError } = await admin.from("memory_storage_accounts")
    .select("id,bucket,endpoint,region,vault_secret_id,status")
    .eq("id", accountId)
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (accountError || !account || (!allowNonActive && account.status !== "ACTIVE") || !account.vault_secret_id) {
    throw new Error("BLOMP_ACCOUNT_UNAVAILABLE");
  }

  const { data: rawCredentials, error: secretError } = await admin.rpc("owner_read_blomp_secret", {
    p_secret_id: account.vault_secret_id
  });
  if (secretError || typeof rawCredentials !== "string") throw new Error("BLOMP_SECRET_UNAVAILABLE");

  let credentials: unknown;
  try { credentials = JSON.parse(rawCredentials); } catch { throw new Error("BLOMP_SECRET_INVALID"); }
  if (!credentials || typeof credentials !== "object") throw new Error("BLOMP_SECRET_INVALID");
  const values = credentials as Record<string, unknown>;
  if (!isValidBlompCredentials(values.accessKeyId, values.secretAccessKey)) {
    throw new Error("BLOMP_SECRET_INVALID");
  }
  if (typeof values.encryptionKey !== "string") throw new Error("BLOMP_ENCRYPTION_KEY_MISSING");
  let rawEncryptionKey: Uint8Array;
  try {
    const decoded = atob(values.encryptionKey);
    rawEncryptionKey = Uint8Array.from(decoded, character => character.charCodeAt(0));
  } catch { throw new Error("BLOMP_ENCRYPTION_KEY_INVALID"); }
  if (rawEncryptionKey.byteLength !== 32) throw new Error("BLOMP_ENCRYPTION_KEY_INVALID");
  const encryptionKey = await crypto.subtle.importKey(
    "raw", toArrayBuffer(rawEncryptionKey), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]
  );

  return {
    id: account.id,
    bucket: account.bucket,
    endpoint: account.endpoint || BLOMP_S3_ENDPOINT,
    region: account.region || BLOMP_S3_REGION,
    client: new S3Client({
      region: account.region || BLOMP_S3_REGION,
      endpoint: account.endpoint || BLOMP_S3_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: values.accessKeyId as string,
        secretAccessKey: values.secretAccessKey as string
      }
    }),
    encryptionKey
  };
}

export async function putBlompEncryptedObject(
  account: Pick<ResolvedBlompAccount, "bucket" | "client">,
  objectKey: string,
  encrypted: Uint8Array,
  sendCommand: (command: PutObjectCommand) => Promise<unknown> = command => account.client.send(command)
): Promise<void> {
  if (!objectKey || objectKey.length > 1024) throw new Error("BLOMP_OBJECT_KEY_INVALID");
  if (!(encrypted instanceof Uint8Array) || encrypted.byteLength === 0) throw new Error("BLOMP_OBJECT_EMPTY");
  await sendCommand(new PutObjectCommand({
    Bucket: account.bucket,
    Key: objectKey,
    Body: encrypted,
    ContentType: "application/octet-stream",
    ContentLength: encrypted.byteLength
  }));
}

export async function encryptBlompPayload(
  account: Pick<ResolvedBlompAccount, "id" | "encryptionKey">,
  plaintext: Uint8Array,
  objectKey: string
): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(OBJECT_IV_BYTES));
  if (!objectKey || objectKey.length > 1024) throw new Error("BLOMP_OBJECT_KEY_INVALID");
  const additionalData = new TextEncoder().encode(`CASH_ZONE:${account.id}:${objectKey}`);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData, tagLength: 128 },
    account.encryptionKey,
    toArrayBuffer(plaintext)
  ));
  const output = new Uint8Array(OBJECT_MAGIC.length + iv.length + ciphertext.length);
  output.set(OBJECT_MAGIC, 0);
  output.set(iv, OBJECT_MAGIC.length);
  output.set(ciphertext, OBJECT_MAGIC.length + iv.length);
  return output;
}

export async function decryptBlompPayload(
  account: Pick<ResolvedBlompAccount, "id" | "encryptionKey">,
  encrypted: Uint8Array,
  objectKey: string
): Promise<Uint8Array> {
  const minimumLength = OBJECT_MAGIC.length + OBJECT_IV_BYTES + 16;
  if (encrypted.byteLength < minimumLength) throw new Error("BLOMP_OBJECT_TOO_SHORT");
  for (let index = 0; index < OBJECT_MAGIC.length; index++) {
    if (encrypted[index] !== OBJECT_MAGIC[index]) throw new Error("BLOMP_OBJECT_FORMAT_INVALID");
  }
  const ivStart = OBJECT_MAGIC.length;
  const ciphertextStart = ivStart + OBJECT_IV_BYTES;
  const iv = encrypted.slice(ivStart, ciphertextStart);
  const ciphertext = encrypted.slice(ciphertextStart);
  if (!objectKey || objectKey.length > 1024) throw new Error("BLOMP_OBJECT_KEY_INVALID");
  const additionalData = new TextEncoder().encode(`CASH_ZONE:${account.id}:${objectKey}`);
  try {
    return new Uint8Array(await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: toArrayBuffer(iv), additionalData: toArrayBuffer(additionalData), tagLength: 128 },
      account.encryptionKey,
      toArrayBuffer(ciphertext)
    ));
  } catch {
    throw new Error("BLOMP_OBJECT_AUTH_FAILED");
  }
}


export async function getBlompEncryptedObject(
  account: Pick<ResolvedBlompAccount, "bucket" | "client">,
  objectKey: string,
  sendCommand: (command: GetObjectCommand) => Promise<unknown> = command => account.client.send(command)
): Promise<Uint8Array> {
  if (!objectKey || objectKey.length > 1024) throw new Error("BLOMP_OBJECT_KEY_INVALID");
  const response = await sendCommand(new GetObjectCommand({
    Bucket: account.bucket,
    Key: objectKey
  })) as { Body?: { transformToByteArray?: () => Promise<Uint8Array> } };
  if (typeof response?.Body?.transformToByteArray !== "function") {
    throw new Error("BLOMP_OBJECT_BODY_MISSING");
  }
  const bytes = await response.Body.transformToByteArray();
  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
    throw new Error("BLOMP_OBJECT_EMPTY");
  }
  return bytes;
}


const blompDeleteInFlight = new Map<string, Promise<void>>();

export type BlompDeleteAuthorization = {
  role: string;
  aal2: boolean;
  ownerApproved: boolean;
  permissionGranted: boolean;
  writesEnabled: boolean;
  aiMemoryWritesEnabled: boolean;
  ownerId: string;
  targetOwnerId: string;
  agentKey: string;
  targetAgentKey: string;
};

export async function deleteBlompEncryptedObject(
  account: Pick<ResolvedBlompAccount, "bucket" | "client">,
  objectKey: string,
  authorization: BlompDeleteAuthorization,
  sendCommand: (command: DeleteObjectCommand) => Promise<unknown> = command => account.client.send(command)
): Promise<void> {
  if (!objectKey || objectKey.length > 1024) throw new Error("BLOMP_OBJECT_KEY_INVALID");
  if (authorization.role !== "OWNER" || authorization.aal2 !== true ||
      authorization.ownerApproved !== true || authorization.permissionGranted !== true ||
      authorization.writesEnabled !== true || authorization.aiMemoryWritesEnabled !== true ||
      !authorization.ownerId || authorization.ownerId !== authorization.targetOwnerId ||
      !authorization.agentKey || authorization.agentKey !== authorization.targetAgentKey) {
    throw new Error("BLOMP_DELETE_FORBIDDEN");
  }
  const lockKey = `${account.bucket}:${objectKey}`;
  const existing = blompDeleteInFlight.get(lockKey);
  if (existing) return await existing;
  const operation = sendCommand(new DeleteObjectCommand({ Bucket: account.bucket, Key: objectKey }))
    .then(() => undefined);
  blompDeleteInFlight.set(lockKey, operation);
  try {
    await operation;
  } finally {
    if (blompDeleteInFlight.get(lockKey) === operation) blompDeleteInFlight.delete(lockKey);
  }
}

export function isBlompRetryableError(error: unknown): boolean {
  const value = error as { name?: string; code?: string; $metadata?: { httpStatusCode?: number }; message?: string };
  const status = value?.$metadata?.httpStatusCode;
  const code = value?.code || value?.name || "";
  if (status === 403 || status === 404 || code === "AccessDenied" || code === "NoSuchKey" || code === "NotFound") return false;
  if (typeof status === "number" && [408, 425, 429, 500, 502, 503, 504].includes(status)) return true;
  return ["TimeoutError", "ETIMEDOUT", "ECONNRESET", "ECONNREFUSED", "SlowDown", "RequestTimeout"].includes(code);
}

export async function getBlompEncryptedObjectWithRetry(
  account: Pick<ResolvedBlompAccount, "bucket" | "client">,
  objectKey: string,
  options: {
    maxAttempts?: number;
    baseDelayMs?: number;
    sendCommand?: (command: GetObjectCommand) => Promise<unknown>;
    delay?: (milliseconds: number) => Promise<void>;
  } = {}
): Promise<Uint8Array> {
  const maxAttempts = Math.min(5, Math.max(1, Math.floor(options.maxAttempts ?? 3)));
  const baseDelayMs = Math.min(2000, Math.max(0, options.baseDelayMs ?? 100));
  const delay = options.delay ?? (milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)));
  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      return await getBlompEncryptedObject(account, objectKey, options.sendCommand);
    } catch (error) {
      if (attempt >= maxAttempts || !isBlompRetryableError(error)) throw error;
      await delay(baseDelayMs * (2 ** (attempt - 1)));
    }
  }
}
