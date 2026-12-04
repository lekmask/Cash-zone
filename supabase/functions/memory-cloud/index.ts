import { createClient } from "npm:@supabase/supabase-js@2";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand
} from "npm:@aws-sdk/client-s3";
import { getSignedUrl } from "npm:@aws-sdk/s3-request-presigner";
import { hasAal2 } from "../_shared/owner-mfa.ts";
import {
  getMemoryCloudSpacePrefix,
  isAllowedMemoryCloudOrigin,
  isValidMemoryObjectKey,
  MEMORY_CLOUD_MAX_UPLOAD_BYTES
} from "../_shared/memory-cloud-security.ts";

const env = (name: string) => Deno.env.get(name) || "";
const additionalOrigins = env("MEMORY_CLOUD_ALLOWED_ORIGINS")
  .split(",").map(value => value.trim()).filter(Boolean);
const bucket = env("AI_BLOMP_BUCKET");
const s3Ready = Boolean(env("AI_BLOMP_ACCESS_KEY_ID") && env("AI_BLOMP_SECRET_ACCESS_KEY") && bucket);
const uploadsEnabled = env("MEMORY_CLOUD_UPLOADS_ENABLED") === "true";
const s3 = s3Ready ? new S3Client({
  region: "us-east-1",
  endpoint: "https://storage.blomp.com",
  forcePathStyle: true,
  credentials: {
    accessKeyId: env("AI_BLOMP_ACCESS_KEY_ID"),
    secretAccessKey: env("AI_BLOMP_SECRET_ACCESS_KEY")
  }
}) : null;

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
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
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
  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("role").eq("id", userData.user.id).maybeSingle();
  if (profileError) return json({ error: "Impossible de vérifier les droits OWNER." }, 503);
  if (profile?.role !== "OWNER") return json({ error: "Accès réservé au compte OWNER." }, 403);
  if (!hasAal2(token)) return json({
    code: "OWNER_MFA_REQUIRED",
    error: "Authentification multifacteur AAL2 requise pour Memory Cloud."
  }, 403);

  try {
    const body = await request.json();
    const action = String(body?.action || "");

    if (action === "status") return json({
      blomp: {
        configured: s3Ready,
        bucket: bucket || null,
        endpoint: "https://storage.blomp.com",
        region: "us-east-1",
        addressing: "path-style"
      },
      supabase: { configured: true },
      upload_limit_bytes: MEMORY_CLOUD_MAX_UPLOAD_BYTES,
      uploads_enabled: uploadsEnabled
    });

    if (action === "list") {
      const { data, error } = await admin.from("memory_storage_objects")
        .select("id,space,provider,object_key,label,content_type,size_bytes,version_number,created_at")
        .eq("owner_id", userData.user.id)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return json({ objects: data || [] });
    }

    if (!uploadsEnabled) {
      return json({ error: "Les opérations de stockage sont désactivées tant que les limites fournisseur, le coût nul et la restauration ne sont pas validés." }, 503);
    }
    if (!s3 || !s3Ready) {
      return json({ error: "Le stockage Blomp n'est pas configuré côté serveur." }, 503);
    }

    if (action === "create-upload") {
      const key = String(body.key || "");
      const space = String(body.space || "");
      const size = Number(body.size);
      if (
        !isValidMemoryObjectKey(key, space)
        || !Number.isSafeInteger(size)
        || size <= 0
        || size > MEMORY_CLOUD_MAX_UPLOAD_BYTES
      ) {
        return json({ error: "Fichier, espace ou chemin invalide (maximum 4 Mio)." }, 400);
      }
      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: String(body.contentType || "application/octet-stream").slice(0, 255),
        ServerSideEncryption: "AES256"
      });
      return json({ uploadUrl: await getSignedUrl(s3, command, { expiresIn: 600 }) });
    }

    if (action === "complete-upload") {
      const key = String(body.key || "");
      const space = String(body.space || "");
      const size = Number(body.size);
      if (
        !isValidMemoryObjectKey(key, space)
        || !Number.isSafeInteger(size)
        || size <= 0
        || size > MEMORY_CLOUD_MAX_UPLOAD_BYTES
      ) {
        return json({ error: "Métadonnées de fichier invalides." }, 400);
      }

      const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      const actualSize = Number(head.ContentLength ?? -1);
      if (!Number.isSafeInteger(actualSize) || actualSize !== size) {
        return json({ error: "La taille du fichier transféré ne correspond pas à la demande." }, 409);
      }

      const prefix = getMemoryCloudSpacePrefix(space);
      if (!prefix) return json({ error: "Espace mémoire invalide." }, 400);
      const { error } = await admin.from("memory_storage_objects").upsert({
        owner_id: userData.user.id,
        space,
        provider: "blomp_s3",
        object_key: key,
        label: String(body.label || key.split("/").pop()).slice(0, 255),
        content_type: String(head.ContentType || body.contentType || "application/octet-stream").slice(0, 255),
        size_bytes: actualSize
      }, { onConflict: "owner_id,provider,object_key" });
      if (error) throw error;

      const { error: auditError } = await admin.from("memory_storage_audit").insert({
        owner_id: userData.user.id,
        action: "UPLOAD",
        provider: "blomp_s3",
        object_key: key,
        outcome: "SUCCESS"
      });
      if (auditError) throw auditError;
      return json({ ok: true, size_bytes: actualSize });
    }

    if (action === "download") {
      const key = String(body.key || "");
      if (!isValidMemoryObjectKey(key)) return json({ error: "Chemin de fichier invalide." }, 400);
      const { data: record, error } = await admin.from("memory_storage_objects")
        .select("id").eq("owner_id", userData.user.id).eq("object_key", key).maybeSingle();
      if (error || !record) return json({ error: "Fichier introuvable." }, 404);

      const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 300 });
      const { error: auditError } = await admin.from("memory_storage_audit").insert({
        owner_id: userData.user.id,
        action: "DOWNLOAD",
        provider: "blomp_s3",
        object_key: key,
        outcome: "SUCCESS"
      });
      if (auditError) throw auditError;
      return json({ downloadUrl: url });
    }

    if (action === "delete") {
      const key = String(body.key || "");
      if (!isValidMemoryObjectKey(key)) return json({ error: "Chemin de fichier invalide." }, 400);
      const { data: record, error: lookupError } = await admin.from("memory_storage_objects")
        .select("id").eq("owner_id", userData.user.id).eq("object_key", key).maybeSingle();
      if (lookupError || !record) return json({ error: "Fichier introuvable." }, 404);

      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      const { error } = await admin.from("memory_storage_objects")
        .delete().eq("id", record.id).eq("owner_id", userData.user.id);
      if (error) throw error;

      const { error: auditError } = await admin.from("memory_storage_audit").insert({
        owner_id: userData.user.id,
        action: "DELETE",
        provider: "blomp_s3",
        object_key: key,
        outcome: "SUCCESS"
      });
      if (auditError) throw auditError;
      return json({ ok: true });
    }

    return json({ error: "Action inconnue." }, 400);
  } catch (error) {
    console.error("memory-cloud error", error instanceof Error ? error.message : "unknown");
    return json({ error: "Une opération Memory Cloud a échoué. Vérifie la configuration et les journaux serveur." }, 500);
  }
});
