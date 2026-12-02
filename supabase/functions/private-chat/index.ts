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

const hasFreshAal2 = (jwt: string): boolean => {
  try {
    const part = jwt.split(".")[1];
    if (!part) return false;
    const payload = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")));
    const now = Math.floor(Date.now() / 1000);
    const recentTotp = Array.isArray(payload.amr) && payload.amr.some((item: { method?: unknown; timestamp?: unknown }) =>
      item.method === "totp" && typeof item.timestamp === "number" &&
      Number.isFinite(item.timestamp) && item.timestamp <= now + 30 && now - item.timestamp <= 300
    );
    return payload.aal === "aal2" && recentTotp;
  } catch {
    return false;
  }
};

const configuredOrigins = (Deno.env.get("PRIVATE_CHAT_ALLOWED_ORIGINS") || "")
  .split(",").map(value => value.trim()).filter(Boolean);
const allowedOrigins = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  "https://cash-zone-krs93bangbang-8237.vercel.app",
  ...configuredOrigins
]);
const corsHeaders = (origin: string | null) => ({
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});

const isChatMessage = (value: unknown): value is { role: "user" | "assistant"; content: string } =>
  typeof value === "object" &&
  value !== null &&
  "role" in value &&
  (value.role === "user" || value.role === "assistant") &&
  "content" in value &&
  typeof value.content === "string" &&
  Boolean(value.content.trim()) &&
  value.content.length <= 1600;

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const responseHeaders = corsHeaders(origin);
  const jsonResponse = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...responseHeaders, "Content-Type": "application/json" }
    });
  if (origin && !allowedOrigins.has(origin)) {
    return new Response(JSON.stringify({ error: "Origine non autorisée." }), {
      status: 403,
      headers: { ...responseHeaders, "Content-Type": "application/json" }
    });
  }
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: responseHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse(405, { error: "Méthode non autorisée." });
  }

  const authorization = request.headers.get("Authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) {
    return jsonResponse(401, { error: "Connecte-toi au compte autorisé." });
  }

  if (!hasFreshAal2(token)) {
    return jsonResponse(401, { code: "FRESH_MFA_REQUIRED", error: "Une vérification MFA récente est requise pour l’assistant OWNER." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseKey = getSupabasePublishableKey();
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  const model = Deno.env.get("OPENAI_MODEL");
  const missingConfig = [
    !supabaseUrl && "SUPABASE_URL",
    !supabaseKey && "SUPABASE_PUBLISHABLE_KEYS (or legacy anon/publishable key)",
    !apiKey && "OPENAI_API_KEY",
    !model && "OPENAI_MODEL"
  ].filter(Boolean);
  if (!supabaseUrl || !supabaseKey || !apiKey || !model) {
    console.error("Private chat configuration missing.", missingConfig);
    return jsonResponse(503, {
      code: "PRIVATE_CHAT_CONFIG_MISSING",
      error: "L’assistant privé n’est pas encore configuré côté serveur.",
      missing: missingConfig
    });
  }

  const authClient = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) {
    return jsonResponse(401, { error: "La session n’est plus valide. Reconnecte-toi." });
  }
  const userClient = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: profile, error: profileError } = await userClient
    .from("profiles")
    .select("role")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (profileError) {
    console.error("Private chat role check failed.", profileError);
    return jsonResponse(503, { error: "Impossible de vérifier les droits du compte." });
  }
  if (profile?.role !== "OWNER") {
    return jsonResponse(403, { error: "Cet assistant est réservé au compte OWNER." });
  }

  let messages: unknown;
  try {
    const body = await request.json();
    messages = body?.messages;
  } catch {
    return jsonResponse(400, { error: "Requête JSON invalide." });
  }

  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 12) {
    return jsonResponse(400, { error: "La conversation est invalide ou trop longue." });
  }
  let totalCharacters = 0;
  for (const message of messages) {
    if (!isChatMessage(message)) {
      return jsonResponse(400, { error: "Un message est invalide ou dépasse la limite autorisée." });
    }
    totalCharacters += message.content.length;
  }
  if (totalCharacters > 7000 || messages[messages.length - 1].role !== "user") {
    return jsonResponse(400, { error: "La conversation dépasse la limite ou ne contient pas de nouvelle question." });
  }

  const { data: quotaAvailable, error: quotaError } = await userClient.rpc("consume_private_chat_quota");
  if (quotaError) {
    console.error("Private chat quota check failed.", quotaError);
    return jsonResponse(503, { error: "La limite quotidienne de l’assistant n’est pas prête. Applique les migrations Supabase." });
  }
  if (quotaAvailable !== true) {
    return jsonResponse(429, { error: "Limite atteinte : 30 messages par jour pour ce compte." });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 900,
        instructions: [
          "Tu es le chatbot central OWNER de CASH ZONE. Tu réponds en français, avec un ton professionnel, clair et orienté administration.",
          "Tu aides le propriétaire à superviser l’application, diagnostiquer les intégrations et utiliser les espaces d’administration.",
          "Tu ne disposes pas encore d’outils serveur d’exécution généraux : ne prétends jamais avoir modifié une donnée, un rôle, un portefeuille, un retrait, un déploiement ou une configuration.",
          "Pour ouvrir le gestionnaire de clés, demande au propriétaire d’écrire : « ouvre le gestionnaire de clés ». L’interface ouvrira l’espace protégé et celui-ci imposera une vérification MFA avant toute opération.",
          "Pour ouvrir la console d’administration, demande au propriétaire d’écrire : « ouvre la console OWNER ».",
          "Les valeurs des secrets ne doivent jamais être demandées, affichées, copiées dans la conversation ou envoyées à OpenAI. Le gestionnaire de clés est séparé du contexte IA et ne renvoie que les noms et états de configuration.",
          "Distingue toujours les outils réellement disponibles des fonctions prévues et des actions qui nécessitent une validation humaine.",
          "Ne prétends jamais avoir modifié, déployé ou vérifié quelque chose que tu n’as pas réellement fait.",
          "Ne demande jamais de mot de passe, clé API, code de connexion, donnée bancaire ou autre secret.",
          "Ne promets aucun gain et n’encourage pas les paris ou le jeu d’argent.",
          "Pour les sujets d’actualité, précise si l’information peut nécessiter une vérification."
        ].join(" "),
        input: messages.map(message => ({
          role: message.role,
          content: message.content
        }))
      })
    });

    if (!response.ok) {
      console.error("Private chat OpenAI request failed.", response.status);
      return jsonResponse(response.status === 429 ? 429 : 502, {
        error: response.status === 429
          ? "Le service IA est momentanément limité. Réessaie plus tard."
          : "Le service IA n’a pas pu générer une réponse."
      });
    }

    const result = await response.json();
    const text = (result.output || [])
      .filter((item: { type?: string }) => item.type === "message")
      .flatMap((item: { content?: Array<{ type?: string; text?: string }> }) => item.content || [])
      .filter((content: { type?: string }) => content.type === "output_text")
      .map((content: { text?: string }) => content.text || "")
      .join("\n")
      .trim();

    if (!text) {
      return jsonResponse(502, { error: "L’assistant n’a pas renvoyé de réponse exploitable." });
    }

    return jsonResponse(200, { text });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return jsonResponse(504, { error: "La réponse a dépassé le délai autorisé. Réessaie." });
    }
    console.error("Private chat request failed.", error);
    return jsonResponse(502, { error: "Impossible de joindre le service IA." });
  } finally {
    clearTimeout(timeout);
  }
});
