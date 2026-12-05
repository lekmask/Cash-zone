import { createClient } from "npm:@supabase/supabase-js@2";
import { PutObjectCommand, DeleteObjectCommand } from "npm:@aws-sdk/client-s3";
import { hasAal2 } from "../_shared/owner-mfa.ts";
import { encryptBlompPayload, resolveBlompStorageAccount } from "../_shared/blomp-storage-runtime.ts";

const env = (name: string) => Deno.env.get(name) || "";
const MAX_ARCHIVE_BYTES = 3_500_000;
const ALLOWED_ORIGINS = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  "https://cash-zone-taupe.vercel.app",
  "https://cash-zone-krs93bangbang-8237.vercel.app",
  "https://web.telegram.org",
  "https://telegram.org"
]);
const cors = (origin: string | null) => ({
  ...(origin && ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});
const respond = (body: unknown, status: number, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
const sha256 = async (bytes: Uint8Array) => {
  const digestInput = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(digestInput).set(bytes);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", digestInput));
  return [...digest].map(value => value.toString(16).padStart(2, "0")).join("");
};

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  if (origin && !ALLOWED_ORIGINS.has(origin)) return respond({ error: "Origine non autorisée." }, 403, headers);
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return respond({ error: "Méthode non autorisée." }, 405, headers);

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return respond({ error: "Session OWNER requise." }, 401, headers);

  const url = env("SUPABASE_URL");
  const publishableKey = env("SUPABASE_ANON_KEY") || env("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !publishableKey || !serviceKey) return respond({ error: "Configuration serveur incomplète." }, 503, headers);

  const auth = createClient(url, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { data: authData, error: authError } = await auth.auth.getUser(token);
  if (authError || !authData.user) return respond({ error: "Session invalide." }, 401, headers);
  if (!hasAal2(token)) return respond({ code: "OWNER_MFA_REQUIRED", error: "Authentification OWNER AAL2 requise." }, 403, headers);

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const ownerId = authData.user.id;
  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("role").eq("id", ownerId).maybeSingle();
  if (profileError || profile?.role !== "OWNER") return respond({ error: "Accès réservé au compte OWNER." }, 403, headers);

  let storage: Awaited<ReturnType<typeof resolveBlompStorageAccount>> | null = null;
  let objectKey = "";
  let objectUploaded = false;
  let metadataCreated = false;
  try {
    const body = await request.json();
    const conversationId = typeof body?.conversation_id === "string" ? body.conversation_id : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(conversationId)) {
      return respond({ error: "Identifiant de conversation invalide." }, 400, headers);
    }

    const { data: storageSettings, error: storageSettingsError } = await admin.from("memory_storage_settings")
      .select("writes_enabled").eq("owner_id", ownerId).maybeSingle();
    if (storageSettingsError) throw new Error("BLOMP_WRITE_POLICY_LOOKUP_FAILED");
    if (storageSettings?.writes_enabled !== true) {
      return respond({ error: "Les écritures Blomp sont désactivées. Active-les dans Memory Cloud après avoir configuré et testé tous les espaces requis." }, 409, headers);
    }
    const { data: conversation, error: conversationError } = await admin.from("assistant_conversations")
      .select("id,user_id,assistant_scope,created_at,updated_at")
      .eq("id", conversationId).eq("user_id", ownerId).maybeSingle();
    if (conversationError || !conversation || !["owner", "foreman"].includes(conversation.assistant_scope)) {
      return respond({ error: "Conversation OWNER introuvable ou inaccessible." }, 404, headers);
    }

    const { data: messages, error: messagesError } = await admin.from("assistant_messages")
      .select("id,request_id,role,content,created_at")
      .eq("conversation_id", conversationId).eq("user_id", ownerId)
      .order("created_at", { ascending: true }).limit(2000);
    if (messagesError) throw new Error("CONVERSATION_HISTORY_READ_FAILED");
    if (!messages?.length) return respond({ error: "La conversation ne contient encore aucun message à archiver." }, 409, headers);

    const archive = {
      format: "cash-zone-owner-conversation-v1",
      exported_at: new Date().toISOString(),
      conversation: {
        id: conversation.id,
        scope: conversation.assistant_scope,
        created_at: conversation.created_at,
        updated_at: conversation.updated_at
      },
      messages: messages.map(message => ({
        id: message.id,
        request_id: message.request_id,
        role: message.role,
        content: message.content,
        created_at: message.created_at
      }))
    };
    const plaintext = new TextEncoder().encode(JSON.stringify(archive));
    if (plaintext.byteLength > MAX_ARCHIVE_BYTES) {
      return respond({ error: "Archive trop volumineuse. Réduis l’historique avant de réessayer." }, 413, headers);
    }

    storage = await resolveBlompStorageAccount(admin, ownerId, "DATA_ARCHIVES");
    objectKey = `owner/${ownerId}/conversations/${conversationId}/${Date.now()}-${crypto.randomUUID()}.json.enc`;
    const encrypted = await encryptBlompPayload(storage, plaintext, objectKey);
    await storage.client.send(new PutObjectCommand({
      Bucket: storage.bucket,
      Key: objectKey,
      Body: encrypted,
      ContentType: "application/octet-stream",
      ContentLength: encrypted.byteLength
    }));
    objectUploaded = true;

    const checksum = await sha256(plaintext);
    const { error: metadataError } = await admin.from("memory_storage_objects").insert({
      owner_id: ownerId,
      space: "OWNER",
      provider: "blomp_s3",
      object_key: objectKey,
      label: `Conversation OWNER ${conversationId}`,
      content_type: "application/vnd.cashzone.conversation+json",
      size_bytes: encrypted.byteLength,
      checksum_sha256: checksum,
      version_number: 1,
      namespace: "DATA_ARCHIVES",
      storage_account_id: storage.id
    });
    if (metadataError) throw new Error("CONVERSATION_ARCHIVE_METADATA_FAILED");
    metadataCreated = true;

    const { error: auditError } = await admin.from("memory_storage_audit").insert({
      owner_id: ownerId,
      action: "UPLOAD",
      provider: "blomp_s3",
      object_key: objectKey,
      outcome: "SUCCESS",
      storage_account_id: storage.id,
      details: { namespace: "DATA_ARCHIVES", conversation_id: conversationId, message_count: messages.length, checksum_sha256: checksum }
    });
    if (auditError) throw new Error("CONVERSATION_ARCHIVE_AUDIT_FAILED");
    return respond({
      ok: true,
      object_key: objectKey,
      message_count: messages.length,
      size_bytes: encrypted.byteLength,
      checksum_sha256: checksum,
      message: "Historique OWNER archivé et chiffré sur Blomp. L’historique actif reste dans Supabase pour la synchronisation temps réel."
    }, 200, headers);
  } catch (error) {
    if (metadataCreated && objectKey) {
      const { error: cleanupMetadataError } = await admin.from("memory_storage_objects")
        .delete().eq("owner_id", ownerId).eq("object_key", objectKey);
      if (cleanupMetadataError) console.error("Conversation archive metadata cleanup failed.");
    }
    if (objectUploaded && storage && objectKey) {
      try { await storage.client.send(new DeleteObjectCommand({ Bucket: storage.bucket, Key: objectKey })); }
      catch { console.error("Conversation archive cleanup failed."); }
    }
    console.error("conversation-archive failed", error instanceof Error ? error.message : "unknown");
    return respond({ error: "Archivage impossible. Vérifie le routage DATA_ARCHIVES et le test Blomp." }, 503, headers);
  } finally {
    storage?.client.destroy();
  }
});
