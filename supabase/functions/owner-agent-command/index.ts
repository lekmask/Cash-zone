import { createClient } from "npm:@supabase/supabase-js@2";
import { hasRecentAal2 } from "../_shared/owner-mfa.ts";
import { resolveOwnerAccountId } from "../_shared/owner-account.ts";
import { requireAgentPermission } from "../_shared/ai-permissions.ts";

type Json = Record<string, unknown>;
const CATEGORIES = new Set(["CONTENU", "APPARENCE", "ERREUR", "FONCTIONNALITE", "GENERAL"]);
const SOURCE_DEVICES = new Set(["iphone-se", "iphone-13", "unknown"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const publishableKey = () => {
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (raw) {
    try {
      const keys = JSON.parse(raw);
      if (typeof keys.default === "string") return keys.default;
    } catch { console.error("Publishable key map is invalid."); }
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
};
const allowedOrigins = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  ...(Deno.env.get("OWNER_AGENT_ALLOWED_ORIGINS") || "").split(",").map(x => x.trim()).filter(Boolean)
]);
const cors = (origin: string | null) => ({
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});
const response = (status: number, body: Json, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  if (origin && !allowedOrigins.has(origin)) return response(403, { error: "Origine non autorisée." }, headers);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return response(405, { error: "Méthode non autorisée." }, headers);

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const url = Deno.env.get("SUPABASE_URL");
  const anon = publishableKey();
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!token || !url || !anon || !serviceKey) return response(503, { error: "Passerelle OWNER indisponible." }, headers);

  let body: any;
  try {
    const raw = await request.text();
    if (raw.length > 12000) return response(413, { error: "Ordre trop volumineux." }, headers);
    body = JSON.parse(raw);
  } catch { return response(400, { error: "JSON invalide." }, headers); }

  const user = createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: auth, error: authError } = await user.auth.getUser(token);
  if (authError || !auth.user) return response(401, { error: "Session invalide." }, headers);
  const { data: profile, error: profileError } = await user.from("profiles")
    .select("role").eq("id", auth.user.id).maybeSingle();
  if (profileError) return response(503, { error: "Contrôle OWNER indisponible." }, headers);
  if (profile?.role !== "OWNER") return response(403, { error: "Accès réservé à OWNER." }, headers);
  if (!hasRecentAal2(token)) return response(403, {
    code: "OWNER_MFA_REQUIRED", error: "Une session OWNER AAL2 récente est requise."
  }, headers);

  const ownerId = await resolveOwnerAccountId(user);
  if (!ownerId) return response(403, { error: "Compte OWNER partagé indisponible." }, headers);
  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  if (body?.action === "chat_initialize" || body?.action === "chat_history") {
    try {
      await requireAgentPermission(admin, ownerId, "owner-control-agent", "models.select");
    } catch (permissionError) {
      const denied = permissionError instanceof Error && permissionError.message === "AGENT_PERMISSION_DENIED";
      return response(denied ? 403 : 503, {
        error: denied ? "Le Contremaître n'a pas la permission requise." : "Le contrôle des permissions du Contremaître est indisponible."
      }, headers);
    }
    let conversationId = "";
    if (body.action === "chat_initialize") {
      const { data, error } = await user.rpc("get_or_create_assistant_conversation", { p_scope: "foreman" });
      if (error || typeof data !== "string" || !UUID.test(data)) {
        return response(503, { error: "Initialisation du canal du Contremaître indisponible." }, headers);
      }
      conversationId = data;
    } else {
      conversationId = typeof body.conversation_id === "string" ? body.conversation_id : "";
      if (!UUID.test(conversationId)) return response(400, { error: "Identifiant de conversation invalide." }, headers);
      const { data: conversation, error: conversationError } = await user.from("assistant_conversations")
        .select("id,assistant_scope").eq("id", conversationId)
        .eq("user_id", auth.user.id).maybeSingle();
      if (conversationError) return response(503, { error: "Vérification de la conversation indisponible." }, headers);
      if (!conversation?.id || conversation.assistant_scope !== "foreman") {
        return response(403, { error: "Cette discussion du Contremaître n'est pas accessible." }, headers);
      }
    }
    const { data: messages, error: historyError } = await user.from("assistant_messages")
      .select("id,request_id,role,content,created_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
      .limit(100);
    if (historyError) return response(503, { error: "Historique du Contremaître indisponible." }, headers);
    return response(200, {
      ok: true,
      conversation_id: conversationId,
      items: (messages || []).map(message => ({
        id: message.id, request_id: message.request_id, role: message.role,
        text: message.content, created_at: message.created_at
      }))
    }, headers);
  }

  if (body?.action === "submit") {
    const requestId = typeof body.request_id === "string" ? body.request_id : "";
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    const category = typeof body.category === "string" ? body.category.toUpperCase() : "";
    // Client-declared device label is audit metadata only, never authentication or authorization.
    const device = typeof body.source_device === "string" && SOURCE_DEVICES.has(body.source_device)
      ? body.source_device : "unknown";
    const agentKey = typeof body.agent_key === "string" ? body.agent_key : "owner-control-agent";
    if (!UUID.test(requestId) || title.length < 2 || title.length > 160
      || prompt.length < 5 || prompt.length > 5000 || !CATEGORIES.has(category)
      || agentKey !== "owner-control-agent") {
      return response(400, { error: "Ordre invalide ou champs hors limites." }, headers);
    }
    try {
      await requireAgentPermission(admin, ownerId, "owner-control-agent", "models.select");
    } catch (permissionError) {
      const denied = permissionError instanceof Error && permissionError.message === "AGENT_PERMISSION_DENIED";
      return response(denied ? 403 : 503, {
        error: denied
          ? "Le Contremaître n'a pas la permission requise."
          : "Le contrôle des permissions du Contremaître est indisponible."
      }, headers);
    }

    const { data, error } = await admin.rpc("owner_agent_owner_submit_task", {
      p_owner_id: ownerId,
      p_actor_user_id: auth.user.id,
      p_request_id: requestId,
      p_title: title,
      p_prompt: prompt,
      p_category: category,
      p_agent_key: agentKey,
      p_source_device: device
    });
    if (error) {
      if (error.code === "22023") return response(400, { error: "Ordre invalide ou transition non autorisée." }, headers);
      if (error.code === "42501") return response(403, { error: "Ordre non autorisé." }, headers);
      console.error("OWNER task submission failed.", error.code || "unknown");
      return response(503, { error: "La tâche et son journal n'ont pas pu être enregistrés." }, headers);
    }
    const task = Array.isArray(data) ? data[0] : data;
    if (!task?.id) return response(503, { error: "La passerelle n'a pas confirmé l'enregistrement de la tâche." }, headers);
    return response(202, {
      accepted: true,
      task,
      request_id: requestId,
      source_device: device,
      deduplicated: task.deduplicated === true
    }, headers);
  }

  if (body?.action === "preview_bridge_messages" || body?.action === "bridge_messages") {
    try {
      await requireAgentPermission(admin, ownerId, "owner-control-agent", "models.select");
    } catch (permissionError) {
      const denied = permissionError instanceof Error && permissionError.message === "AGENT_PERMISSION_DENIED";
      return response(denied ? 403 : 503, {
        error: denied ? "Le Contremaître n'a pas la permission requise." : "Le contrôle des permissions du Contremaître est indisponible."
      }, headers);
    }

    const selectedIds = body?.action === "bridge_messages" ? body.message_ids : null;
    if (body?.action === "bridge_messages"
      && (!Array.isArray(selectedIds) || selectedIds.length < 1 || selectedIds.length > 20
        || selectedIds.some((id: unknown) => typeof id !== "string" || !UUID.test(id))
        || new Set(selectedIds).size !== selectedIds.length)) {
      return response(400, { error: "Sélection de messages invalide. Prévisualise à nouveau la file." }, headers);
    }

    let queueQuery = admin.from("owner_agent_messages")
      .select("id,body,metadata,task_id,message_type")
      .eq("owner_id", ownerId)
      .eq("channel_key", "foreman")
      .eq("sender_key", "owner")
      .eq("recipient_key", "owner-control-agent")
      .in("message_type", ["TASK", "MESSAGE"])
      .eq("status", "QUEUED")
      .order("created_at", { ascending: true })
      .limit(20);
    if (body?.action === "bridge_messages") queueQuery = queueQuery.in("id", selectedIds);
    const { data: queued, error: queueError } = await queueQuery;
    if (queueError) return response(503, { error: "La file des anciens messages est indisponible." }, headers);

    const bridgeableMessages = (queued || []).filter(message =>
      message.message_type === "TASK"
      || (message.message_type === "MESSAGE"
        && typeof message.task_id === "string"
        && UUID.test(message.task_id))
    );

    if (body?.action === "preview_bridge_messages") {
      return response(200, {
        ok: true,
        candidate_count: bridgeableMessages.length,
        candidates: bridgeableMessages.map(message => ({
          id: message.id,
          task_id: typeof message.task_id === "string" ? message.task_id : null,
          message_type: message.message_type,
          already_linked: typeof message.task_id === "string" && UUID.test(message.task_id)
        }))
      }, headers);
    }
    if (bridgeableMessages.length !== selectedIds.length) {
      return response(409, { error: "La file a changé depuis la prévisualisation. Aucun message n'a été réconcilié." }, headers);
    }
    const bridged: string[] = [];
    let failed = 0;
    for (const message of bridgeableMessages) {
      let taskId = typeof message.task_id === "string" ? message.task_id : "";
      if (taskId) {
        // Reconcile legacy messages already linked to a task; never create a duplicate task.
        const { data: linkedTask, error: linkedTaskError } = await admin.from("owner_agent_tasks")
          .select("id,agent_id").eq("id", taskId).eq("owner_id", ownerId).maybeSingle();
        if (linkedTaskError || !linkedTask?.id || linkedTask.agent_id !== "owner-control-agent") { failed++; continue; }
      } else {
        const prompt = typeof message.body === "string" ? message.body.trim() : "";
        if (prompt.length < 5 || prompt.length > 5000) { failed++; continue; }
        const { data, error } = await admin.rpc("owner_agent_owner_submit_task", {
          p_owner_id: ownerId,
          p_actor_user_id: auth.user.id,
          p_request_id: message.id,
          p_title: prompt.slice(0, 160),
          p_prompt: prompt,
          p_category: "GENERAL",
          p_agent_key: "owner-control-agent",
          p_source_device: "unknown"
        });
        if (error) {
          console.error("Queued OWNER message bridge failed.", error.code || "unknown");
          failed++;
          continue;
        }
        const task = Array.isArray(data) ? data[0] : data;
        if (!task?.id) { failed++; continue; }
        taskId = task.id;
      }

      // Atomically attach a newly-created task to an unlinked legacy TASK message.
      // Keep the original task_id predicate as an optimistic concurrency guard.
      let updateQuery = admin.from("owner_agent_messages")
        .update({
          task_id: taskId,
          status: "DELIVERED",
          processed_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq("id", message.id)
        .eq("owner_id", ownerId)
        .eq("status", "QUEUED");
      updateQuery = message.task_id
        ? updateQuery.eq("task_id", taskId)
        : updateQuery.is("task_id", null);
      const { data: updated, error: updateError } = await updateQuery
        .select("id")
        .maybeSingle();
      if (updateError) {
        console.error("Queued OWNER message status could not be finalized.", updateError.code || "unknown");
        failed++;
        continue;
      }
      if (updated?.id) {
        bridged.push(taskId);
      } else {
        const { data: existing, error: verifyError } = await admin.from("owner_agent_messages")
          .select("task_id,status")
          .eq("id", message.id)
          .eq("owner_id", ownerId)
          .maybeSingle();
        if (!verifyError && existing?.task_id === taskId && existing?.status === "DELIVERED") bridged.push(taskId);
        else failed++;
      }
    }

    return response(200, {
      ok: true,
      bridged_count: bridged.length,
      failed_count: failed,
      task_ids: bridged
    }, headers);
  }

  if (body?.action === "status" || body?.action === "events") {
    const limit = Math.min(100, Math.max(1, Number(body.limit) || 30));
    const query = admin.from(body.action === "events" ? "owner_agent_task_events" : "owner_agent_tasks")
      .select(body.action === "events"
        ? "id,task_id,request_id,event_type,actor_type,actor_key,source_device,details,created_at"
        : "id,title,prompt,category,status,result,error_code,agent_id,source_device,created_at,updated_at,started_at,completed_at,attempt_count")
      .eq("owner_id", ownerId).order("created_at", { ascending: false }).limit(limit);
    const { data, error } = await query;
    if (error) return response(503, { error: "Le journal OWNER est indisponible." }, headers);
    return response(200, { ok: true, items: data || [], owner_id: ownerId }, headers);
  }
  if (body?.action === "transition") {
    const taskId = typeof body.task_id === "string" ? body.task_id : "";
    const expectedStatus = typeof body.expected_status === "string" ? body.expected_status : "";
    const nextStatus = typeof body.next_status === "string" ? body.next_status : "";
    // Client-declared device label is audit metadata only, never authentication or authorization.
    const device = typeof body.source_device === "string" && SOURCE_DEVICES.has(body.source_device)
      ? body.source_device : "unknown";
    if (!UUID.test(taskId)
      || !((expectedStatus === "REQUESTED" && nextStatus === "CANCELLED")
        || (expectedStatus === "FAILED" && nextStatus === "REQUESTED"))) {
      return response(400, { error: "Transition de tâche invalide." }, headers);
    }
    const { data, error } = await admin.rpc("owner_agent_owner_transition_task", {
      p_owner_id: ownerId,
      p_actor_user_id: auth.user.id,
      p_task_id: taskId,
      p_expected_status: expectedStatus,
      p_next_status: nextStatus,
      p_source_device: device
    });
    if (error) {
      if (error.code === "P0002") return response(404, { error: "Tâche introuvable dans l'espace OWNER." }, headers);
      if (error.code === "40001") return response(409, { error: "Le statut de cette tâche a changé. Actualise la file avant de réessayer." }, headers);
      if (error.code === "42501") return response(403, { error: "Transition non autorisée." }, headers);
      console.error("OWNER task transition failed.", error.code || "unknown");
      return response(503, { error: "La transition n'a pas pu être enregistrée dans le journal sécurisé." }, headers);
    }
    const task = Array.isArray(data) ? data[0] : data;
    if (!task?.id) return response(409, { error: "Aucune transition n'a été effectuée." }, headers);
    return response(200, { ok: true, task }, headers);
  }

  return response(400, { error: "Action inconnue." }, headers);
});
