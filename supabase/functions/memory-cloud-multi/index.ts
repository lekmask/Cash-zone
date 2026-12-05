import { createClient } from "npm:@supabase/supabase-js@2";
import { PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "npm:@aws-sdk/client-s3";
import { hasAal2 } from "../_shared/owner-mfa.ts";
import { decryptBlompPayload, encryptBlompPayload, resolveBlompStorageAccount } from "../_shared/blomp-storage-runtime.ts";
import { isBlompNamespace, type BlompNamespace } from "../_shared/blomp-account-security.ts";
import { isAllowedMemoryCloudOrigin, isValidMemoryObjectKey, MEMORY_CLOUD_MAX_UPLOAD_BYTES } from "../_shared/memory-cloud-security.ts";

const env = (name: string) => Deno.env.get(name) || "";
const MAX_PLAINTEXT_BYTES = MEMORY_CLOUD_MAX_UPLOAD_BYTES - 34;
const SPACE_NAMESPACE: Record<string, BlompNamespace> = {
  OWNER: "OWNER", IA_ASSISTANT: "IA_MEMORY", IA_AGENT: "AGENTS_IA", SHARED: "DATA_ARCHIVES"
};
const allowedExtraOrigins = env("MEMORY_CLOUD_ALLOWED_ORIGINS").split(",").map(value => value.trim()).filter(Boolean);
const cors = (origin: string | null) => ({
  ...(origin && isAllowedMemoryCloudOrigin(origin, allowedExtraOrigins) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});
const json = (body: unknown, status: number, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
const sha256 = async (bytes: Uint8Array) => {
  const input = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(input).set(bytes);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
  return [...digest].map(value => value.toString(16).padStart(2, "0")).join("");
};

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  if (origin && !isAllowedMemoryCloudOrigin(origin, allowedExtraOrigins)) return json({ error: "Origine non autorisée." }, 403, headers);
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, headers);

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json({ error: "Session OWNER requise." }, 401, headers);
  const url = env("SUPABASE_URL");
  const publishableKey = env("SUPABASE_ANON_KEY") || env("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !publishableKey || !serviceKey) return json({ error: "Configuration serveur incomplète." }, 503, headers);

  const auth = createClient(url, publishableKey, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { data: authData, error: authError } = await auth.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Session invalide." }, 401, headers);
  if (!hasAal2(token)) return json({ code: "OWNER_MFA_REQUIRED", error: "Authentification OWNER AAL2 requise." }, 403, headers);

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const ownerId = authData.user.id;
  const { data: profile, error: profileError } = await admin.from("profiles").select("role").eq("id", ownerId).maybeSingle();
  if (profileError || profile?.role !== "OWNER") return json({ error: "Accès réservé au compte OWNER." }, 403, headers);

  try {
    const isMultipart = request.headers.get("content-type")?.toLowerCase().includes("multipart/form-data") === true;
    const form = isMultipart ? await request.formData() : null;
    const body = form ? { action: String(form.get("action") || "") } : await request.json();
    const action = String(body?.action || "");

    if (action === "status") {
      const [{ data: accounts, error: accountError }, { data: settings, error: settingsError }] = await Promise.all([
        admin.from("memory_storage_accounts").select("id,status,roundtrip_verified_at").eq("owner_id", ownerId),
        admin.from("memory_storage_settings").select("writes_enabled,ai_memory_writes_enabled").eq("owner_id", ownerId).maybeSingle()
      ]);
      if (accountError || settingsError) throw new Error("MEMORY_CLOUD_STATUS_FAILED");
      const verified = (accounts || []).filter(account => account.status === "ACTIVE" && Boolean(account.roundtrip_verified_at));
      return json({
        blomp: { configured: verified.length > 0, accounts_count: (accounts || []).length, verified_accounts_count: verified.length, endpoint: "https://storage.blomp.com", region: "us-east-1" },
        uploads_enabled: settings?.writes_enabled === true,
        ai_memory_writes_enabled: settings?.ai_memory_writes_enabled === true,
        upload_limit_bytes: MAX_PLAINTEXT_BYTES
      }, 200, headers);
    }

    if (action === "list") {
      const { data, error } = await admin.from("memory_storage_objects")
        .select("id,space,provider,object_key,label,content_type,size_bytes,version_number,created_at,namespace,storage_account_id")
        .eq("owner_id", ownerId).order("created_at", { ascending: false }).limit(500);
      if (error) throw new Error("MEMORY_CLOUD_LIST_FAILED");
      return json({ objects: data || [] }, 200, headers);
    }

    if (action === "upload") {
      if (!form) return json({ error: "Envoi multipart requis." }, 400, headers);
      const file = form.get("file");
      const key = String(form.get("key") || "");
      const space = String(form.get("space") || "");
      const namespace = String(form.get("namespace") || "");
      if (!(file instanceof File) || SPACE_NAMESPACE[space] !== namespace || !isBlompNamespace(namespace)) {
        return json({ error: "Fichier ou espace mémoire invalide." }, 400, headers);
      }
      if (!isValidMemoryObjectKey(key, space, ownerId) || file.size <= 0 || file.size > MAX_PLAINTEXT_BYTES) {
        return json({ error: "Fichier trop volumineux ou chemin invalide." }, 400, headers);
      }
      const { data: settings, error: settingsError } = await admin.from("memory_storage_settings")
        .select("writes_enabled,ai_memory_writes_enabled").eq("owner_id", ownerId).maybeSingle();
      if (settingsError) throw new Error("MEMORY_STORAGE_SETTINGS_LOOKUP_FAILED");
      if (settings?.writes_enabled !== true || ((space === "IA_ASSISTANT" || space === "IA_AGENT") && settings?.ai_memory_writes_enabled !== true)) {
        return json({ error: "Les écritures de cet espace sont désactivées par la politique OWNER." }, 409, headers);
      }

      let storage: Awaited<ReturnType<typeof resolveBlompStorageAccount>> | null = null;
      let uploaded = false;
      try {
        storage = await resolveBlompStorageAccount(admin, ownerId, namespace as BlompNamespace);
        const plaintext = new Uint8Array(await file.arrayBuffer());
        const encrypted = await encryptBlompPayload(storage, plaintext, key);
        if (encrypted.byteLength > MEMORY_CLOUD_MAX_UPLOAD_BYTES) return json({ error: "Le fichier chiffré dépasse la limite de 4 Mio." }, 413, headers);
        await storage.client.send(new PutObjectCommand({
          Bucket: storage.bucket, Key: key, Body: encrypted,
          ContentType: "application/octet-stream", ContentLength: encrypted.byteLength
        }));
        uploaded = true;
        const checksum = await sha256(plaintext);
        const { error: metadataError } = await admin.from("memory_storage_objects").insert({
          owner_id: ownerId, space, provider: "blomp_s3", object_key: key,
          label: String(form.get("label") || file.name || key.split("/").pop()).slice(0, 255),
          content_type: String(file.type || "application/octet-stream").slice(0, 255),
          size_bytes: encrypted.byteLength, checksum_sha256: checksum,
          version_number: 1, namespace, storage_account_id: storage.id
        });
        if (metadataError) throw new Error("MEMORY_STORAGE_METADATA_INSERT_FAILED");
        const { error: auditError } = await admin.from("memory_storage_audit").insert({
          owner_id: ownerId, action: "UPLOAD", provider: "blomp_s3", object_key: key, outcome: "SUCCESS"
        });
        if (auditError) throw new Error("MEMORY_STORAGE_AUDIT_FAILED");
        return json({ ok: true, size_bytes: encrypted.byteLength, checksum_sha256: checksum }, 200, headers);
      } catch (error) {
        if (uploaded && storage) {
          try { await storage.client.send(new DeleteObjectCommand({ Bucket: storage.bucket, Key: key })); }
          catch { console.error("Blomp upload cleanup failed."); }
        }
        throw error;
      } finally { storage?.client.destroy(); }
    }

    if (action === "download" || action === "delete") {
      const key = String(body?.key || "");
      if (!isValidMemoryObjectKey(key, undefined, ownerId)) return json({ error: "Chemin de fichier invalide." }, 400, headers);
      const { data: record, error: recordError } = await admin.from("memory_storage_objects")
        .select("id,space,object_key,label,content_type,checksum_sha256,namespace,storage_account_id")
        .eq("owner_id", ownerId).eq("object_key", key).maybeSingle();
      if (recordError || !record) return json({ error: "Fichier introuvable." }, 404, headers);
      if (action === "delete") {
        const { data: settings, error: settingsError } = await admin.from("memory_storage_settings").select("writes_enabled").eq("owner_id", ownerId).maybeSingle();
        if (settingsError) throw new Error("MEMORY_STORAGE_SETTINGS_LOOKUP_FAILED");
        if (settings?.writes_enabled !== true) return json({ error: "La suppression est bloquée tant que la politique d’écriture Blomp est désactivée." }, 409, headers);
      }
      if (!record.storage_account_id || !record.namespace || !isBlompNamespace(record.namespace)) {
        return json({ error: "Ce fichier utilise encore l'ancien stockage simple. Il faut le migrer explicitement avant cette opération." }, 409, headers);
      }
      const storage = await resolveBlompStorageAccount(admin, ownerId, record.namespace, record.storage_account_id);
      try {
        if (action === "delete") {
          await storage.client.send(new DeleteObjectCommand({ Bucket: storage.bucket, Key: key }));
          const { error: deleteError } = await admin.from("memory_storage_objects").delete().eq("id", record.id).eq("owner_id", ownerId);
          if (deleteError) throw new Error("MEMORY_STORAGE_METADATA_DELETE_FAILED");
          await admin.from("memory_storage_audit").insert({ owner_id: ownerId, action: "DELETE", provider: "blomp_s3", object_key: key, outcome: "SUCCESS" });
          return json({ ok: true }, 200, headers);
        }
        const result = await storage.client.send(new GetObjectCommand({ Bucket: storage.bucket, Key: key }));
        const encrypted = await result.Body?.transformToByteArray();
        if (!encrypted) throw new Error("BLOMP_OBJECT_READ_FAILED");
        const plaintext = await decryptBlompPayload(storage, new Uint8Array(encrypted), key);
        if (record.checksum_sha256 && await sha256(plaintext) !== record.checksum_sha256) throw new Error("BLOMP_OBJECT_CHECKSUM_MISMATCH");
        await admin.from("memory_storage_audit").insert({ owner_id: ownerId, action: "DOWNLOAD", provider: "blomp_s3", object_key: key, outcome: "SUCCESS" });
        const output = new ArrayBuffer(plaintext.byteLength);
        new Uint8Array(output).set(plaintext);
        const safeLabel = String(record.label || "archive").replace(/[\r\n"]/g, "_");
        return new Response(output, {
          headers: {
            ...headers,
            "Content-Type": record.content_type || "application/octet-stream",
            "Content-Length": String(plaintext.byteLength),
            "Content-Disposition": "attachment; filename=\"" + safeLabel + "\"",
            "Cache-Control": "no-store"
          }
        });
      } finally { storage.client.destroy(); }
    }

    return json({ error: "Action inconnue." }, 400, headers);
  } catch (error) {
    console.error("memory-cloud-multi error", error instanceof Error ? error.message : "unknown");
    return json({ error: "Une opération Memory Cloud a échoué. Vérifie la configuration, les routages et les journaux serveur." }, 500, headers);
  }
});
