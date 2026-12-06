const DB_NAME = "cash-zone-owner-device-v2";
const STORE_NAME = "device-keys";
const DB_VERSION = 1;

function openKeyDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "label" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("DEVICE_KEY_STORAGE_UNAVAILABLE"));
  });
}

async function withStore(mode, operation) {
  const db = await openKeyDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const store = tx.objectStore(STORE_NAME);
      let result;
      try { result = operation(store, resolve, reject); }
      catch (error) { reject(error); }
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || new Error("DEVICE_KEY_STORAGE_FAILED"));
      tx.onabort = () => reject(tx.error || new Error("DEVICE_KEY_STORAGE_ABORTED"));
    });
  } finally {
    db.close();
  }
}

const base64url = bytes => {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};

function canonicalPayload(action, deviceId, issuedAt, values = {}) {
  if (action === "submit") return `submit\n${deviceId}\n${values.request_id}\n${issuedAt}\n${values.command_text}`;
  if (action === "approve") return `approve\n${deviceId}\n${values.command_id}\n${values.decision}\n${issuedAt}`;
  if (action === "list") return `list\n${deviceId}\n${issuedAt}`;
  if (action === "revoke") return `revoke\n${deviceId}\n${values.target_device_id}\n${issuedAt}`;
  throw new Error("UNSUPPORTED_OWNER_DEVICE_ACTION");
}

/**
 * Generate an ECDSA P-256 device key. The private key is re-imported as
 * non-extractable and persisted as a CryptoKey in IndexedDB (not localStorage).
 * The returned JWK is public and is sent to the authenticated OWNER enrolment endpoint.
 */
export async function prepareOwnerDeviceEnrollment(canonicalLabel) {
  if (!["iphone-se", "iphone-13"].includes(canonicalLabel)) throw new Error("INVALID_DEVICE_LABEL");
  if (!globalThis.crypto?.subtle || !globalThis.indexedDB) throw new Error("SECURE_DEVICE_STORAGE_UNAVAILABLE");
  const pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]
  );
  const publicKeyJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const privateKey = await crypto.subtle.importKey(
    "jwk", privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]
  );
  delete privateJwk.d;
  await withStore("readwrite", store => store.put({
    label: canonicalLabel, privateKey, deviceId: null, createdAt: new Date().toISOString()
  }));
  return { canonical_label: canonicalLabel, public_key_jwk: publicKeyJwk };
}

/** Complete local pairing after the server returns its device_id. */
export async function completeOwnerDeviceEnrollment(canonicalLabel, deviceId) {
  if (!["iphone-se", "iphone-13"].includes(canonicalLabel) || typeof deviceId !== "string" || !deviceId) {
    throw new Error("INVALID_DEVICE_ENROLLMENT_RESULT");
  }
  const record = await withStore("readonly", store => new Promise((resolve, reject) => {
    const request = store.get(canonicalLabel);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));
  if (!record?.privateKey) throw new Error("PENDING_DEVICE_KEY_NOT_FOUND");
  record.deviceId = deviceId;
  await withStore("readwrite", store => store.put(record));
  return true;
}

export async function signOwnerDeviceRequest(canonicalLabel, action, values = {}) {
  const record = await withStore("readonly", store => new Promise((resolve, reject) => {
    const request = store.get(canonicalLabel);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));
  if (!record?.privateKey || !record.deviceId) throw new Error("DEVICE_NOT_ENROLLED_ON_THIS_BROWSER");
  const issuedAt = new Date().toISOString();
  const message = canonicalPayload(action, record.deviceId, issuedAt, values);
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" }, record.privateKey, new TextEncoder().encode(message)
  );
  return {
    action, device_id: record.deviceId, issued_at: issuedAt,
    signature: base64url(signature), ...values
  };
}

export async function forgetOwnerDeviceKey(canonicalLabel) {
  if (!["iphone-se", "iphone-13"].includes(canonicalLabel)) throw new Error("INVALID_DEVICE_LABEL");
  await withStore("readwrite", store => store.delete(canonicalLabel));
}

export async function getOwnerDeviceEnrollment(canonicalLabel) {
  if (!["iphone-se", "iphone-13"].includes(canonicalLabel)) throw new Error("INVALID_DEVICE_LABEL");
  const record = await withStore("readonly", store => new Promise((resolve, reject) => {
    const request = store.get(canonicalLabel);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));
  return record?.privateKey && record?.deviceId
    ? { canonical_label: canonicalLabel, device_id: record.deviceId }
    : null;
}
