import { createClient } from "npm:@supabase/supabase-js@2";
import { hasAal2 } from "../_shared/owner-mfa.ts";
import { resolveOwnerAccountId } from "../_shared/owner-account.ts";

type Json = Record<string, unknown>;
const DEVICE_LABELS = new Set(["iPhone SE", "iPhone 13"]);
const getPublishableKey = () => {
  const keysJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keysJson) {
    try {
      const keys = JSON.parse(keysJson) as Record<string, unknown>;
      if (typeof keys.default === "string" && keys.default.trim()) return keys.default;
      const first = Object.values(keys).find((value): value is string =>
        typeof value === "string" && Boolean(value.trim())
      );
      if (first) return first;
    } catch {
      console.error("Publishable key map is invalid JSON.");
    }
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
};
const ORIGINS = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  ...(Deno.env.get("OWNER_AGENT_ALLOWED_ORIGINS") || "").split(",").map(v => v.trim()).filter(Boolean)
]);

function cors(origin: string | null) {
  return {
    ...(origin && ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
}
function json(status: number, body: Json, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}
function isUuid(value: unknown): value is string {
  return typeof value === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  if (origin && !ORIGINS.has(origin)) return json(403, { error: "Origine non autorisée." }, headers);
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json(405, { error: "Méthode non autorisée." }, headers);

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json(401, { error: "Connexion OWNER requise." }, headers);

  const url = Deno.env.get("SUPABASE_URL");
  const publishableKey = getPublishableKey();
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !publishableKey || !serviceRoleKey) {
    return json(503, { error: "Passerelle de commandes non configurée côté serveur." }, headers);
  }

  const userClient = createClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: "Session invalide. Reconnecte-toi." }, headers);
  if (!hasAal2(token)) return json(403, {
    code: "OWNER_MFA_REQUIRED",
    error: "Une session OWNER AAL2 est requise pour envoyer ou consulter les commandes."
  }, headers);

  const ownerId = await resolveOwnerAccountId(userClient);
  if (!ownerId) return json(403, {
    code: "OWNER_ACCOUNT_UNAVAILABLE",
    error: "Ce compte n'est pas rattaché à l'espace OWNER partagé ou la session AAL2 a expiré."
  }, headers);

  const admin = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  let payload: any;
  try {
    const raw = await request.text();
    if (raw.length > 9000) return json(413, { error: "Requête trop volumineuse." }, headers);
    payload = JSON.parse(raw);
  } catch {
    return json(400, { error: "Corps JSON invalide." }, headers);
  }

  if (payload?.action === "list") {
    const { data: commands, error } = await admin.from("owner_device_commands")
      .select("id,actor_user_id,device_id,device_label,request_id,command_text,status,task_id,result,error_code,created_at,updated_at,processed_at")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) {
      console.error("Device command history lookup failed.", error.code || "unknown");
      return json(503, { error: "Historique des commandes temporairement indisponible." }, headers);
    }

    const taskIds = [...new Set((commands || []).map((row: any) => row.task_id).filter(Boolean))];
    let taskRows: any[] = [];
    if (taskIds.length) {
      const { data, error: taskError } = await admin.from("owner_agent_tasks")
        .select("id,status,result,updated_at,completed_at,error_code")
        .eq("owner_id", ownerId)
        .in("id", taskIds);
      if (taskError) return json(503, { error: "Statuts des missions temporairement indisponibles." }, headers);
      taskRows = data || [];
    }
    const byId = new Map(taskRows.map((row: any) => [row.id, row]));
    return json(200, {
      ok: true,
      commands: (commands || []).map((row: any) => {
        const task = row.task_id ? byId.get(row.task_id) : null;
        return {
          ...row,
          task_status: task?.status || null,
          task_result: task?.result || null,
          task_updated_at: task?.updated_at || null,
          task_error_code: task?.error_code || null
        };
      })
    }, headers);
  }

  if (payload?.action !== "submit") return json(400, { error: "Action inconnue." }, headers);
  const { device_id, device_label, request_id, command_text } = payload;
  if (!isUuid(device_id) || !isUuid(request_id) || !DEVICE_LABELS.has(device_label)
      || typeof command_text !== "string" || command_text.trim().length < 5
      || command_text.trim().length > 5000) {
    return json(422, { error: "Identité appareil, identifiant de requête ou consigne invalide." }, headers);
  }

  // Idempotency: a retry from either phone returns the existing command and never
  // creates a second task for the same OWNER/request_id pair.
  const { data: existing, error: existingError } = await admin.from("owner_device_commands")
    .select("id,status,task_id,created_at")
    .eq("owner_id", ownerId).eq("request_id", request_id).maybeSingle();
  if (existingError) return json(503, { error: "Contrôle anti-doublon indisponible." }, headers);
  if (existing) return json(200, { ok: true, duplicate: true, command: existing }, headers);

  const { data: command, error: insertError } = await admin.from("owner_device_commands")
    .insert({
      owner_id: ownerId,
      actor_user_id: auth.user.id,
      device_id,
      device_label,
      request_id,
      command_text: command_text.trim(),
      status: "RECEIVED"
    })
    .select("id,status,task_id,created_at")
    .single();
  if (insertError) {
    if (insertError.code === "23505") {
      const { data: duplicate } = await admin.from("owner_device_commands")
        .select("id,status,task_id,created_at")
        .eq("owner_id", ownerId).eq("request_id", request_id).maybeSingle();
      if (duplicate) return json(200, { ok: true, duplicate: true, command: duplicate }, headers);
    }
    console.error("Device command insert failed.", insertError.code || "unknown");
    return json(503, { error: "La commande n'a pas pu être enregistrée." }, headers);
  }

  const title = `Ordre ${device_label} — ${command_text.trim().slice(0, 90)}`.slice(0, 120);
  const { data: task, error: taskError } = await admin.from("owner_agent_tasks")
    .insert({
      owner_id: ownerId,
      title,
      prompt: command_text.trim(),
      category: "FONCTIONNALITE",
      status: "REQUESTED",
      task_key: `device-command:${request_id}`,
      resource_keys: ["owner-command-center"],
      input_schema_version: "device-command-v1"
    })
    .select("id")
    .single();

  if (taskError || !task?.id) {
    await admin.from("owner_device_commands").update({
      status: "FAILED",
      error_code: taskError?.code || "COMMAND_TASK_CREATE_FAILED",
      updated_at: new Date().toISOString()
    }).eq("id", command.id).eq("owner_id", ownerId);
    console.error("Device command task creation failed.", taskError?.code || "unknown");
    return json(503, { error: "La commande est journalisée mais sa mission n'a pas pu être créée.", command_id: command.id }, headers);
  }

  const { error: updateError } = await admin.from("owner_device_commands").update({
    status: "QUEUED",
    task_id: task.id,
    updated_at: new Date().toISOString()
  }).eq("id", command.id).eq("owner_id", ownerId);
  if (updateError) {
    console.error("Device command task link update failed.", updateError.code || "unknown");
    return json(503, { error: "Mission créée ; liaison au journal à réconcilier.", command_id: command.id, task_id: task.id }, headers);
  }

  return json(202, {
    ok: true,
    duplicate: false,
    command: { ...command, status: "QUEUED", task_id: task.id },
    message: "Ordre enregistré dans la file partagée du contremaître."
  }, headers);
});
