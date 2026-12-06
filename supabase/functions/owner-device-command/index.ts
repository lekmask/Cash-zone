import { createClient } from "npm:@supabase/supabase-js@2";
import { hasAal2 } from "../_shared/owner-mfa.ts";
import { resolveOwnerAccountId } from "../_shared/owner-account.ts";

type Json = Record<string, unknown>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LABELS = new Set(["iphone-se", "iphone-13"]);
const ORIGINS = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  ...(Deno.env.get("OWNER_AGENT_ALLOWED_ORIGINS") || "").split(",").map(x => x.trim()).filter(Boolean)
]);
const encoder = new TextEncoder();
const json = (status: number, body: Json, cors: HeadersInit = {}) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors }
});
const decode64url = (value: string) => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return Uint8Array.from(atob(normalized), c => c.charCodeAt(0));
};
const encodeHex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (value: string) => encodeHex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));

async function verifyDeviceSignature(jwk: Json, signature: string, message: string): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey("jwk", jwk as unknown as JsonWebKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, decode64url(signature), encoder.encode(message));
  } catch { return false; }
}

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const cors = {
    ...(origin && ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
  if (origin && !ORIGINS.has(origin)) return json(403, { error: "Origine non autorisée." }, cors);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return json(405, { error: "Méthode non autorisée." }, cors);

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const url = Deno.env.get("SUPABASE_URL");
  const keysJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  let publishable = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY");
  if (keysJson) {
    try {
      const keys = JSON.parse(keysJson) as Record<string, unknown>;
      if (typeof keys.default === "string" && keys.default.trim()) publishable = keys.default;
      else {
        const first = Object.values(keys).find((value): value is string => typeof value === "string" && Boolean(value.trim()));
        if (first) publishable = first;
      }
    } catch { console.error("Publishable key map is invalid JSON."); }
  }
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!token || !url || !publishable || !service) return json(503, { error: "Passerelle indisponible." }, cors);

  let body: any;
  try {
    const raw = await request.text();
    if (raw.length > 16000) return json(413, { error: "Requête trop volumineuse." }, cors);
    body = JSON.parse(raw);
  } catch { return json(400, { error: "JSON invalide." }, cors); }

  const user = createClient(url, publishable, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: auth, error: authError } = await user.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: "Session invalide." }, cors);
  const { data: profile, error: profileError } = await user.from("profiles").select("role")
    .eq("id", auth.user.id).maybeSingle();
  if (profileError) return json(503, { error: "Contrôle OWNER indisponible." }, cors);
  if (profile?.role !== "OWNER") return json(403, { error: "Accès réservé à OWNER." }, cors);
  if (!hasAal2(token)) return json(403, { code: "OWNER_MFA_REQUIRED", error: "Session AAL2 requise." }, cors);
  const ownerId = await resolveOwnerAccountId(user);
  if (!ownerId) return json(403, { error: "Espace OWNER partagé indisponible." }, cors);
  const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });

  if (body?.action === "enroll") {
    const label = typeof body.canonical_label === "string" ? body.canonical_label : "";
    const jwk = body.public_key_jwk;
    if (!LABELS.has(label) || !jwk || jwk.kty !== "EC" || jwk.crv !== "P-256"
      || typeof jwk.x !== "string" || typeof jwk.y !== "string") {
      return json(400, { error: "Étiquette ou clé publique P-256 invalide." }, cors);
    }
    try { await crypto.subtle.importKey("jwk", jwk as unknown as JsonWebKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]); }
    catch { return json(400, { error: "Clé publique non importable." }, cors); }
    const deviceId = crypto.randomUUID();
    const { error } = await admin.from("owner_devices").insert({
      owner_id: ownerId, device_id: deviceId, canonical_label: label,
      enrolled_by: auth.user.id, public_key_jwk: jwk
    });
    if (error) {
      if (error.code === "23505") return json(409, { error: "Un appareil actif porte déjà cette étiquette. Révoque-le avant de le remplacer." }, cors);
      console.error("OWNER device enrollment failed", error.code || "unknown");
      return json(503, { error: "Enrôlement non enregistré." }, cors);
    }
    return json(201, { ok: true, device_id: deviceId, canonical_label: label }, cors);
  }

  const deviceId = typeof body.device_id === "string" ? body.device_id : "";
  const issuedAt = typeof body.issued_at === "string" ? Date.parse(body.issued_at) : NaN;
  const signature = typeof body.signature === "string" ? body.signature : "";
  if (!UUID.test(deviceId) || !Number.isFinite(issuedAt) || Math.abs(Date.now() - issuedAt) > 5 * 60 * 1000
    || signature.length < 80 || signature.length > 256) {
    return json(400, { error: "Preuve appareil ou horodatage invalide." }, cors);
  }
  const { data: device, error: deviceError } = await admin.from("owner_devices")
    .select("device_id,canonical_label,public_key_jwk,revoked_at")
    .eq("owner_id", ownerId).eq("device_id", deviceId).maybeSingle();
  if (deviceError) return json(503, { error: "Registre des appareils indisponible." }, cors);
  if (!device || device.revoked_at) return json(403, { error: "Appareil inconnu ou révoqué." }, cors);

  let signedPayload = "";
  if (body.action === "submit") {
    const requestId = typeof body.request_id === "string" ? body.request_id : "";
    const commandText = typeof body.command_text === "string" ? body.command_text.trim() : "";
    if (!UUID.test(requestId) || commandText.length < 5 || commandText.length > 5000) {
      return json(400, { error: "Ordre invalide." }, cors);
    }
    signedPayload = `submit\n${deviceId}\n${requestId}\n${body.issued_at}\n${commandText}`;
    if (!await verifyDeviceSignature(device.public_key_jwk, signature, signedPayload)) {
      return json(403, { error: "Signature de l'appareil invalide." }, cors);
    }
    const payloadHash = await sha256(commandText);
    const { data, error } = await admin.rpc("owner_device_submit_command", {
      p_owner_id: ownerId, p_actor_user_id: auth.user.id, p_device_id: deviceId,
      p_request_id: requestId, p_command_text: commandText, p_payload_hash: payloadHash
    });
    if (error) {
      if (error.code === "22023") return json(409, { error: "Clé d'idempotence réutilisée avec un contenu différent ou ordre invalide." }, cors);
      if (error.code === "42501") return json(403, { error: "Appareil ou ordre non autorisé." }, cors);
      console.error("OWNER command submission failed", error.code || "unknown");
      return json(503, { error: "Transaction commande/tâche/journal impossible." }, cors);
    }
    await admin.from("owner_devices").update({ last_seen_at: new Date().toISOString() })
      .eq("owner_id", ownerId).eq("device_id", deviceId);
    return json(202, { ok: true, result: Array.isArray(data) ? data[0] : data }, cors);
  }

  if (body.action === "approve") {
    const commandId = typeof body.command_id === "string" ? body.command_id : "";
    const decision = typeof body.decision === "string" ? body.decision : "";
    if (!UUID.test(commandId) || !["APPROVED", "REJECTED"].includes(decision)) {
      return json(400, { error: "Décision de pilotage invalide." }, cors);
    }
    signedPayload = `approve\n${deviceId}\n${commandId}\n${decision}\n${body.issued_at}`;
    if (!await verifyDeviceSignature(device.public_key_jwk, signature, signedPayload)) {
      return json(403, { error: "Signature de l'appareil invalide." }, cors);
    }
    const { data, error } = await admin.rpc("owner_device_pilotage_decision", {
      p_owner_id: ownerId, p_approver_user_id: auth.user.id,
      p_approver_device_id: deviceId, p_command_id: commandId, p_decision: decision
    });
    if (error) {
      if (error.code === "42501") return json(403, { error: "Approbation indépendante requise depuis l'autre membre et l'autre appareil." }, cors);
      if (error.code === "40001") return json(409, { error: "Ordre déjà traité ou hors étape pilotage." }, cors);
      if (error.code === "P0002") return json(404, { error: "Ordre introuvable." }, cors);
      console.error("OWNER pilotage decision failed", error.code || "unknown");
      return json(503, { error: "Décision non enregistrée." }, cors);
    }
    return json(200, { ok: true, result: Array.isArray(data) ? data[0] : data }, cors);
  }

  if (body.action === "list") {
    signedPayload = `list\n${deviceId}\n${body.issued_at}`;
    if (!await verifyDeviceSignature(device.public_key_jwk, signature, signedPayload)) {
      return json(403, { error: "Signature de l'appareil invalide." }, cors);
    }
    const { data, error } = await admin.from("owner_device_commands")
      .select("id,request_id,command_text,status,task_id,device_id,actor_user_id,created_at,updated_at")
      .eq("owner_id", ownerId).order("created_at", { ascending: false }).limit(50);
    if (error) return json(503, { error: "Journal partagé indisponible." }, cors);
    const taskIds = (data || []).map((item: any) => item.task_id).filter((value: unknown): value is string => typeof value === "string");
    const { data: tasks, error: tasksError } = taskIds.length
      ? await admin.from("owner_agent_tasks").select("id,status,result,error_code").eq("owner_id", ownerId).in("id", taskIds)
      : { data: [], error: null };
    if (tasksError) return json(503, { error: "États des missions indisponibles." }, cors);
    const taskById = new Map((tasks || []).map((task: any) => [task.id, task]));
    const commandItems = (data || []).map((item: any) => ({
      ...item,
      task_status: item.task_id ? taskById.get(item.task_id)?.status || null : null,
      task_result: item.task_id ? taskById.get(item.task_id)?.result || null : null,
      task_error_code: item.task_id ? taskById.get(item.task_id)?.error_code || null : null
    }));
    const { data: events, error: eventError } = await admin.from("owner_device_command_events")
      .select("id,command_id,event_type,actor_user_id,actor_device_id,details,created_at")
      .eq("owner_id", ownerId).order("id", { ascending: false }).limit(250);
    if (eventError) return json(503, { error: "Événements du journal indisponibles." }, cors);
    const { data: devices, error: devicesError } = await admin.from("owner_devices")
      .select("device_id,canonical_label,enrolled_at,last_seen_at,revoked_at")
      .eq("owner_id", ownerId).order("enrolled_at", { ascending: true });
    if (devicesError) return json(503, { error: "Registre des appareils indisponible." }, cors);
    return json(200, { ok: true, commands: commandItems, events: events || [], devices: devices || [] }, cors);
  }

  if (body.action === "revoke") {
    const targetId = typeof body.target_device_id === "string" ? body.target_device_id : "";
    if (!UUID.test(targetId)) return json(400, { error: "Identifiant appareil invalide." }, cors);
    signedPayload = `revoke\n${deviceId}\n${targetId}\n${body.issued_at}`;
    if (!await verifyDeviceSignature(device.public_key_jwk, signature, signedPayload)) {
      return json(403, { error: "Signature de l'appareil invalide." }, cors);
    }
    const { data, error } = await admin.rpc("owner_device_revoke_device", {
      p_owner_id: ownerId, p_actor_user_id: auth.user.id,
      p_actor_device_id: deviceId, p_target_device_id: targetId
    });
    if (error) {
      if (error.code === "42501") return json(403, { error: "Révocation non autorisée." }, cors);
      console.error("OWNER device revocation failed", error.code || "unknown");
      return json(503, { error: "Révocation non enregistrée dans le journal." }, cors);
    }
    if (data !== true) return json(404, { error: "Appareil actif introuvable." }, cors);
    return json(200, { ok: true, revoked_device_id: targetId }, cors);
  }

  return json(400, { error: "Action inconnue." }, cors);
});
