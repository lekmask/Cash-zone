import { createClient } from "npm:@supabase/supabase-js@2";
import { generateFreeAI } from "../_shared/ai-provider.js";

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

const getSupabasePublishableKey = () => {
  const keysJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keysJson) {
    try {
      const keys = JSON.parse(keysJson) as Record<string, unknown>;
      if (typeof keys.default === "string" && keys.default.trim()) return keys.default;
      const firstKey = Object.values(keys).find((value): value is string =>
        typeof value === "string" && Boolean(value.trim())
      );
      if (firstKey) return firstKey;
    } catch {
      console.error("Supabase publishable key map is invalid JSON.");
    }
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
};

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
  const corsHeaders = getCorsHeaders(origin);
  const respond = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });

  if (origin && !ALLOWED_ORIGINS.has(origin)) return respond(403, { error: "Origine non autorisée." });
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return respond(405, { error: "Méthode non autorisée." });

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return respond(401, { error: "Connecte-toi pour utiliser l’assistant." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseKey = getSupabasePublishableKey();
  const aiProvider = Deno.env.get("AI_PROVIDER");
  const aiApiKey = Deno.env.get("AI_API_KEY");
  const aiModel = Deno.env.get("AI_MODEL");
  const providerCredentialsReady = ["groq", "openrouter"].includes(aiProvider || "")
    ? Boolean(aiApiKey)
    : aiProvider === "cloudflare"
      ? Boolean(Deno.env.get("AI_CLOUDFLARE_URL") && Deno.env.get("AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED") === "true")
      : aiProvider === "ollama"
        ? Boolean(Deno.env.get("OLLAMA_BASE_URL") && Deno.env.get("OLLAMA_ALLOWED_HOST") &&
          Deno.env.get("OLLAMA_CF_ACCESS_CLIENT_ID") && Deno.env.get("OLLAMA_CF_ACCESS_CLIENT_SECRET"))
        : false;

  if (!supabaseUrl || !supabaseKey || !aiProvider || !providerCredentialsReady || !aiModel) {
    return respond(503, {
      code: "USER_ASSISTANT_NOT_CONFIGURED",
      error: "L’assistant utilisateur attend la configuration sécurisée du fournisseur IA côté serveur."
    });
  }

  const allowedGroqModels = new Set(["openai/gpt-oss-120b", "openai/gpt-oss-20b", "llama-3.3-70b-versatile"]);
  if (!["groq", "openrouter", "cloudflare", "ollama"].includes(aiProvider) ||
      (aiProvider === "openrouter" && !aiModel.endsWith(":free")) ||
      (aiProvider === "groq" && (!allowedGroqModels.has(aiModel) || Deno.env.get("AI_ZERO_SPEND_CONFIRMED") !== "true"))) {
    return respond(503, { code: "USER_ASSISTANT_PROVIDER_BLOCKED", error: "Le modèle configuré n’est pas autorisé par la politique zéro dépense." });
  }

  const authClient = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return respond(401, { error: "Session expirée. Reconnecte-toi." });

  const userClient = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: profile, error: profileError } = await userClient
    .from("profiles")
    .select("role")
    .eq("id", authData.user.id)
    .maybeSingle();

  if (profileError) return respond(503, { error: "Impossible de vérifier les droits du compte." });
  if (profile?.role !== "USER") return respond(403, { error: "Cette route est réservée aux comptes utilisateur." });

  let messages: unknown;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
    messages = body.messages;
  } catch {
    return respond(400, { error: "Requête JSON invalide." });
  }

  const conversationId = typeof body.conversation_id === "string" ? body.conversation_id : "";
  const requestId = typeof body.request_id === "string" ? body.request_id : "";
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidPattern.test(conversationId) || !uuidPattern.test(requestId)) {
    return respond(400, { error: "Identifiant de conversation invalide." });
  }
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 12 ||
      !messages.every(isChatMessage) ||
      messages.reduce((sum, item) => sum + item.content.length, 0) > 7000 ||
      messages[messages.length - 1]?.role !== "user") {
    return respond(400, { error: "Conversation invalide ou trop volumineuse." });
  }
  const latestUserMessage = messages[messages.length - 1];
  const { data: conversationRecord, error: conversationError } = await userClient
    .from("assistant_conversations")
    .select("id, assistant_scope")
    .eq("id", conversationId)
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (conversationError || conversationRecord?.assistant_scope !== "user") {
    return respond(403, { error: "Cette conversation utilisateur n’est pas accessible." });
  }
  const { data: storedHistory, error: historyError } = await userClient
    .from("assistant_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (historyError) return respond(503, { error: "Impossible de charger l’historique de la conversation." });
  const conversationForAI = [
    ...(storedHistory || []).reverse().map(message => ({ role: message.role, content: message.content })),
    { role: "user", content: latestUserMessage.content }
  ];

  const { data: quotaAvailable, error: quotaError } = await userClient.rpc("consume_user_assistant_quota");
  if (quotaError) return respond(503, { error: "Le quota de l’assistant n’est pas disponible." });
  if (quotaAvailable !== true) return respond(429, { error: "Limite atteinte : 15 messages par jour." });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const result = await generateFreeAI({
      instructions: [
        "Tu es l’assistant d’aide de CASH ZONE. Réponds principalement en français, avec des explications simples et utiles.",
        "Tu aides à comprendre l’application, les missions, les portefeuilles, les retraits et les règles de sécurité.",
        "Tu n’as accès ni au compte, ni aux soldes, ni aux données privées, ni aux actions de production.",
        "Ne prétends jamais effectuer un paiement, modifier un compte, vérifier un retrait ou changer un solde.",
        "Ne promets aucun gain et n’encourage pas le jeu d’argent. Les points gratuits ne sont pas de l’argent.",
        "N’invente pas les partenaires, les délais de paiement, les taux ou les règles qui ne sont pas fournis.",
        "Ne demande jamais de mot de passe, code Telegram, clé API, donnée bancaire ou autre secret."
      ].join(" "),
      input: conversationForAI,
      maxOutputTokens: 700,
      signal: controller.signal,
      authToken: token
    });
    const { error: persistError } = await userClient.rpc("append_assistant_messages", {
      p_conversation_id: conversationId,
      p_request_id: requestId,
      p_user_content: latestUserMessage.content,
      p_assistant_content: result.text
    });
    if (persistError) {
      console.error("User assistant history persistence failed.", persistError);
      return respond(503, { error: "La réponse est prête, mais son enregistrement sécurisé a échoué. Réessaie." });
    }

    return respond(200, { text: result.text, conversation_id: conversationId, request_id: requestId });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return respond(504, { error: "La réponse a dépassé le délai autorisé. Réessaie." });
    }
    console.error("User assistant failed.", error);
    return respond(502, { error: "L’assistant IA est temporairement indisponible." });
  } finally {
    clearTimeout(timeout);
  }
});
