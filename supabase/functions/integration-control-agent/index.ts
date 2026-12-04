import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { S3Client, PutObjectCommand, HeadObjectCommand, GetObjectCommand, DeleteObjectCommand } from "npm:@aws-sdk/client-s3@3.850.0";

const PROJECT_REF = Deno.env.get("CASH_ZONE_PROJECT_REF") ?? "";
const MANAGEMENT_TOKEN = Deno.env.get("CASH_ZONE_SUPABASE_PAT") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const getPublishableKey = () => {
  const keysJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keysJson) {
    try {
      const keys = JSON.parse(keysJson) as Record<string, unknown>;
      if (typeof keys.default === "string" && keys.default.trim()) return keys.default;
      const first = Object.values(keys).find((value): value is string => typeof value === "string" && Boolean(value.trim()));
      if (first) return first;
    } catch { /* never log secret configuration */ }
  }
  return Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
};
const PUBLISHABLE_KEY = getPublishableKey();
const ORIGINS = new Set([
  // Stable production origins are always retained; environment values extend the allowlist.
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  ...(Deno.env.get("INTEGRATION_ADMIN_ALLOWED_ORIGINS") || "").split(",").map(x => x.trim()).filter(Boolean)
]);
const ALLOWLIST: Record<string, string> = {
  AI_PROVIDER: "ai-free",
  AI_API_KEY: "ai-free",
  AI_MODEL: "ai-free",
  AI_ZERO_SPEND_CONFIRMED: "ai-free",
  AI_CLOUDFLARE_URL: "ai-free",
  AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED: "ai-free",
  OLLAMA_BASE_URL: "ai-free",
  OLLAMA_ALLOWED_HOST: "ai-free",
  OLLAMA_MODEL: "ai-free",
  OLLAMA_CF_ACCESS_CLIENT_ID: "ai-free",
  OLLAMA_CF_ACCESS_CLIENT_SECRET: "ai-free",
  OWNER_AGENT_ENABLED: "owner-agent",
  OWNER_AGENT_ALLOWED_ORIGINS: "owner-agent",
  TELEGRAM_BOT_TOKEN: "telegram",
  AYET_PUBLISHER_API_KEY: "ayet",
  OFFERWALL_GG_SECRET_KEY: "offerwall-gg",
  AI_BLOMP_ACCESS_KEY_ID: "blomp",
  AI_BLOMP_SECRET_ACCESS_KEY: "blomp",
  AI_BLOMP_BUCKET: "blomp",
};
const headers = (origin: string | null) => ({
  ...(origin && ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin",
});
const reply = (status: number, body: Record<string, unknown>, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });

function freshAuth(jwt: string): boolean {
  try {
    const part = jwt.split(".")[1];
    if (!part) return false;
    const claims = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")));
    const authTime = claims.auth_time;
    const now = Math.floor(Date.now() / 1000);
    return claims.aal === "aal2" && Number.isInteger(authTime) && authTime <= now + 30 && now - authTime <= 300;
  } catch { return false; }
}

