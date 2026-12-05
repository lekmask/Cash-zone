import { createClient } from "npm:@supabase/supabase-js@2";
import {
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand
} from "npm:@aws-sdk/client-s3";
import { getSignedUrl } from "npm:@aws-sdk/s3-request-presigner";
import { hasAal2 } from "../_shared/owner-mfa.ts";
import { resolveBlompStorageAccount } from "../_shared/blomp-storage-runtime.ts";
import {
  isAllowedMemoryCloudOrigin,
  isValidMemoryObjectKey,
  MEMORY_CLOUD_MAX_UPLOAD_BYTES
} from "../_shared/memory-cloud-security.ts";
import { isBlompNamespace } from "../_shared/blomp-account-security.ts";

const env = (name: string) => Deno.env.get(name) || "";
const additionalOrigins = env("MEMORY_CLOUD_ALLOWED_ORIGINS")
  .split(",").map(value => value.trim()).filter(Boolean);

const corsHeaders = (origin: string | null) => ({
  ...(origin && isAllowedMemoryCloudOrigin(origin, additionalOrigins)
    ? { "Access-Control-Allow-Origin": origin }
    : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = corsHeaders(origin);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json" }
  });

  if (origin && !isAllowedMemoryCloudOrigin(origin, additionalOrigins)) {
    return json({ error: "Origine non autorisée." }, 403);
  }
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);

  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!token) return json({ error: "Session requise." }, 401);

  const supabaseUrl = env("SUPABASE_URL");
  const publishableKey = env("SUPABASE_ANON_KEY") || env("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !publishableKey || !serviceKey) {
    return json({ error: "Configuration serveur Supabase incomplète." }, 503);
  }

  const authClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { data: userData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !userData.user) return json({ error: "Session invalide." }, 401);

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const ownerId = userData.user.id;
  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("role").eq("id", ownerId).maybeSingle();
  if (profileError) return json({ error: "Impossible de vérifier les droits OWNER." }, 503);
  if (profile?.role !== "OWNER") return json({ error: "Accès réservé au compte OWNER." }, 403);
  if (!hasAal2(token)) return json({
    code: "OWNER_MFA_REQUIRED",
    error: "Authentification multifacteur AAL2 requise pour Memory Cloud."
  }, 403);

  try {
    let body: Record<string, unknown>;
    let uploadedFile: File | null = null;
    if ((request.headers.get("Content-Type") || "").toLowerCase().includes("multipart/form-data")) {
      const form = await request.formData();
      const rawFile = form.get("file");
      uploadedFile = rawFile instanceof File ? rawFile : null;
      body = {
        action: form.get("action"),
        key: form.get("key"),
        space: form.get("space"),
        namespace: form.get("namespace"),
        label: form.get("label")
      };
    } else {
      body = await request.json();
    }
    const action = String(body?.action || "");

    if (action === "status") {
      const [{ count: accountsCount, error: accountsError }, { count: routesCount, error: routesError }, { data: settings, error: settingsError }] = await Promise.all([
        admin.from("memory_storage_accounts").select("id", { count: "exact", head: true }).eq("owner_id", ownerId).eq("status", "ACTIVE"),
        admin.from("memory_storage_routes").select("storage_account_id", { count: "exact", head: true }).eq("owner_id", ownerId).eq("is_primary", true),
        admin.from("memory_storage_settings").select("writes_enabled,ai_memory_writes_enabled,roundtrip_verified_at").eq("owner_id", ownerId).maybeSingle()
      ]);
      if (accountsError || routesError || settingsError) return json({ error: "État du stockage indisponible." }, 503);
      return json({
        blomp: { configured: (accountsCount || 0) > 0, endpoint: "https://storage.blomp.com", region: "us-east-1" },
        supabase: { configured: true },
        accounts_count: accountsCount || 0,
        routes_count: routesCount || 0,
        upload_limit_bytes: MEMORY_CLOUD_MAX_UPLOAD_BYTES,
        uploads_enabled: settings?.writes_enabled === true,
        ai_memory_writes_enabled: settings?.ai_memory_writes_enabled === true,
        roundtrip_verified_at: settings?.roundtrip_verified_at || null
      });
    }

    if (action === "list") {
      const { data, error } = await admin.from("memory_storage_objects")
        .select("id,space,namespace,provider,object_key,label,content_type,size_bytes,version_number,storage_account_id,created_at")
        .eq("owner_id", ownerId)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return json({ objects: data || [] });
    }

    if (action === "upload" || action === "create-upload" || action === "complete-upload" || action === "delete") {
      const { data: settings, error: settingsError } = await admin.from("memory_storage_settings")
        .select("writes_enabled").eq("owner_id", ownerId).maybeSingle();
      if (settingsError) return json({ error: "État d'activation du stockage indisponible." }, 503);
      if (settings?.writes_enabled !== true) {
        return json({ error: "Les écritures et suppressions sont verrouillées. Termine les tests de restauration et active le stockage dans le gestionnaire OWNER." }, 503);
      }
    }

    if (action === "upload") {
      const key = String(body.key || "");
      const space = String(body.space || "");
      const namespace = body.namespace;
      if (
        !uploadedFile
        || !isValidMemoryObjectKey(key, space, ownerId)
        || !isBlompNamespace(namespace)
        || uploadedFile.size <= 0
        || uploadedFile.size > MEMORY_CLOUD_MAX_UPLOAD_BYTES
      ) {
        return json({ error: "Fichier, espace, namespace ou chemin invalide (maximum 4 Mio)." }, 400);
      }
      const account = await resolveBlompStorageAccount(admin, ownerId, namespace);
      try {
        const bytes = new Uint8Array(await uploadedFile.arrayBuffer());
        await account.client.send(new PutObjectCommand({
          Bucket: account.bucket,
          Key: key,
          Body: bytes,
          ContentType: String(uploadedFile.type || "application/octet-stream").slice(0, 255),
          ContentLength: bytes.byteLength,
          ServerSideEncryption: "AES256"
        }));
        const { error } = await admin.from("memory_storage_objects").upsert({
          owner_id: ownerId,
          space,
          namespace,
          provider: "blomp_s3",
          object_key: key,
          label: String(body.label || uploadedFile.name || key.split("/").pop()).slice(0, 255),
          content_type: String(uploadedFile.type || "application/octet-stream").slice(0, 255),
          size_bytes: bytes.byteLength,
          storage_account_id: account.id
        }, { onConflict: "owner_id,provider,object_key" });
        if (error) {
          await account.client.send(new DeleteObjectCommand({ Bucket: account.bucket, Key: key }));
          throw error;
        }
        const { error: auditError } = await admin.from("memory_storage_audit").insert({
          owner_id: ownerId, action: "UPLOAD", provider: "blomp_s3",
          object_key: key, outcome: "SUCCESS", storage_account_id: account.id
        });
        if (auditError) throw auditError;
        return json({ ok: true, size_bytes: bytes.byteLength, storage_account_id: account.id });
      } finally { account.client.destroy(); }
    }

    if (action === "create-upload") {
      const key = String(body.key || "");
      const space = String(body.space || "");
      const namespace = body.namespace;
      const size = Number(body.size);
      if (
        !isValidMemoryObjectKey(key, space, ownerId)
        || !isBlompNamespace(namespace)
        || !Number.isSafeInteger(size)
        || size <= 0
        || size > MEMORY_CLOUD_MAX_UPLOAD_BYTES
      ) {
        return json({ error: "Fichier, espace, namespace ou chemin invalide (maximum 4 Mio)." }, 400);
      }
      const account = await resolveBlompStorageAccount(admin, ownerId, namespace);
      try {
        const command = new PutObjectCommand({
          Bucket: account.bucket,
          Key: key,
          ContentType: String(body.contentType || "application/octet-stream").slice(0, 255),
          ContentLength: size,
          ServerSideEncryption: "AES256"
        });
        const uploadUrl = await getSignedUrl(account.client, command, { expiresIn: 600 });
        return json({ uploadUrl, accountId: account.id, bucket: account.bucket });
      } finally { account.client.destroy(); }
    }

    if (action === "complete-upload") {
      const key = String(body.key || "");
      const space = String(body.space || "");
      const namespace = body.namespace;
      const accountId = typeof body.accountId === "string" ? body.accountId : "";
      const size = Number(body.size);
      if (
        !isValidMemoryObjectKey(key, space, ownerId)
        || !isBlompNamespace(namespace)
        || !/^[0-9a-f-]{36}$/i.test(accountId)
        || !Number.isSafeInteger(size)
        || size <= 0
        || size > MEMORY_CLOUD_MAX_UPLOAD_BYTES
      ) {
        return json({ error: "Métadonnées de fichier invalides." }, 400);
      }
      const account = await resolveBlompStorageAccount(admin, ownerId, namespace, accountId);
      try {
        const head = await account.client.send(new HeadObjectCommand({ Bucket: account.bucket, Key: key }));
        const actualSize = Number(head.ContentLength ?? -1);
        if (!Number.isSafeInteger(actualSize) || actualSize !== size) {
          await account.client.send(new DeleteObjectCommand({ Bucket: account.bucket, Key: key }));
          return json({ error: "La taille du fichier transféré ne correspond pas à la demande. Le fichier non conforme a été supprimé." }, 409);
        }

        const { error } = await admin.from("memory_storage_objects").upsert({
          owner_id: ownerId,
          space,
          namespace,
          provider: "blomp_s3",
          object_key: key,
          label: String(body.label || key.split("/").pop()).slice(0, 255),
          content_type: String(head.ContentType || body.contentType || "application/octet-stream").slice(0, 255),
          size_bytes: actualSize,
          storage_account_id: account.id
        }, { onConflict: "owner_id,provider,object_key" });
        if (error) throw error;

        const { error: auditError } = await admin.from("memory_storage_audit").insert({
          owner_id: ownerId, action: "UPLOAD", provider: "blomp_s3",
          object_key: key, outcome: "SUCCESS", storage_account_id: account.id
        });
        if (auditError) throw auditError;
        return json({ ok: true, size_bytes: actualSize, storage_account_id: account.id });
      } finally { account.client.destroy(); }
    }

    if (action === "download") {
      const key = String(body.key || "");
      if (!isValidMemoryObjectKey(key, undefined, ownerId)) return json({ error: "Chemin de fichier invalide." }, 400);
      const { data: record, error } = await admin.from("memory_storage_objects")
        .select("id,storage_account_id,namespace").eq("owner_id", ownerId).eq("object_key", key).maybeSingle();
      if (error || !record) return json({ error: "Fichier introuvable." }, 404);
      if (!record.storage_account_id || !isBlompNamespace(record.namespace)) return json({ error: "Ce fichier n'est pas rattaché à un compte Blomp actif." }, 409);
      const account = await resolveBlompStorageAccount(admin, ownerId, record.namespace, record.storage_account_id);
      try {
        const downloadUrl = await getSignedUrl(account.client, new GetObjectCommand({ Bucket: account.bucket, Key: key }), { expiresIn: 300 });
        const { error: auditError } = await admin.from("memory_storage_audit").insert({
          owner_id: ownerId, action: "DOWNLOAD", provider: "blomp_s3",
          object_key: key, outcome: "SUCCESS", storage_account_id: account.id
        });
        if (auditError) throw auditError;
        return json({ downloadUrl });
      } finally { account.client.destroy(); }
    }

    if (action === "delete") {
      const key = String(body.key || "");
      if (!isValidMemoryObjectKey(key, undefined, ownerId)) return json({ error: "Chemin de fichier invalide." }, 400);
      const { data: record, error: lookupError } = await admin.from("memory_storage_objects")
        .select("id,storage_account_id,namespace").eq("owner_id", ownerId).eq("object_key", key).maybeSingle();
      if (lookupError || !record) return json({ error: "Fichier introuvable." }, 404);
      if (!record.storage_account_id || !isBlompNamespace(record.namespace)) return json({ error: "Ce fichier n'est pas rattaché à un compte Blomp actif." }, 409);
      const account = await resolveBlompStorageAccount(admin, ownerId, record.namespace, record.storage_account_id);
      try {
        await account.client.send(new DeleteObjectCommand({ Bucket: account.bucket, Key: key }));
        const { error } = await admin.from("memory_storage_objects")
          .delete().eq("id", record.id).eq("owner_id", ownerId);
        if (error) throw error;
        const { error: auditError } = await admin.from("memory_storage_audit").insert({
          owner_id: ownerId, action: "DELETE", provider: "blomp_s3",
          object_key: key, outcome: "SUCCESS", storage_account_id: account.id
        });
        if (auditError) throw auditError;
        return json({ ok: true });
      } finally { account.client.destroy(); }
    }

    return json({ error: "Action inconnue." }, 400);
  } catch (error) {
    console.error("memory-cloud error", error instanceof Error ? error.message : "unknown");
    return json({ error: "Une opération Memory Cloud a échoué. Vérifie la configuration et les journaux serveur." }, 500);
  }
});
