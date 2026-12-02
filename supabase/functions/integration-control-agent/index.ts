import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://lekmask.github.io",
  "https://cash-zone-krs93bangbang-8237.vercel.app",
  ...(Deno.env.get("INTEGRATION_AGENT_ALLOWED_ORIGINS") || "")
    .split(",").map(value => value.trim()).filter(Boolean)
]);

const cors = (origin: string | null) => ({
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});

const json = (status: number, body: Record<string, unknown>, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" }
  });

// Names only: secret values are never returned, logged, sent to the model, or written to the database.
const SECRET_INVENTORY = [
  { id: "supabase-url", label: "Supabase URL", env: "SUPABASE_URL", group: "Supabase", required: true, kind: "configuration" },
  { id: "supabase-publishable", label: "Supabase publishable key", env: "SUPABASE_PUBLISHABLE_KEYS", group: "Supabase", required: true, kind: "public-client-key" },
  { id: "supabase-service", label: "Supabase service role key", env: "SUPABASE_SERVICE_ROLE_KEY", group: "Supabase", required: false, kind: "privileged-secret" },
  { id: "openai-key", label: "OpenAI API key", env: "OPENAI_API_KEY", group: "OpenAI", required: true, kind: "secret" },
  { id: "openai-model", label: "OpenAI model", env: "OPENAI_MODEL", group: "OpenAI", required: true, kind: "configuration" },
  { id: "telegram-token", label: "Telegram bot token", env: "TELEGRAM_BOT_TOKEN", group: "Telegram", required: true, kind: "secret" },
  { id: "ayet-publisher", label: "Ayet publisher API key", env: "AYET_PUBLISHER_API_KEY", group: "Ayet Studios", required: false, kind: "secret" },
  { id: "owner-agent-enabled", label: "Activation agent OWNER", env: "OWNER_AGENT_ENABLED", group: "CASH ZONE", required: false, kind: "feature-flag" },
  { id: "integration-origins", label: "Origines autorisées de l'agent", env: "INTEGRATION_AGENT_ALLOWED_ORIGINS", group: "Sécurité", required: true, kind: "configuration" }
] as const;

const getPublishableKey = () => {
  const keysJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keysJson) {
    try {
      const keys = JSON.parse(keysJson) as Record<string, unknown>;
      if (typeof keys.default === "string" && keys.default.trim()) return keys.default;
      const first = Object.values(keys).find((value): value is string => typeof value === "string" && Boolean(value.trim()));
      if (first) return first;
    } catch { /* do not log secret configuration */ }
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
};

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  if (origin && !allowedOrigins.has(origin)) return json(403, { error: "Origine non autorisée." }, headers);
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json(405, { error: "Méthode non autorisée." }, headers);

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json(401, { error: "Connexion OWNER requise." }, headers);

  const url = Deno.env.get("SUPABASE_URL");
  const publishableKey = getPublishableKey();
  if (!url || !publishableKey) return json(503, { error: "Configuration Supabase serveur incomplète." }, headers);

  const client = createClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: auth, error: authError } = await client.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: "Session invalide. Reconnecte-toi." }, headers);

  const { data: profile, error: profileError } = await client.from("profiles")
    .select("role").eq("id", auth.user.id).maybeSingle();
  if (profileError) return json(503, { error: "Vérification des droits impossible." }, headers);
  if (profile?.role !== "OWNER") return json(403, { error: "Accès réservé au compte OWNER." }, headers);

  let body: { action?: string; message?: string };
  try { body = await request.json(); } catch { return json(400, { error: "JSON invalide." }, headers); }
  if (body.action !== "inventory" && body.action !== "ask") {
    return json(400, { error: "Action inconnue. Utilise inventory ou ask." }, headers);
  }

  const inventory = SECRET_INVENTORY.map(item => ({
    id: item.id,
    label: item.label,
    group: item.group,
    required: item.required,
    kind: item.kind,
    configured: item.id === "supabase-publishable"
      ? Boolean(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")?.trim() || Deno.env.get("SUPABASE_ANON_KEY")?.trim() || Deno.env.get("SUPABASE_PUBLISHABLE_KEY")?.trim())
      : Boolean(Deno.env.get(item.env)?.trim())
  }));
  const missingRequired = inventory.filter(item => item.required && !item.configured).map(item => item.label);

  if (body.action === "inventory") {
    return json(200, {
      agent: "CASH ZONE — Agent de gestion des accès",
      mode: "audit_read_only",
      checkedAt: new Date().toISOString(),
      inventory,
      missingRequired,
      security: {
        secretValuesReturned: false,
        secretValuesLogged: false,
        automaticRotation: false,
        providerAccessChanges: false
      }
    }, headers);
  }

  if (typeof body.message !== "string" || body.message.trim().length < 2 || body.message.length > 3000) {
    return json(400, { error: "La demande doit contenir entre 2 et 3000 caractères." }, headers);
  }
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  const model = Deno.env.get("OPENAI_MODEL");
  if (!apiKey || !model) return json(503, { error: "Agent IA indisponible : configuration OpenAI serveur manquante." }, headers);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 900,
        instructions: [
          "Tu es l'agent technique de gestion des intégrations et des accès de CASH ZONE. Réponds en français.",
          "Tu aides uniquement le compte OWNER à inventorier et configurer les intégrations.",
          "Tu ne reçois jamais les valeurs des clés : tu ne peux voir que leurs noms et leur état configuré/non configuré.",
          "Tu ne demandes jamais de coller une clé, un token, un mot de passe, un code OTP ou un secret dans le chat.",
          "Tu ne prétends jamais pouvoir créer, lire, modifier, révoquer ou faire tourner une clé. Tu n'as aucun outil d'administration des fournisseurs.",
          "Explique que les secrets doivent être créés et renouvelés dans le gestionnaire de secrets du fournisseur concerné (Supabase, Cloudflare ou GitHub Actions), puis seulement leur présence peut être contrôlée ici.",
          "Ne recommande jamais de mettre une clé secrète dans VITE_*, le code React, le dépôt Git, une URL ou les logs.",
          "Les clés publiques Supabase publishable/anon sont distinctes des clés secrètes service_role/sb_secret. Ne jamais exposer ces dernières au navigateur.",
          "Pour tout changement de droits, exige une validation humaine dans le compte du fournisseur et le principe du moindre privilège.",
          "État non secret des intégrations : " + JSON.stringify(inventory),
          "Variables obligatoires absentes : " + (missingRequired.join(", ") || "aucune")
        ].join("\n"),
        input: body.message.trim()
      })
    });
    if (!response.ok) return json(response.status === 429 ? 429 : 502, { error: "Le service IA est momentanément indisponible." }, headers);
    const result = await response.json();
    const answer = (result.output || [])
      .filter((entry: { type?: string }) => entry.type === "message")
      .flatMap((entry: { content?: Array<{ type?: string; text?: string }> }) => entry.content || [])
      .filter((entry: { type?: string }) => entry.type === "output_text")
      .map((entry: { text?: string }) => entry.text || "").join("\n").trim();
    if (!answer) return json(502, { error: "L'agent n'a pas produit de réponse exploitable." }, headers);
    return json(200, { text: answer, mode: "read_only", checkedAt: new Date().toISOString() }, headers);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return json(504, { error: "Délai de réponse dépassé." }, headers);
    console.error("Integration agent request failed.");
    return json(502, { error: "Impossible de joindre le service IA." }, headers);
  } finally {
    clearTimeout(timeout);
  }
});
