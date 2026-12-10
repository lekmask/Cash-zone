import { createClient } from "npm:@supabase/supabase-js@2";
import { hasRecentAal2 } from "../_shared/owner-mfa.ts";
import { resolveOwnerAccountId } from "../_shared/owner-account.ts";
import { validateOctopusAppend, validateOctopusLayout, isUuid } from "../_shared/octopus-validation.js";
import { generateFreeAI } from "../_shared/ai-provider.js";
import { requireAgentPermission } from "../_shared/ai-permissions.ts";

const allowedOrigins = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  ...(Deno.env.get("OCTOPUS_ALLOWED_ORIGINS") || "").split(",").map(value => value.trim()).filter(Boolean)
]);
const cors = (origin: string | null) => ({
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});
const reply = (status: number, body: Record<string, unknown>, headers: HeadersInit) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers }
  });

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  if (origin && !allowedOrigins.has(origin)) return reply(403, { error: "Origin not allowed." }, headers);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reply(405, { error: "Method not allowed." }, headers);

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const url = Deno.env.get("SUPABASE_URL");
  const publishable = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!token || !url || !publishable || !serviceKey) return reply(503, { error: "OCTOPUS gateway unavailable." }, headers);

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 16000) return reply(413, { error: "Request too large." }, headers);
    body = JSON.parse(raw);
  } catch {
    return reply(400, { error: "Invalid JSON." }, headers);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return reply(400, { error: "Invalid request body." }, headers);
  }

  const user = createClient(url, publishable, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: auth, error: authError } = await user.auth.getUser(token);
  if (authError || !auth.user) return reply(401, { error: "Invalid session." }, headers);
  const { data: profile, error: profileError } = await user.from("profiles")
    .select("role").eq("id", auth.user.id).maybeSingle();
  if (profileError) return reply(503, { error: "OWNER role check unavailable." }, headers);
  if (profile?.role !== "OWNER") return reply(403, { error: "OWNER access required." }, headers);
  if (!hasRecentAal2(token)) return reply(403, {
    code: "OWNER_MFA_REQUIRED", error: "A recent AAL2 session is required."
  }, headers);

  const ownerAccountId = await resolveOwnerAccountId(user);
  if (!ownerAccountId) return reply(403, { error: "Canonical OWNER workspace unavailable." }, headers);
  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  if (body.action === "get_or_create") {
    const { data, error } = await admin.from("octopus_conversations")
      .upsert({
        owner_user_id: auth.user.id,
        owner_account_id: ownerAccountId,
        identity_key: "octopus_owner",
        title: "OCTOPUS"
      }, { onConflict: "owner_user_id,identity_key", ignoreDuplicates: true })
      .select("id,identity_key,title,created_at,updated_at")
      .maybeSingle();
    if (error) return reply(503, { error: "Conversation initialization failed." }, headers);
    let conversation = data;
    if (!conversation) {
      const existing = await admin.from("octopus_conversations")
        .select("id,identity_key,title,created_at,updated_at")
        .eq("owner_user_id", auth.user.id).eq("identity_key", "octopus_owner").maybeSingle();
      if (existing.error || !existing.data) return reply(503, { error: "Conversation lookup failed." }, headers);
      conversation = existing.data;
    }
    return reply(200, { ok: true, conversation }, headers);
  }

  if (body.action === "history") {
    const conversationId = typeof body.conversation_id === "string" ? body.conversation_id : "";
    const { data: conversation, error: conversationError } = await admin.from("octopus_conversations")
      .select("id").eq("id", conversationId).eq("owner_user_id", auth.user.id).maybeSingle();
    if (conversationError) return reply(503, { error: "Conversation access check failed." }, headers);
    if (!conversation) return reply(404, { error: "Conversation not found." }, headers);
    const { data, error } = await admin.from("octopus_events")
      .select("event_id,conversation_id,surface,event_type,actor_id,source,content,metadata,created_at")
      .eq("conversation_id", conversationId).eq("owner_user_id", auth.user.id)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(200);
    if (error) return reply(503, { error: "Conversation history unavailable." }, headers);
    // Keep the newest 200 events while returning them in chronological order.
    return reply(200, { ok: true, items: (data || []).reverse() }, headers);
  }

  if (body.action === "append_user_message") {
    const checked = validateOctopusAppend(body, auth.user.id);
    if ("code" in checked) return reply(400, { error: checked.code }, headers);
    const message = checked.value;
    const { data: conversation, error: conversationError } = await admin.from("octopus_conversations")
      .select("id").eq("id", message.conversation_id)
      .eq("owner_user_id", auth.user.id).maybeSingle();
    if (conversationError) return reply(503, { error: "Conversation access check failed." }, headers);
    if (!conversation) return reply(404, { error: "Conversation not found." }, headers);
    const { data, error } = await admin.from("octopus_events")
      .upsert({
        ...message,
        owner_user_id: auth.user.id
      }, { onConflict: "owner_user_id,event_id", ignoreDuplicates: true })
      .select("event_id,conversation_id,surface,event_type,actor_id,source,content,metadata,created_at")
      .maybeSingle();
    if (error) return reply(503, { error: "Message could not be saved." }, headers);
    if (data) {
      await admin.from("octopus_conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", message.conversation_id).eq("owner_user_id", auth.user.id);
    }
    return reply(200, { ok: true, inserted: Boolean(data), event: data || null }, headers);
  }

  if (body.action === "layout_get") {
    const { data, error } = await admin.from("octopus_widget_layouts")
      .select("layout,updated_at").eq("owner_user_id", auth.user.id).maybeSingle();
    if (error) return reply(503, { error: "Widget layout unavailable." }, headers);
    return reply(200, {
      ok: true,
      layout: data?.layout || {
        order: ["status", "memory", "agents"],
        visible: { status: true, memory: true, agents: true }
      },
      updated_at: data?.updated_at || null
    }, headers);
  }

  if (body.action === "layout_save") {
    const checkedLayout = validateOctopusLayout(body.layout);
    if ("code" in checkedLayout) return reply(400, { error: checkedLayout.code }, headers);
    const { data, error } = await admin.from("octopus_widget_layouts")
      .upsert({
        owner_user_id: auth.user.id,
        layout: checkedLayout.value,
        updated_at: new Date().toISOString()
      }, { onConflict: "owner_user_id" })
      .select("layout,updated_at").single();
    if (error) return reply(503, { error: "Widget layout could not be saved." }, headers);
    return reply(200, { ok: true, layout: data.layout, updated_at: data.updated_at }, headers);
  }

  if (body.action === "respond") {
    const sourceEventId = typeof body.source_event_id === "string" ? body.source_event_id : "";
    const responseEventId = typeof body.response_event_id === "string" ? body.response_event_id : "";
    const conversationId = typeof body.conversation_id === "string" ? body.conversation_id : "";
    if (!isUuid(sourceEventId) || !isUuid(responseEventId) || !isUuid(conversationId)) {
      return reply(400, { error: "Invalid response identifiers." }, headers);
    }
    const { data: existingResponse, error: existingError } = await admin.from("octopus_events")
      .select("event_id,conversation_id,surface,event_type,actor_id,source,content,metadata,created_at")
      .eq("owner_user_id", auth.user.id).eq("event_id", responseEventId).maybeSingle();
    if (existingError) return reply(503, { error: "Response idempotency check unavailable." }, headers);
    if (existingResponse) {
      if (existingResponse.conversation_id !== conversationId) return reply(409, { error: "Response identifier already used." }, headers);
      return reply(200, { ok: true, reused: true, event: existingResponse }, headers);
    }

    const { data: sourceEvent, error: sourceError } = await admin.from("octopus_events")
      .select("event_id,conversation_id,surface,event_type,content")
      .eq("owner_user_id", auth.user.id).eq("conversation_id", conversationId)
      .eq("event_id", sourceEventId).maybeSingle();
    if (sourceError) return reply(503, { error: "Source message check unavailable." }, headers);
    if (!sourceEvent || sourceEvent.event_type !== "USER_MESSAGE") {
      return reply(404, { error: "Source OWNER message not found." }, headers);
    }
    try {
      await requireAgentPermission(admin, ownerAccountId, "owner-control-agent", "models.select");
    } catch (permissionError) {
      const denied = permissionError instanceof Error && permissionError.message === "AGENT_PERMISSION_DENIED";
      return reply(denied ? 403 : 503, {
        error: denied ? "OCTOPUS model permission is not granted." : "OCTOPUS model permission check unavailable."
      }, headers);
    }

    const { data: recentEvents, error: historyError } = await admin.from("octopus_events")
      .select("event_type,content")
      .eq("owner_user_id", auth.user.id).eq("conversation_id", conversationId)
      .in("event_type", ["USER_MESSAGE", "ASSISTANT_MESSAGE"])
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(20);
    if (historyError) return reply(503, { error: "Conversation context unavailable." }, headers);
    const input = (recentEvents || []).reverse().map(item => ({
      role: item.event_type === "USER_MESSAGE" ? "user" : "assistant",
      content: item.content
    }));
    const instructions = [
      "Tu es OCTOPUS, l'interface conversationnelle centrale de l'OWNER de CASH ZONE.",
      "Réponds en français, directement, clairement et avec des étapes concrètes.",
      "Tu es un assistant de coordination : tu peux analyser et préparer, mais tu ne prétends jamais avoir exécuté une action sans preuve.",
      "Tu ne disposes pas encore d'outils d'exécution dans cette conversation. N'invente aucun résultat de GitHub, Supabase, Blomp, téléphone, fournisseur ou service externe.",
      "Les agents internes restent inactifs par défaut et ne communiquent avec OWNER qu'à travers OCTOPUS.",
      "Aucune dépense, aucun fournisseur payant, aucune modification de production, aucun déploiement, aucune migration distante, aucun secret ni aucune opération financière sans autorisation OWNER explicite.",
      "Si une demande nécessite un outil non connecté, indique-le et propose une préparation sûre. Distingue faits vérifiés, limites et prochaines étapes."
    ].join(" ");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
      const generated = await generateFreeAI({
        instructions,
        input,
        maxOutputTokens: 700,
        signal: controller.signal,
        authToken: token
      });
      const { data: saved, error: saveError } = await admin.from("octopus_events")
        .insert({
          event_id: responseEventId,
          conversation_id: conversationId,
          owner_user_id: auth.user.id,
          surface: sourceEvent.surface,
          event_type: "ASSISTANT_MESSAGE",
          actor_id: "octopus",
          source: "octopus_free_ai_router",
          content: generated.text,
          metadata: {
            responds_to_event_id: sourceEventId,
            provider: generated.provider,
            model: generated.model
          }
        })
        .select("event_id,conversation_id,surface,event_type,actor_id,source,content,metadata,created_at")
        .single();
      if (saveError) return reply(503, { error: "OCTOPUS response could not be saved." }, headers);
      await admin.from("octopus_conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", conversationId).eq("owner_user_id", auth.user.id);
      return reply(200, { ok: true, event: saved, provider: generated.provider, model: generated.model }, headers);
    } catch (generationError) {
      const status = generationError instanceof Error && "status" in generationError
        ? Number((generationError as Error & { status?: number }).status) || 503 : 503;
      const code = generationError instanceof Error && "code" in generationError
        ? String((generationError as Error & { code?: string }).code) : "OCTOPUS_MODEL_UNAVAILABLE";
      return reply(status >= 400 && status < 600 ? status : 503, {
        error: generationError instanceof Error ? generationError.message : "OCTOPUS model unavailable.",
        code
      }, headers);
    } finally {
      clearTimeout(timeout);
    }
  }

  return reply(400, { error: "Unsupported OCTOPUS action." }, headers);
});
