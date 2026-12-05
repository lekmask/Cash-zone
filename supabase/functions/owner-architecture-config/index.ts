import { createClient } from "npm:@supabase/supabase-js@2";

type JsonObject = Record<string, unknown>;
const allowedOrigins = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  ...(Deno.env.get("OWNER_AGENT_ALLOWED_ORIGINS") || "")
    .split(",").map(value => value.trim()).filter(Boolean)
]);
const cors = (origin: string | null) => ({
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});
const json = (status: number, body: JsonObject, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" }
  });

function hasAal2(jwt: string): boolean {
  try {
    const parts = jwt.split(".");
    if (parts.length !== 3 || !parts[1]) return false;
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/")
      .padEnd(Math.ceil(parts[1].length / 4) * 4, "=");
    const claims: unknown = JSON.parse(atob(payload));
    return Boolean(claims && typeof claims === "object" && !Array.isArray(claims)
      && (claims as Record<string, unknown>).aal === "aal2");
  } catch { return false; }
}

const isObject = (value: unknown): value is JsonObject =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));
const unsafeValue = (value: string) =>
  /-----BEGIN [A-Z ]*PRIVATE KEY-----|\bBearer\s+[A-Za-z0-9._~-]{20,}|\bsb_secret_[A-Za-z0-9_-]{12,}|\bsk-[A-Za-z0-9_-]{16,}|\bgh[pousr]_[A-Za-z0-9]{20,}|\b\d{8,10}:[A-Za-z0-9_-]{25,}\b/i.test(value);

function validateConfig(config: unknown): string | null {
  if (!isObject(config) || config.schema_version !== 1 || !Array.isArray(config.categories)) {
    return "Format de configuration invalide.";
  }
  if (config.categories.length > 20) return "Maximum 20 catégories.";
  const categoryKeys = new Set(["id", "name", "icon", "description", "items"]);
  const itemKeys = new Set(["id", "label", "role", "owner", "notes", "status", "dependencies", "detail"]);
  const statuses = new Set(["configured", "verified", "to_verify", "planned", "blocked", "disabled"]);
  let itemCount = 0;
  const checkStrings = (record: JsonObject, keys: string[]) => keys.every(key =>
    typeof record[key] === "string" && (record[key] as string).length <= 5000
      && !unsafeValue(record[key] as string)
  );
  for (const rawCategory of config.categories) {
    if (!isObject(rawCategory) || Object.keys(rawCategory).some(key => !categoryKeys.has(key))
      || !checkStrings(rawCategory, ["id", "name", "icon", "description"])
      || !Array.isArray(rawCategory.items)) return "Une catégorie contient des champs ou valeurs non autorisés.";
    if ((rawCategory.id as string).length > 120 || (rawCategory.name as string).length < 1) {
      return "Identifiant ou nom de catégorie invalide.";
    }
    for (const rawItem of rawCategory.items) {
      itemCount++;
      if (itemCount > 500) return "Maximum 500 composants.";
      if (!isObject(rawItem) || Object.keys(rawItem).some(key => !itemKeys.has(key))
        || !checkStrings(rawItem, ["id", "label", "role", "owner", "notes", "detail"])
        || !statuses.has(String(rawItem.status))
        || !Array.isArray(rawItem.dependencies)
        || rawItem.dependencies.length > 30
        || !rawItem.dependencies.every((entry: unknown) =>
          typeof entry === "string" && entry.length <= 180 && !unsafeValue(entry)
        )) return "Une fiche contient des champs ou valeurs non autorisés.";
      if ((rawItem.id as string).length > 120 || (rawItem.label as string).length < 1) {
        return "Identifiant ou nom de composant invalide.";
      }
    }
  }
  if (new TextEncoder().encode(JSON.stringify(config)).byteLength > 524288) {
    return "Configuration trop volumineuse (limite 512 Ko).";
  }
  return null;
}

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  if (origin && !allowedOrigins.has(origin)) return json(403, { error: "Origine non autorisée." }, headers);
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json(405, { error: "Méthode non autorisée." }, headers);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY")
    || Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !publishableKey || !serviceRoleKey) {
    return json(503, { error: "Configuration serveur indisponible." }, headers);
  }
  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token || !hasAal2(token)) {
    return json(403, { code: "OWNER_MFA_REQUIRED", error: "Session OWNER AAL2 requise." }, headers);
  }

  const userClient = createClient(supabaseUrl, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: "Session invalide." }, headers);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const [{ data: profile, error: profileError }, { data: membership, error: membershipError }] = await Promise.all([
    admin.from("profiles").select("role").eq("id", auth.user.id).maybeSingle(),
    admin.from("owner_account_members").select("owner_id").eq("member_user_id", auth.user.id).maybeSingle()
  ]);
  if (profileError || membershipError) return json(503, { error: "Vérification OWNER indisponible." }, headers);
  if (profile?.role !== "OWNER" || !membership?.owner_id) {
    return json(403, { error: "Accès réservé au compte OWNER autorisé." }, headers);
  }

  let body: unknown;
  try { body = await request.json(); }
  catch { return json(400, { error: "Corps JSON invalide." }, headers); }
  if (!isObject(body) || !["load", "save"].includes(String(body.action))) {
    return json(400, { error: "Action non autorisée." }, headers);
  }

  const ownerId = membership.owner_id as string;
  if (body.action === "load") {
    const { data, error } = await admin.from("owner_architecture_configs")
      .select("config,revision,updated_at,updated_by")
      .eq("owner_id", ownerId).maybeSingle();
    if (error) {
      console.error("Architecture config load failed.");
      return json(503, { error: "Lecture de la configuration cloud impossible." }, headers);
    }
    return json(200, {
      ok: true, config: data?.config ?? null, revision: data?.revision ?? 0,
      updated_at: data?.updated_at ?? null
    }, headers);
  }

  const expectedRevision = body.expected_revision;
  if (!Number.isSafeInteger(expectedRevision) || (expectedRevision as number) < 0) {
    return json(400, { error: "Version attendue invalide." }, headers);
  }
  const validationError = validateConfig(body.config);
  if (validationError) return json(400, { error: validationError }, headers);

  const { data, error } = await admin.rpc("owner_save_architecture_config", {
    p_owner_id: ownerId,
    p_actor_user_id: auth.user.id,
    p_expected_revision: expectedRevision,
    p_config: body.config
  });
  if (error) {
    console.error("Architecture config save failed.");
    return json(503, { error: "Enregistrement cloud impossible." }, headers);
  }
  if (data?.conflict) {
    return json(409, { ok: false, conflict: true, revision: data.revision,
      error: "La configuration a changé sur un autre appareil. Recharge le cloud avant de réessayer." }, headers);
  }
  return json(200, { ok: true, revision: data.revision, saved_at: new Date().toISOString() }, headers);
});
