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

const configuredOrigins = (Deno.env.get("PREDICTION_AGENT_ALLOWED_ORIGINS") || "")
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
  "Vary": "Origin",
  "Cache-Control": "no-store"
});

const jsonResponse = (status: number, body: Record<string, unknown>, origin: string | null) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" }
  });

const allowedDomains = new Set(["Sport", "Finance", "Culture", "Tech"]);

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  if (origin && !allowedOrigins.has(origin)) {
    return jsonResponse(403, { error: "Origine non autorisée." }, origin);
  }
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (request.method !== "POST") {
    return jsonResponse(405, { error: "Méthode non autorisée." }, origin);
  }
  if (!(request.headers.get("Content-Type") || "").toLowerCase().includes("application/json")) {
    return jsonResponse(415, { error: "Content-Type application/json requis." }, origin);
  }

  const apiKey = Deno.env.get("OPENAI_API_KEY");
  const model = Deno.env.get("OPENAI_MODEL");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseKey = getSupabasePublishableKey();
  const missingConfig = [
    !apiKey && "OPENAI_API_KEY",
    !model && "OPENAI_MODEL",
    !supabaseUrl && "SUPABASE_URL",
    !supabaseKey && "SUPABASE_PUBLISHABLE_KEYS (or legacy anon/publishable key)"
  ].filter(Boolean);
  if (!apiKey || !model || !supabaseUrl || !supabaseKey) {
    console.error("Prediction agent configuration missing.", missingConfig);
    return jsonResponse(503, {
      code: "PREDICTION_AGENT_CONFIG_MISSING",
      error: "L’agent IA n’est pas encore configuré côté serveur.",
      missing: missingConfig
    }, origin);
  }

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) {
    return jsonResponse(401, { error: "Connecte-toi pour demander une analyse." }, origin);
  }

  let body: unknown;
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 4096) {
      return jsonResponse(413, { error: "Requête trop volumineuse." }, origin);
    }
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse(400, { error: "Requête JSON invalide." }, origin);
  }

  const domain = body && typeof body === "object" ? (body as Record<string, unknown>).domain : undefined;
  const question = body && typeof body === "object" ? (body as Record<string, unknown>).question : undefined;
  if (typeof domain !== "string" || !allowedDomains.has(domain)) {
    return jsonResponse(400, { error: "Domaine d’analyse invalide." }, origin);
  }
  if (typeof question !== "string" || question.trim().length < 8 || question.length > 600) {
    return jsonResponse(400, { error: "La question doit contenir entre 8 et 600 caractères." }, origin);
  }

  const userClient = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: "Bearer " + token } }
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !authData.user) {
    return jsonResponse(401, { error: "La session n’est plus valide. Reconnecte-toi." }, origin);
  }

  const { data: quotaAvailable, error: quotaError } = await userClient.rpc("consume_prediction_agent_quota");
  if (quotaError) {
    console.error("Prediction usage quota check failed.", quotaError);
    return jsonResponse(503, {
      error: "La limite quotidienne de l’agent n’est pas prête. Applique les migrations Supabase."
    }, origin);
  }
  if (quotaAvailable !== true) {
    return jsonResponse(429, { error: "Limite atteinte : 10 analyses par jour et par compte." }, origin);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55_000);
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + apiKey,
        "Content-Type": "application/json"
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        tools: [{ type: "web_search", search_context_size: "medium" }],
        include: ["web_search_call.action.sources"],
        max_output_tokens: 1200,
        store: false,
        instructions: [
          "Tu es un assistant d'analyse qui travaille en français.",
          "Utilise la recherche web pour toute information actuelle et cite tes sources.",
          "Distingue les faits sourcés des hypothèses et des inférences.",
          "Indique les dates, les désaccords et les limites des sources quand disponibles.",
          "Ne prétends jamais avoir consulté toutes les sources du monde.",
          "Ne fabrique ni faits, ni sources, ni statistiques, ni probabilités.",
          "Si les données sont insuffisantes ou contradictoires, dis-le et ne donne pas de pronostic chiffré.",
          "N'annonce jamais un résultat comme certain ou garanti.",
          "Pour la finance, ne donne pas de conseil d'achat ou de vente.",
          "N'encourage pas les paris, le jeu d'argent, les dépôts ou les gains garantis.",
          "Présente une analyse informative et concise pour le domaine demandé."
        ].join(" "),
        input: "Domaine: " + domain + "\nQuestion: " + question.trim()
      })
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error("OpenAI Responses API request failed.", response.status, errorBody.slice(0, 500));
      return jsonResponse(response.status === 429 ? 429 : 502, {
        error: response.status === 429
          ? "L’agent IA a atteint sa limite de requêtes. Réessaie plus tard."
          : "Le fournisseur IA n’a pas pu traiter la demande."
      }, origin);
    }

    const result = await response.json();
    const outputText = (result.output || [])
      .filter((item: { type?: string }) => item.type === "message")
      .flatMap((item: { content?: Array<{ type?: string; text?: string }> }) => item.content || [])
      .filter((content: { type?: string }) => content.type === "output_text")
      .map((content: { text?: string }) => content.text || "")
      .join("\n")
      .trim();
    const text = outputText || (typeof result.output_text === "string" ? result.output_text.trim() : "");
    if (!text) {
      console.error("OpenAI Responses API returned no output text.");
      return jsonResponse(502, { error: "L’agent IA n’a pas fourni d’analyse exploitable." }, origin);
    }

    const citations = (result.output || [])
      .flatMap((item: { type?: string; content?: Array<{ annotations?: Array<Record<string, unknown>> }> }) =>
        item.type === "message"
          ? (item.content || []).flatMap(content => content.annotations || [])
          : []
      )
      .filter((annotation: Record<string, unknown>) =>
        annotation.type === "url_citation" &&
        typeof annotation.url === "string" &&
        annotation.url.startsWith("https://")
      )
      .map((annotation: Record<string, unknown>) => ({
        title: typeof annotation.title === "string" ? annotation.title : "",
        url: annotation.url as string
      }))
      .filter((citation: { url: string }, index: number, all: Array<{ url: string }>) =>
        all.findIndex(item => item.url === citation.url) === index
      );

    if (citations.length === 0) {
      return jsonResponse(502, {
        error: "Aucune source web vérifiable n’a été renvoyée. L’analyse n’est pas affichée."
      }, origin);
    }

    return jsonResponse(200, {
      text,
      citations,
      createdAt: new Date().toISOString()
    }, origin);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return jsonResponse(504, { error: "La recherche a dépassé le délai autorisé. Réessaie." }, origin);
    }
    console.error("Prediction agent request failed.", error);
    return jsonResponse(502, { error: "Impossible de joindre le fournisseur IA." }, origin);
  } finally {
    clearTimeout(timeout);
  }
});
