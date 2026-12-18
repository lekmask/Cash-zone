import { createClient } from "npm:@supabase/supabase-js@2";
import { generateFreeAI } from "../_shared/ai-provider.js";
import { hasAal2 } from "../_shared/owner-mfa.ts";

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

  const authorization = request.headers.get("Authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) {
    return jsonResponse(401, { error: "Connecte-toi au compte autorisé." });
  }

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
        ? Boolean(Deno.env.get("OLLAMA_BASE_URL") && Deno.env.get("OLLAMA_ALLOWED_HOST") && Deno.env.get("OLLAMA_CF_ACCESS_CLIENT_ID") && Deno.env.get("OLLAMA_CF_ACCESS_CLIENT_SECRET"))
        : false;
  const missingConfig = [
    !supabaseUrl && "SUPABASE_URL",
    !supabaseKey && "SUPABASE_PUBLISHABLE_KEYS (or legacy anon/publishable key)",
    !aiProvider && "AI_PROVIDER",
    !providerCredentialsReady && "configuration sécurisée du fournisseur IA",
    !aiModel && "AI_MODEL"
  ].filter(Boolean);
  if (!supabaseUrl || !supabaseKey || !aiProvider || !providerCredentialsReady || !aiModel) {
    console.error("Private chat configuration missing.", missingConfig);
    return jsonResponse(503, {
      code: "PRIVATE_CHAT_CONFIG_MISSING",
      error: "L’assistant privé n’est pas encore configuré côté serveur.",
      missing: missingConfig
    });
  }
  const allowedGroqModels = new Set(["openai/gpt-oss-120b", "openai/gpt-oss-20b", "llama-3.3-70b-versatile"]);
  const invalidFreeProvider = !["groq", "openrouter", "cloudflare", "ollama"].includes(aiProvider)
    || (aiProvider === "openrouter" && !aiModel.endsWith(":free"))
    || (aiProvider === "groq" && (!allowedGroqModels.has(aiModel) || Deno.env.get("AI_ZERO_SPEND_CONFIRMED") !== "true"));
  if (invalidFreeProvider) {
    return jsonResponse(503, { code: "PRIVATE_CHAT_FREE_PROVIDER_BLOCKED", error: "Le fournisseur ou le modèle n’est pas autorisé en mode zéro dépense." });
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
  if (!hasAal2(token)) {
    return jsonResponse(403, { code: "OWNER_MFA_REQUIRED", error: "Une session OWNER avec MFA AAL2 est nécessaire." });
  }

  let messages: unknown;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
    messages = body.messages;
  } catch {
    return jsonResponse(400, { error: "Requête JSON invalide." });
  }

  const conversationId = typeof body.conversation_id === "string" ? body.conversation_id : "";
  const requestId = typeof body.request_id === "string" ? body.request_id : "";
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidPattern.test(conversationId) || !uuidPattern.test(requestId)) {
    return jsonResponse(400, { error: "Identifiant de conversation invalide." });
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
  const latestUserMessage = messages[messages.length - 1];
  if (totalCharacters > 7000 || latestUserMessage.role !== "user") {
    return jsonResponse(400, { error: "La conversation dépasse la limite ou ne contient pas de nouvelle question." });
  }

  const { data: conversationRecord, error: conversationError } = await userClient
    .from("assistant_conversations")
    .select("id, assistant_scope")
    .eq("id", conversationId)
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (conversationError || conversationRecord?.assistant_scope !== "owner") {
    return jsonResponse(403, { error: "Cette conversation OWNER n’est pas accessible." });
  }
  const { data: storedHistory, error: historyError } = await userClient
    .from("assistant_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (historyError) return jsonResponse(503, { error: "Impossible de charger l’historique de la conversation." });
  const conversationForAI = [
    ...(storedHistory || []).reverse().map(message => ({ role: message.role, content: message.content })),
    { role: "user", content: latestUserMessage.content }
  ];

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
    const aiResult = await generateFreeAI({
      instructions: [
        "Tu es l’assistant conversationnel privé de Cash Zone et tu réponds principalement en français.",
        "Sois chaleureux, clair et concis; réponds à la demande sans prétendre être humain.",
        "Tu n’as pas accès aux données du compte, aux fichiers de l’application ni aux actions de production.",
        "Ne prétends jamais avoir modifié, déployé ou vérifié quelque chose que tu n’as pas réellement fait.",
        "Ne demande jamais de mot de passe, clé API, code de connexion, donnée bancaire ou autre secret.",
        "Ne promets aucun gain et n’encourage pas les paris ou le jeu d’argent.",
        "Pour les sujets d’actualité, précise si l’information peut nécessiter une vérification."
      ].join(" "),
      input: conversationForAI,
      maxOutputTokens: 900,
      authToken: token,
      signal: controller.signal
    });
    const text = aiResult.text;

    if (!text) {
      return jsonResponse(502, { error: "L’assistant n’a pas renvoyé de réponse exploitable." });
    }

    const { error: persistError } = await userClient.rpc("append_assistant_messages", {
      p_conversation_id: conversationId,
      p_request_id: requestId,
      p_user_content: latestUserMessage.content,
      p_assistant_content: text
    });
    if (persistError) {
      console.error("Private chat history persistence failed.", persistError);
      return jsonResponse(503, { error: "La réponse est prête, mais son enregistrement sécurisé a échoué. Réessaie." });
    }

    let archiveStatus = "pending";
    try {
      const archiveResponse = await fetch(`${supabaseUrl}/functions/v1/ai-memory`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: supabaseKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          action: "archive_conversation",
          agent_key: "owner-control-agent",
          conversation_id: conversationId
        }),
        signal: AbortSignal.timeout(10000)
      });
      const archiveResult = await archiveResponse.json().catch(() => ({}));
      archiveStatus = archiveResponse.ok && archiveResult?.ok === true ? "archived" : "pending";
      if (archiveStatus !== "archived") console.warn("OWNER conversation archive remains pending; chat history is retained in Supabase.");
    } catch {
      console.warn("OWNER conversation archive attempt failed; chat history is retained in Supabase.");
    }

    return jsonResponse(200, { text, conversation_id: conversationId, request_id: requestId, archive_status: archiveStatus });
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
