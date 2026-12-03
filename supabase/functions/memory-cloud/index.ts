import { createClient } from "npm:@supabase/supabase-js@2";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "npm:@aws-sdk/client-s3";
import { getSignedUrl } from "npm:@aws-sdk/s3-request-presigner";

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const env = (name: string) => Deno.env.get(name) || "";
const bucket = env("BLOMP_BUCKET") || "krs93bangbang-at-gmail.com";
const s3Ready = Boolean(env("BLOMP_ACCESS_KEY_ID") && env("BLOMP_SECRET_ACCESS_KEY"));
const s3 = s3Ready ? new S3Client({ region: "us-east-1", endpoint: "https://storage.blomp.com", forcePathStyle: true, credentials: { accessKeyId: env("BLOMP_ACCESS_KEY_ID"), secretAccessKey: env("BLOMP_SECRET_ACCESS_KEY") } }) : null;

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Session requise." }, 401);

  const supabaseUrl = env("SUPABASE_URL");
  const anonKey = env("SUPABASE_ANON_KEY") || env("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "Configuration serveur Supabase incomplète." }, 503);
  const authClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: userData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !userData.user) return json({ error: "Session invalide." }, 401);
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data: profile, error: profileError } = await admin.from("profiles").select("role").eq("id", userData.user.id).maybeSingle();
  if (profileError || profile?.role !== "OWNER") return json({ error: "Accès réservé au compte OWNER." }, 403);

  try {
    const body = await request.json();
    const action = String(body.action || "");
    if (action === "status") return json({
      blomp: { configured: s3Ready, bucket, endpoint: "https://storage.blomp.com", region: "us-east-1", addressing: "path-style" },
      ftp: { configured: Boolean(env("MEMORY_FTP_GATEWAY_URL") && env("MEMORY_FTP_GATEWAY_TOKEN")) },
      supabase: { configured: true }
    });
    if (action === "list") {
      const { data, error } = await admin.from("memory_storage_objects").select("id,space,provider,object_key,label,content_type,size_bytes,version_number,created_at").eq("owner_id", userData.user.id).order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return json({ objects: data || [] });
    }
    if (!s3 || !s3Ready) return json({ error: "Blomp n'est pas configuré côté serveur. Ajoute les clés d'accès S3 dans Supabase Edge Function Secrets." }, 503);
    if (action === "create-upload") {
      const key = String(body.key || "");
      const size = Number(body.size || 0);
      if (!key || key.length > 900 || !/^(owner|ia_assistant|ia_agent|shared)\//.test(key) || !Number.isSafeInteger(size) || size <= 0 || size > 100 * 1024 * 1024) return json({ error: "Fichier ou chemin invalide (maximum 100 Mo)." }, 400);
      const command = new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: String(body.contentType || "application/octet-stream"), ServerSideEncryption: "AES256" });
      return json({ uploadUrl: await getSignedUrl(s3, command, { expiresIn: 600 }) });
    }
    if (action === "complete-upload") {
      const key = String(body.key || "");
      if (!key || !/^(owner|ia_assistant|ia_agent|shared)\//.test(key)) return json({ error: "Chemin invalide." }, 400);
      const { error } = await admin.from("memory_storage_objects").upsert({
        owner_id: userData.user.id, space: String(body.space || "OWNER"), provider: "blomp_s3",
        object_key: key, label: String(body.label || key.split("/").pop()).slice(0, 255),
        content_type: String(body.contentType || "application/octet-stream"), size_bytes: Number(body.size || 0)
      }, { onConflict: "owner_id,provider,object_key" });
      if (error) throw error;
      await admin.from("memory_storage_audit").insert({ owner_id: userData.user.id, action: "UPLOAD", provider: "blomp_s3", object_key: key, outcome: "SUCCESS" });
      return json({ ok: true });
    }
    if (action === "download") {
      const key = String(body.key || "");
      const { data: record, error } = await admin.from("memory_storage_objects").select("id").eq("owner_id", userData.user.id).eq("object_key", key).maybeSingle();
      if (error || !record) return json({ error: "Fichier introuvable." }, 404);
      const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 300 });
      await admin.from("memory_storage_audit").insert({ owner_id: userData.user.id, action: "DOWNLOAD", provider: "blomp_s3", object_key: key, outcome: "SUCCESS" });
      return json({ downloadUrl: url });
    }
    if (action === "delete") {
      const key = String(body.key || "");
      const { data: record, error: lookupError } = await admin.from("memory_storage_objects").select("id").eq("owner_id", userData.user.id).eq("object_key", key).maybeSingle();
      if (lookupError || !record) return json({ error: "Fichier introuvable." }, 404);
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      const { error } = await admin.from("memory_storage_objects").delete().eq("id", record.id).eq("owner_id", userData.user.id);
      if (error) throw error;
      await admin.from("memory_storage_audit").insert({ owner_id: userData.user.id, action: "DELETE", provider: "blomp_s3", object_key: key, outcome: "SUCCESS" });
      return json({ ok: true });
    }
    return json({ error: "Action inconnue." }, 400);
  } catch (error) {
    console.error("memory-cloud error", error instanceof Error ? error.message : "unknown");
    return json({ error: "Une opération Memory Cloud a échoué. Vérifie la configuration et les journaux serveur." }, 500);
  }
});
