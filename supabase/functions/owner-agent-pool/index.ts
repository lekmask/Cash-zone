import { createClient } from "npm:@supabase/supabase-js@2";

type Json = Record<string, unknown>;
const MAX_WORKERS = 8;
const origins = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  ...(Deno.env.get("OWNER_AGENT_ALLOWED_ORIGINS") || "").split(",").map(v => v.trim()).filter(Boolean)
]);
const cors = (origin: string | null) => ({
  ...(origin && origins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  const json = (status: number, body: Json) => new Response(JSON.stringify(body), {
    status, headers: { ...headers, "Content-Type": "application/json" }
  });
  if (origin && !origins.has(origin)) return json(403, { error: "Origine non autorisée." });
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json(405, { error: "Méthode non autorisée." });
  if (Deno.env.get("OWNER_AGENT_ENABLED") !== "true") {
    return json(503, { code: "OWNER_AGENT_DISABLED", error: "La nuée OWNER est désactivée côté serveur." });
  }

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const keysJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  let publishableKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (keysJson) {
    try {
      const keys = JSON.parse(keysJson) as Record<string, unknown>;
      if (typeof keys.default === "string" && keys.default.trim()) publishableKey = keys.default;
      else {
        const first = Object.values(keys).find((value): value is string => typeof value === "string" && Boolean(value.trim()));
        if (first) publishableKey = first;
      }
    } catch {
      console.error("Publishable key map is invalid JSON.");
    }
  }
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!token || !supabaseUrl || !publishableKey || !serviceRoleKey) {
    return json(401, { error: "Session OWNER ou configuration serveur manquante." });
  }

  const userClient = createClient(supabaseUrl, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: "Session invalide." });
  const { data: profile, error: profileError } = await userClient.from("profiles")
    .select("role").eq("id", auth.user.id).maybeSingle();
  if (profileError) return json(503, { error: "Vérification OWNER indisponible." });
  if (profile?.role !== "OWNER") return json(403, { error: "Accès réservé à OWNER." });

  // Fail closed: inspect architecture before reading queue state or dispatching workers.
  const inspection = await fetch(`${supabaseUrl}/functions/v1/owner-architecture-inspector`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, apikey: publishableKey, "Content-Type": "application/json" },
    body: JSON.stringify({ trigger_source: "queue_worker" }),
    signal: AbortSignal.timeout(60000)
  });
  if (!inspection.ok) return json(503, { code: "ARCHITECTURE_INSPECTION_REQUIRED", error: "Inspection indisponible : aucune nuée lancée." });
  const inspectionData = await inspection.json();
  if (typeof inspectionData?.report !== "string" || !inspectionData.report.trim()) {
    return json(503, { code: "ARCHITECTURE_INSPECTION_INVALID", error: "Rapport d'inspection invalide." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { data: capacityRows, error: capacityError } = await admin.rpc("owner_agent_pool_capacity", {
    p_owner_id: auth.user.id
  });
  if (capacityError) return json(503, { error: "Impossible de mesurer la capacité réelle de la file." });
  const capacity = Array.isArray(capacityRows) ? capacityRows[0] : capacityRows;
  const eligible = Number(capacity?.eligible_tasks || 0);
  const active = Number(capacity?.active_workers || 0);
  if (!Number.isSafeInteger(eligible) || !Number.isSafeInteger(active) || eligible < 0 || active < 0) {
    return json(503, { error: "Mesure de capacité invalide." });
  }
  const availableSlots = Math.max(0, MAX_WORKERS - active);
  const desired = Math.min(availableSlots, eligible);
  if (desired === 0) return json(200, {
    eligible_tasks: eligible, active_workers: active, dispatched: 0, workers: [],
    message: eligible === 0 ? "Aucune tâche éligible." : "Capacité maximale déjà utilisée."
  });
  const endpoint = `${supabaseUrl}/functions/v1/owner-agent-worker`;
  const outcomes = await Promise.allSettled(Array.from({ length: desired }, async (_, index) => {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, apikey: publishableKey, "Content-Type": "application/json" },
      body: JSON.stringify({ dispatch_id: crypto.randomUUID(), slot: index + 1 }),
      signal: AbortSignal.timeout(125000)
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof body?.error === "string" ? body.error : `Worker HTTP ${response.status}`);
    return body;
  }));

  const results = outcomes.map((outcome, index) => outcome.status === "fulfilled"
    ? { slot: index + 1, status: outcome.value?.status || (outcome.value?.no_task ? "IDLE" : "OK"), task_id: outcome.value?.task_id || null }
    : { slot: index + 1, status: "ERROR", error: outcome.reason instanceof Error ? outcome.reason.message : "Worker failure" });
  return json(200, {
    eligible_tasks_at_dispatch: eligible,
    active_workers_at_dispatch: active,
    dispatched: desired,
    completed: results.filter(r => r.status === "COMPLETED").length,
    idle: results.filter(r => r.status === "IDLE").length,
    errors: results.filter(r => r.status === "ERROR").length,
    workers: results,
    memory_model: "ephemeral-stateless"
  });
});
