import { createClient } from "npm:@supabase/supabase-js@2";

const getSupabasePublishableKey = () => {
  const keysJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keysJson) {
    try {
      const keys = JSON.parse(keysJson) as Record<string, unknown>;
      if (typeof keys.default === "string" && keys.default.trim()) return keys.default;
      const firstKey = Object.values(keys).find(
        (value): value is string => typeof value === "string" && Boolean(value.trim())
      );
      if (firstKey) return firstKey;
    } catch {
      console.error("Supabase publishable key map is invalid JSON.");
    }
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
};

const ALLOWED_ORIGINS = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev"
]);
const getCorsHeaders = (origin: string | null) => ({
  ...(origin && ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});

const allowedDomains = new Set(["Sport", "Finance", "Culture", "Tech"]);

Deno.serve(async request => {
  const requestOrigin = request.headers.get("Origin");
  const corsHeaders = getCorsHeaders(requestOrigin);
  const jsonResponse = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  if (requestOrigin && !ALLOWED_ORIGINS.has(requestOrigin)) {
    return new Response(JSON.stringify({ error: "Origine non autorisée." }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse(405, { error: "Méthode non autorisée." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseKey = getSupabasePublishableKey();
  const authorization = request.headers.get("Authorization");
  const missingConfig = [
    !supabaseUrl && "SUPABASE_URL",
    !supabaseKey && "SUPABASE_PUBLISHABLE_KEYS (or legacy anon/publishable key)"
  ].filter(Boolean);
  if (!supabaseUrl || !supabaseKey) {
    console.error("Prediction agent configuration missing.", missingConfig);
    return jsonResponse(503, {
      code: "PREDICTION_AGENT_CONFIG_MISSING",
      error: "L’agent IA n’est pas encore configuré côté serveur.",
      missing: missingConfig
    });
  }
  if (!authorization) {
    return jsonResponse(401, { error: "Connecte-toi pour demander une analyse." });
  }

  let domain: unknown;
  let question: unknown;
  try {
    const body = await request.json();
    domain = body?.domain;
    question = body?.question;
  } catch {
    return jsonResponse(400, { error: "Requête JSON invalide." });
  }

  if (typeof domain !== "string" || !allowedDomains.has(domain)) {
    return jsonResponse(400, { error: "Domaine d’analyse invalide." });
  }
  if (typeof question !== "string" || question.trim().length < 8 || question.length > 600) {
    return jsonResponse(400, { error: "La question doit contenir entre 8 et 600 caractères." });
  }

  const userClient = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } }
  });
  const { data: quotaAvailable, error: quotaError } = await userClient.rpc("consume_prediction_agent_quota");
  if (quotaError) {
    console.error("Prediction usage quota check failed.", quotaError);
    return jsonResponse(503, {
      error: "La limite quotidienne de l’agent n’est pas prête. Applique les migrations Supabase."
    });
  }
  if (quotaAvailable !== true) {
    return jsonResponse(429, { error: "Limite atteinte : 10 analyses par jour et par compte." });
  }

  // No trusted free web-search source is connected yet. Do not invent citations
  // and do not call the old paid Responses API.
  return jsonResponse(503, {
    code: "PREDICTION_FREE_SEARCH_UNAVAILABLE",
    error: "Les sources web gratuites vérifiables ne sont pas encore raccordées. Aucun appel IA payant n’a été effectué."
  });
});