async function provider(path: string, method: string, body?: unknown): Promise<Response> {
  return await fetch(`https://api.supabase.com/v1/projects/${PROJECT_REF}${path}`, {
    method,
    headers: { Authorization: `Bearer ${MANAGEMENT_TOKEN}`, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

Deno.serve(async req => {
  const origin = req.headers.get("Origin");
  // Origin is a browser CORS signal, not an authentication mechanism. Allow
  // native/embedded clients that omit it; any supplied origin must still match
  // the exact allowlist. Bearer JWT, fresh AAL2, OWNER role and operation gates
  // below remain mandatory for every POST.
  if (origin && !ORIGINS.has(origin)) return reply(403, { error: "Origine non autorisée." }, origin);
  if (req.method === "OPTIONS") return new Response("ok", {
    headers: { ...headers(origin), "Cache-Control": "no-store" },
  });
  if (req.method !== "POST") return reply(405, { error: "Méthode non autorisée." }, origin);

  if (!/^[a-z]{20}$/.test(PROJECT_REF) || !MANAGEMENT_TOKEN ||
      !SERVICE_ROLE_KEY || !SUPABASE_URL || !PUBLISHABLE_KEY || ORIGINS.size === 0) {
    return reply(503, { code: "INTEGRATION_ADMIN_NOT_CONFIGURED", error: "Administration non configurée côté serveur." }, origin);
  }
  const jwt = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!jwt) return reply(401, { error: "Session OWNER requise." }, origin);
  if (!freshAuth(jwt)) return reply(401, { code: "FRESH_AUTH_REQUIRED", error: "Réauthentification récente requise (moins de 5 minutes)." }, origin);

  const auth = createClient(SUPABASE_URL, PUBLISHABLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: userData, error: authError } = await auth.auth.getUser(jwt);
  if (authError || !userData.user?.id) return reply(401, { error: "Session invalide." }, origin);
  const actorUserId = userData.user.id;

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: profile, error: profileError } = await admin.from("profiles").select("role").eq("id", actorUserId).maybeSingle();
  if (profileError || profile?.role !== "OWNER") return reply(403, { error: "Rôle OWNER non confirmé." }, origin);

  if (!(req.headers.get("Content-Type") ?? "").toLowerCase().includes("application/json")) {
    return reply(415, { error: "Content-Type application/json requis." }, origin);
  }
  let body: Record<string, unknown>;
  try {
    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > 16_384) return reply(413, { error: "Requête trop volumineuse." }, origin);
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return reply(400, { error: "Objet JSON invalide." }, origin);
    body = parsed as Record<string, unknown>;
  } catch { return reply(400, { error: "JSON invalide." }, origin); }

  if (body.action === "list") {
    const result = await provider("/secrets", "GET");
    if (!result.ok) return reply(502, { error: "Inventaire fournisseur indisponible." }, origin);
    let raw: unknown;
    try { raw = await result.json(); } catch { return reply(502, { error: "Réponse fournisseur invalide." }, origin); }
    const names = Array.isArray(raw)
      ? raw.map((item: { name?: unknown }) => item?.name)
        .filter((name: unknown): name is string => typeof name === "string" && Object.hasOwn(ALLOWLIST, name))
      : [];
    const { data: auditEvents, error: auditReadError } = await admin.from("integration_admin_audit")
      .select("operation_id,event_type,integration,secret_name,environment,outcome_code,created_at:occurred_at")
      .eq("actor_user_id", actorUserId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (auditReadError) return reply(503, { error: "Historique de sécurité indisponible." }, origin);
    return reply(200, { configuredNames: names, auditEvents: auditEvents ?? [], valuesExposed: false }, origin);
  }

  if (body.action === "blomp-healthcheck") {
    const accessKeyId = Deno.env.get("AI_BLOMP_ACCESS_KEY_ID") ?? "";
    const secretAccessKey = Deno.env.get("AI_BLOMP_SECRET_ACCESS_KEY") ?? "";
    const bucket = Deno.env.get("AI_BLOMP_BUCKET") ?? "";
    if (!accessKeyId || !secretAccessKey || !bucket) {
      return reply(424, { code: "BLOMP_CONFIGURATION_INCOMPLETE", error: "Les trois paramètres Blomp ne sont pas tous disponibles côté serveur. Aucune opération S3 effectuée." }, origin);
    }
    const client = new S3Client({
      region: "us-east-1",
      endpoint: "https://storage.blomp.com",
      forcePathStyle: true,
      credentials: { accessKeyId, secretAccessKey },
    });
    const key = `cash-zone-agent-healthcheck/${crypto.randomUUID()}.txt`;
    const payload = new TextEncoder().encode("CASH ZONE Blomp connectivity check");
    let uploaded = false;
    let cleanupSucceeded = false;
    try {
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: payload, ContentType: "text/plain" }));
      uploaded = true;
      await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      const object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const downloaded = object.Body ? await object.Body.transformToByteArray() : new Uint8Array();
      if (new TextDecoder().decode(downloaded) !== "CASH ZONE Blomp connectivity check") throw new Error("CONTENT_MISMATCH");
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      cleanupSucceeded = true;
      return reply(200, {
        status: "ok", integration: "blomp",
        checks: { upload: true, head: true, download: true, contentMatch: true, cleanup: true },
        message: "Connexion Blomp S3 vérifiée. Le fichier temporaire de test a été supprimé.",
        testedAt: new Date().toISOString(),
      }, origin);
    } catch (error) {
      let cleanupError = false;
      if (uploaded && !cleanupSucceeded) {
        try {
          await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
          cleanupSucceeded = true;
        } catch { cleanupError = true; }
      }
      return reply(502, {
        status: "error", integration: "blomp", code: "BLOMP_S3_CHECK_FAILED",
        error: "Le test S3 Blomp a échoué. Vérifie l'endpoint, la région, les droits de la clé et le bucket dans le tableau de bord Blomp.",
        cleanupSucceeded,
        cleanupWarning: cleanupError ? "Le fichier temporaire créé par ce test n'a pas pu être supprimé. Son chemin est indiqué pour nettoyage OWNER." : undefined,
        temporaryObjectKey: cleanupError ? key : undefined,
        diagnostic: error instanceof Error ? error.name : "S3_ERROR",
        testedAt: new Date().toISOString(),
      }, origin);
    } finally {
      client.destroy();
    }
  }

  if (body.action === "prepare") {
    const name = body.secretName;
    const operation = body.operation;
    if (typeof name !== "string" || !Object.hasOwn(ALLOWLIST, name) || !["set", "delete"].includes(String(operation))) {
      return reply(400, { error: "Opération ou secret hors liste blanche." }, origin);
    }
    const { count, error: rateError } = await admin.from("integration_admin_operations")
      .select("id", { count: "exact", head: true })
      .eq("owner_user_id", actorUserId)
      .gte("created_at", new Date(Date.now() - 10 * 60_000).toISOString());
    if (rateError || (count ?? 0) >= 10) return reply(rateError ? 503 : 429, { error: "Limite de demandes atteinte ou contrôle indisponible." }, origin);
    const id = crypto.randomUUID();
    const integration = ALLOWLIST[name];
    const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
    const { error } = await admin.from("integration_admin_operations").insert({
      id, owner_user_id: actorUserId, integration, secret_name: name,
      action: operation, environment: "production", status: "pending", expires_at: expiresAt,
    });
    if (error) return reply(503, { error: "Impossible d'enregistrer la demande. Aucun changement effectué." }, origin);
    const { error: auditError } = await admin.from("integration_admin_audit").insert({
      operation_id: id, actor_user_id: actorUserId, event_type: "proposed",
      integration, secret_name: name, environment: "production", outcome_code: "PENDING",
    });
    if (auditError) {
      await admin.from("integration_admin_operations").update({ status: "failed", result_code: "AUDIT_UNAVAILABLE" }).eq("id", id);
      return reply(503, { error: "Journal d'audit indisponible. Opération bloquée." }, origin);
    }
    return reply(200, { operationId: id, integration, secretName: name, operation, environment: "production",
      expiresAt, confirmationRequired: true, confirmationText: id,
      note: "Aucune valeur secrète n'est stockée. Une seconde validation explicite est requise." }, origin);
  }

  if (body.action === "approve") {
    const id = body.operationId;
    if (typeof id !== "string" || body.confirmation !== id || !/^[0-9a-f-]{36}$/i.test(id)) {
      return reply(400, { error: "Confirmation explicite invalide." }, origin);
    }
    const { data: op, error: readError } = await admin.from("integration_admin_operations")
      .select("*").eq("id", id).eq("owner_user_id", actorUserId).maybeSingle();
    if (readError || !op || op.status !== "pending" || new Date(op.expires_at).getTime() <= Date.now()) {
      return reply(409, { error: "Demande inconnue, expirée ou déjà utilisée." }, origin);
    }
    if (!Object.hasOwn(ALLOWLIST, op.secret_name) || ALLOWLIST[op.secret_name] !== op.integration ||
        op.environment !== "production") return reply(403, { error: "Demande hors périmètre autorisé." }, origin);
    if (op.action === "set" && (typeof body.secretValue !== "string" || body.secretValue.length < 1 || body.secretValue.length > 8192)) {
      return reply(400, { error: "Saisis la valeur dans le formulaire sécurisé de l'application, jamais dans le chat." }, origin);
    }
    if (op.action === "delete" && body.secretValue !== undefined) return reply(400, { error: "Valeur inattendue pour une suppression." }, origin);

    const { data: claimed, error: claimError } = await admin.from("integration_admin_operations")
      .update({ status: "approved", approved_at: new Date().toISOString() })
      .eq("id", id).eq("owner_user_id", actorUserId).eq("status", "pending")
      .gt("expires_at", new Date().toISOString()).select("id").maybeSingle();
    if (claimError || !claimed) return reply(409, { error: "Demande déjà consommée ou expirée." }, origin);

    const { error: approvedAuditError } = await admin.from("integration_admin_audit").insert({
      operation_id: id, actor_user_id: actorUserId, event_type: "approved",
      integration: op.integration, secret_name: op.secret_name, environment: op.environment,
      outcome_code: "EXPLICIT_OWNER_APPROVAL",
    });
    if (approvedAuditError) {
      await admin.from("integration_admin_operations").update({ status: "failed", result_code: "AUDIT_UNAVAILABLE" }).eq("id", id);
      return reply(503, { error: "Journal d'audit indisponible. Opération bloquée." }, origin);
    }

    let result: Response;
    try {
      result = op.action === "set"
        ? await provider("/secrets", "POST", [{ name: op.secret_name, value: body.secretValue }])
        : await provider("/secrets", "DELETE", [op.secret_name]);
    } catch {
      await admin.from("integration_admin_operations").update({ status: "unknown", executed_at: new Date().toISOString(), result_code: "PROVIDER_OUTCOME_UNKNOWN" }).eq("id", id);
      await admin.from("integration_admin_audit").insert({
        operation_id: id, actor_user_id: actorUserId, event_type: "unknown",
        integration: op.integration, secret_name: op.secret_name, environment: op.environment,
        outcome_code: "PROVIDER_OUTCOME_UNKNOWN",
      });
      return reply(502, { error: "Résultat fournisseur incertain. Vérifie l'état avant toute nouvelle demande." }, origin);
    }

    const success = result.ok;
    const state = success ? "succeeded" : "failed";
    const code = success ? "PROVIDER_ACCEPTED" : `PROVIDER_HTTP_${result.status}`;
    const { error: updateError } = await admin.from("integration_admin_operations")
      .update({ status: state, executed_at: new Date().toISOString(), result_code: code }).eq("id", id);
    const { error: auditResultError } = await admin.from("integration_admin_audit").insert({
      operation_id: id, actor_user_id: actorUserId, event_type: state,
      integration: op.integration, secret_name: op.secret_name, environment: op.environment,
      outcome_code: code,
    });
    if (updateError || auditResultError) return reply(503, { error: "Finalisation du journal incomplète. Vérification manuelle requise." }, origin);
    return reply(success ? 200 : 502, { operationId: id, status: state, secretName: op.secret_name,
      secretValueExposed: false, message: success ? "Le fournisseur a accepté l'opération." : "Le fournisseur a refusé l'opération." }, origin);
  }

  return reply(400, { error: "Action inconnue." }, origin);
});