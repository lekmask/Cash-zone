import { createClient } from "npm:@supabase/supabase-js@2";
import { PutObjectCommand, DeleteObjectCommand } from "npm:@aws-sdk/client-s3";
import { hasAal2 } from "../_shared/owner-mfa.ts";
import { requireAgentPermission } from "../_shared/ai-permissions.ts";
import { getAiMemoryPermissionPlan, getAiMemoryReadScopePlan } from "../_shared/ai-memory-permissions.ts";
import { decryptBlompPayload, deleteBlompEncryptedObject, encryptBlompPayload, getBlompEncryptedObjectWithRetry, putBlompEncryptedObject, resolveBlompStorageAccount } from "../_shared/blomp-storage-runtime.ts";
import { normalizeAiMemorySearchQuery } from "../_shared/ai-memory-search.ts";
import { groupConversationArchiveMessages, redactConversationArchiveText } from "../_shared/ai-memory-archive.ts";

const env = (name: string) => Deno.env.get(name) || "";
const origins = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  "https://cash-zone-taupe.vercel.app",
  "https://cash-zone-krs93bangbang-8237.vercel.app",
  ...env("AI_MEMORY_ALLOWED_ORIGINS").split(",").map(value => value.trim()).filter(Boolean)
]);
const cors = (origin: string | null) => ({
  ...(origin && origins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});
const clean = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
const jsonKey = (owner: string, agent: string, id: string) => `owner/${owner}/agents/${agent}/${id}.json`;

Deno.serve(async request => {
  const origin = request.headers.get("Origin"), headers = cors(origin);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { ...headers, "Content-Type": "application/json" }
  });
  if (origin && !origins.has(origin)) return json({ error: "Origine non autorisée." }, 403);
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json({ error: "Session requise." }, 401);
  const url = env("SUPABASE_URL");
  const publishableKey = env("SUPABASE_ANON_KEY") || env("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !publishableKey || !serviceKey) return json({ error: "Configuration Supabase incomplète." }, 503);

  const authClient = createClient(url, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { data: auth, error: authError } = await authClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Session invalide." }, 401);

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const ownerId = auth.user.id;
  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("role").eq("id", ownerId).maybeSingle();
  if (profileError) return json({ error: "Vérification du rôle impossible." }, 503);
  if (profile?.role !== "OWNER") return json({ error: "Accès réservé à OWNER." }, 403);
  if (!hasAal2(token)) return json({ code: "OWNER_MFA_REQUIRED", error: "MFA AAL2 requise pour la mémoire IA." }, 403);

  const audit = async (
    agentKey: string,
    eventType: "READ" | "WRITE" | "DELETE" | "DENIED",
    memoryId: string | null,
    outcome: "SUCCESS" | "DENIED" | "FAILURE",
    details: Record<string, string | number | boolean | null> = {}
  ) => {
    const { error } = await admin.from("ai_memory_audit").insert({
      owner_id: ownerId, agent_key: agentKey, memory_id: memoryId, event_type: eventType, outcome, details
    });
    if (error) throw error;
  };

  const permissionFailure = async (agentKey: string, permission: string) => {
    try {
      await requireAgentPermission(admin, ownerId, agentKey, permission);
      return null;
    } catch (error) {
      const denied = error instanceof Error && error.message === "AGENT_PERMISSION_DENIED";
      console.warn("AI memory permission gate blocked the operation.");
      return json({
        code: denied ? "AGENT_PERMISSION_DENIED" : "AGENT_PERMISSION_CHECK_UNAVAILABLE",
        error: denied ? "Cet agent ne possède pas le droit mémoire requis." : "Le contrôle des permissions est indisponible."
      }, denied ? 403 : 503);
    }
  };

  const enforceRequiredPermissions = async (agentKey: string, permissions: string[]) => {
    for (const permission of permissions) {
      const blocked = await permissionFailure(agentKey, permission);
      if (blocked) return blocked;
    }
    return null;
  };

  try {
    const body = await request.json();
    const action = clean(body?.action, 30);
    const agent = clean(body?.agent_key, 100);
    if (!/^[A-Za-z0-9._:-]{1,100}$/.test(agent)) return json({ error: "Identifiant agent invalide." }, 400);

    const { data: settings, error: settingsError } = await admin.from("memory_storage_settings")
      .select("writes_enabled,ai_memory_writes_enabled,roundtrip_verified_at")
      .eq("owner_id", ownerId).maybeSingle();
    if (settingsError) return json({ error: "État de la mémoire distante indisponible." }, 503);

    if (action === "agents") {
      const { data: roster, error: rosterError } = await admin.from("ai_agent_registry")
        .select("agent_key,display_name,agent_type,supervisor_key,assistant_of,runtime_status,enabled")
        .eq("owner_id", ownerId)
        .or("agent_type.eq.AI_SPECIALIST,agent_key.eq.automation")
        .order("display_name", { ascending: true })
        .limit(500);
      if (rosterError) throw rosterError;
      return json({ agents: roster || [] });
    }

    if (action === "status") {
      let configured = false;
      try {
        const account = await resolveBlompStorageAccount(admin, ownerId, "IA_MEMORY");
        configured = true;
        account.client.destroy();
      } catch { configured = false; }
      return json({
        ok: true,
        provider: "blomp_s3",
        configured,
        agent_key: agent,
        scopes: ["PRIVATE", "SHARED"],
        writes_enabled: configured && settings?.writes_enabled === true && settings?.ai_memory_writes_enabled === true,
        roundtrip_verified_at: settings?.roundtrip_verified_at || null
      });
    }

    if (action === "archive_conversation") {
      if (agent !== "owner-control-agent") return json({ error: "Seul le Contremaître peut archiver le fil OWNER." }, 403);
      const blocked = await enforceRequiredPermissions(agent, ["memory.write.own"]);
      if (blocked) return blocked;
      if (settings?.writes_enabled !== true || settings?.ai_memory_writes_enabled !== true) {
        return json({ code: "AI_MEMORY_WRITES_DISABLED", error: "Archivage Blomp verrouillé tant que les écritures mémoire IA ne sont pas explicitement activées." }, 503);
      }
      const conversationId = clean(body?.conversation_id, 64);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(conversationId)) {
        return json({ error: "Identifiant de fil invalide." }, 400);
      }
      const { data: conversation, error: conversationError } = await authClient
        .from("assistant_conversations")
        .select("id,assistant_scope")
        .eq("id", conversationId)
        .eq("user_id", ownerId)
        .maybeSingle();
      if (conversationError || !conversation || !["owner", "foreman"].includes(conversation.assistant_scope)) {
        return json({ error: "Fil OWNER inaccessible pour archivage." }, 403);
      }
      // Read the complete thread in bounded pages. A hard ceiling fails closed
      // instead of silently archiving only the first 500 messages.
      const archivePageSize = 500;
      const archiveMessageCeiling = 10000;
      const rows: Array<{ request_id: string; role: string; content: string; created_at: string }> = [];
      for (let offset = 0; ; offset += archivePageSize) {
        const { data: page, error: pageError } = await authClient
          .from("assistant_messages")
          .select("request_id,role,content,created_at")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .range(offset, offset + archivePageSize - 1);
        if (pageError) return json({ error: "Historique du fil indisponible." }, 503);
        const batch = page || [];
        if (offset >= archiveMessageCeiling && batch.length > 0) {
          return json({
            code: "OWNER_ARCHIVE_THREAD_TOO_LARGE",
            error: "Le fil dépasse la limite de sécurité de 10 000 messages ; aucun archivage partiel n'a été effectué."
          }, 413);
        }
        rows.push(...batch);
        if (batch.length < archivePageSize) break;
      }
      const groups = groupConversationArchiveMessages(rows);
      if (!groups.length) return json({ ok: true, archived: 0, skipped: 0 });
      const account = await resolveBlompStorageAccount(admin, ownerId, "IA_MEMORY");
      let archived = 0, skipped = 0;
      try {
        for (const group of groups) {
          const key = `owner/${ownerId}/agents/${agent}/conversations/${conversationId}/${group.requestId}.json`;
          const { data: existing, error: existingError } = await admin.from("ai_memory_records")
            .select("id").eq("owner_id", ownerId).eq("object_key", key).maybeSingle();
          if (existingError) throw existingError;
          if (existing) { skipped += 1; continue; }
          const messages = group.messages.map(message => ({
            role: message.role,
            content: redactConversationArchiveText(message.content),
            created_at: message.createdAt
          }));
          const payload = JSON.stringify({
            version: 1, owner_id: ownerId, agent_key: agent, scope: "PRIVATE",
            conversation_id: conversationId, request_id: group.requestId,
            messages, archived_at: new Date().toISOString()
          });
          const bytes = new TextEncoder().encode(payload);
          if (bytes.byteLength > 65536) { skipped += 1; continue; }
          const encrypted = await encryptBlompPayload(account, bytes, key);
          await putBlompEncryptedObject(account, key, encrypted);
          const title = `Fil OWNER · ${group.createdAt.slice(0, 10)}`;
          const summary = redactConversationArchiveText(messages.map(message => message.content).join(" ")).slice(0, 1200);
          // Concurrent retries may upload the same deterministic request object.
          // Let the unique object_key constraint arbitrate the metadata row instead
          // of turning the losing retry into a 500 after the object is already durable.
          const { error: insertError } = await admin.from("ai_memory_records").upsert({
            owner_id: ownerId, agent_key: agent, scope: "PRIVATE", memory_type: "task_summary",
            title, summary, tags: ["owner-chat", conversationId, group.requestId],
            object_key: key, content_bytes: bytes.byteLength, storage_account_id: account.id
          }, { onConflict: "object_key", ignoreDuplicates: true });
          if (insertError) throw insertError;
          archived += 1;
        }
      } finally { account.client.destroy(); }
      await audit(agent, "WRITE", null, "SUCCESS", { action: "archive_conversation", conversation_id: conversationId, archived, skipped });
      return json({ ok: true, archived, skipped });
    }

    if (action === "context" || action === "list" || action === "search") {
      const plan = getAiMemoryPermissionPlan(action);
      const blocked = await enforceRequiredPermissions(agent, plan.required);
      if (blocked) return blocked;

      // Shared orchestrator memories are included only after a separate grant check.
      // A denied or unavailable shared grant never broadens the private-memory query.
      const sharedBlocked = plan.optional.includes("memory.read.shared")
        ? await permissionFailure(agent, "memory.read.shared")
        : null;
      const readScope = getAiMemoryReadScopePlan(
        plan.optional.includes("memory.read.shared") && sharedBlocked === null
      );
      const limit = Math.min(20, Math.max(1, Number(body?.limit) || 8));
      const searchTerm = action === "search" ? normalizeAiMemorySearchQuery(body?.query) : "";
      if (action === "search" && searchTerm.length < 2) return json({ error: "Saisis au moins deux caractères pour rechercher." }, 400);
      let memoryQuery = admin.from("ai_memory_records")
        .select("id,agent_key,scope,memory_type,title,summary,tags,object_key,content_bytes,storage_account_id,deletion_state,created_at,updated_at")
        .eq("owner_id", ownerId);
      if (action !== "list") memoryQuery = memoryQuery.eq("deletion_state", "ACTIVE");
      memoryQuery = action === "search"
        ? memoryQuery.eq("agent_key", agent).eq("scope", "PRIVATE")
        : readScope === "PRIVATE_AND_SHARED"
          ? memoryQuery.or(`agent_key.eq.${agent},and(scope.eq.SHARED,agent_key.eq.orchestrator)`)
          : memoryQuery.eq("agent_key", agent).eq("scope", "PRIVATE");
      if (action === "search") memoryQuery = memoryQuery.or(`title.ilike.%${searchTerm}%,summary.ilike.%${searchTerm}%`);
      const { data: rows, error } = await memoryQuery
        .order("updated_at", { ascending: false }).limit(limit);
      if (error) throw error;
      const memories = [];
      for (const row of rows || []) {
        if (row.deletion_state !== "ACTIVE") {
          memories.push({ ...row, content: "", deletion_pending: true });
          continue;
        }
        if (!row.storage_account_id) continue;
        let account;
        try {
          account = await resolveBlompStorageAccount(admin, ownerId, "IA_MEMORY", row.storage_account_id);
          const stored = await getBlompEncryptedObjectWithRetry(account, row.object_key);
          const plaintext = await decryptBlompPayload(account, stored, row.object_key);
          const raw = new TextDecoder().decode(plaintext);
          const record = JSON.parse(raw);
          memories.push({ ...row, content: clean(record.content, 8000) });
        } catch {
          console.error("AI memory object read failed", row.id);
        } finally { account?.client.destroy(); }
      }
      await audit(agent, "READ", null, "SUCCESS", { count: memories.length, action });
      return json({ memories });
    }

    if (action === "remember") {
      const scope = body?.scope === "SHARED" ? "SHARED" : "PRIVATE";
      const plan = getAiMemoryPermissionPlan(action, scope);
      const blocked = await enforceRequiredPermissions(agent, plan.required);
      if (blocked) return blocked;
      if (settings?.writes_enabled !== true || settings?.ai_memory_writes_enabled !== true) {
        return json({ code: "AI_MEMORY_WRITES_DISABLED", error: "Écriture mémoire verrouillée. Vérifie les comptes, les routes et le test de aller-retour dans Memory Cloud." }, 503);
      }
      const title = clean(body?.title, 180);
      const content = clean(body?.content, 8000);
      const summary = clean(body?.summary, 1200);
      const type = clean(body?.memory_type, 30) || "fact";
      const allowedTypes = new Set(["fact", "preference", "decision", "task_summary", "knowledge", "instruction"]);
      if (title.length < 1 || content.length < 1 || !allowedTypes.has(type)) {
        return json({ error: "Titre, contenu ou type mémoire invalide." }, 400);
      }
      if (scope === "SHARED" && body?.owner_approved !== true) {
        return json({ error: "Le partage exige une validation explicite OWNER." }, 403);
      }

      const account = await resolveBlompStorageAccount(admin, ownerId, "IA_MEMORY");
      const id = crypto.randomUUID();
      const key = jsonKey(ownerId, agent, id);
      const payload = JSON.stringify({
        version: 1, owner_id: ownerId, agent_key: agent, scope, memory_type: type,
        title, content, created_at: new Date().toISOString()
      });
      const bytes = new TextEncoder().encode(payload);
      if (bytes.byteLength > 65536) {
        account.client.destroy();
        return json({ error: "Mémoire trop volumineuse (64 Kio maximum)." }, 413);
      }
      const encrypted = await encryptBlompPayload(account, bytes, key);
      try {
        await account.client.send(new PutObjectCommand({
          Bucket: account.bucket, Key: key, Body: encrypted,
          ContentType: "application/octet-stream", ContentLength: encrypted.byteLength
        }));
        const { data: row, error } = await admin.from("ai_memory_records").insert({
          id, owner_id: ownerId, agent_key: agent, scope, memory_type: type,
          title, summary, tags: Array.isArray(body?.tags)
            ? body.tags.filter((value: unknown): value is string => typeof value === "string").slice(0, 12).map((value: string) => value.slice(0, 40))
            : [],
          object_key: key, content_bytes: bytes.byteLength, storage_account_id: account.id
        }).select("id,agent_key,scope,memory_type,title,summary,tags,storage_account_id,created_at,updated_at").single();
        if (error) {
          await account.client.send(new DeleteObjectCommand({ Bucket: account.bucket, Key: key }));
          throw error;
        }
        await audit(agent, "WRITE", id, "SUCCESS", { scope, memory_type: type, storage_account_id: account.id });
        return json({ saved: true, memory: row });
      } finally { account.client.destroy(); }
    }

    if (action === "delete") {
      const plan = getAiMemoryPermissionPlan(action);
      const blocked = await enforceRequiredPermissions(agent, plan.required);
      if (blocked) return blocked;
      if (settings?.writes_enabled !== true || settings?.ai_memory_writes_enabled !== true) {
        return json({ code: "AI_MEMORY_WRITES_DISABLED", error: "Suppression mémoire verrouillée tant que les écritures mémoire IA ne sont pas activées." }, 503);
      }
      if (body?.owner_approved !== true) return json({ error: "La suppression exige une validation OWNER explicite." }, 403);
      const id = clean(body?.id, 64);
      const { data: row, error } = await admin.from("ai_memory_records")
        .select("id,owner_id,agent_key,object_key,storage_account_id").eq("id", id).eq("owner_id", ownerId).eq("agent_key", agent).maybeSingle();
      if (error || !row) return json({ error: "Mémoire introuvable." }, 404);
      if (!row.storage_account_id) return json({ error: "Compte de stockage introuvable pour cette mémoire." }, 409);
      const account = await resolveBlompStorageAccount(admin, ownerId, "IA_MEMORY", row.storage_account_id);
      const holderId = crypto.randomUUID();
      const leaseKey = row.object_key;
      let fencingToken: number | null = null;
      try {
        const { data: leaseRows, error: leaseError } = await admin.rpc("blomp_acquire_object_lease", {
          p_owner_id: ownerId,
          p_storage_account_id: account.id,
          p_object_key: leaseKey,
          p_holder_id: holderId,
          p_lease_seconds: 120
        });
        if (leaseError) throw new Error("BLOMP_LEASE_ACQUIRE_FAILED");
        const lease = Array.isArray(leaseRows) ? leaseRows[0] : leaseRows;
        if (!lease?.acquired || !Number.isSafeInteger(Number(lease.fencing_token))) {
          return json({ code: "BLOMP_OBJECT_BUSY", error: "Cette mémoire est déjà en cours de suppression. Réessaie plus tard." }, 409);
        }
        fencingToken = Number(lease.fencing_token);

        const authorization = {
          role: profile.role,
          aal2: hasAal2(token),
          ownerApproved: body?.owner_approved === true,
          permissionGranted: true,
          writesEnabled: settings?.writes_enabled === true,
          aiMemoryWritesEnabled: settings?.ai_memory_writes_enabled === true,
          ownerId,
          targetOwnerId: row.owner_id,
          agentKey: agent,
          targetAgentKey: row.agent_key
        };
        const { data: marked, error: markError } = await admin.rpc("blomp_begin_ai_memory_delete", {
          p_memory_id: id,
          p_owner_id: ownerId,
          p_agent_key: agent,
          p_storage_account_id: account.id,
          p_object_key: leaseKey,
          p_holder_id: holderId,
          p_fencing_token: fencingToken
        });
        if (markError || marked !== true) throw new Error("BLOMP_DELETE_TOMBSTONE_REJECTED");

        await deleteBlompEncryptedObject(account, leaseKey, authorization);

        const { data: finalized, error: finalizeError } = await admin.rpc("blomp_finalize_ai_memory_delete", {
          p_memory_id: id,
          p_owner_id: ownerId,
          p_storage_account_id: account.id,
          p_object_key: leaseKey,
          p_holder_id: holderId,
          p_fencing_token: fencingToken
        });
        if (finalizeError || finalized !== true) {
          // Keep the durable DELETING tombstone: a later retry can acquire a
          // newer fence, repeat the idempotent S3 DELETE, and finalize safely.
          throw new Error("BLOMP_DELETE_FINALIZATION_PENDING");
        }
        await audit(agent, "DELETE", id, "SUCCESS", { storage_account_id: account.id, fencing_token: fencingToken });
        return json({ deleted: true });
      } finally {
        if (fencingToken !== null) {
          await admin.rpc("blomp_release_object_lease", {
            p_storage_account_id: account.id,
            p_object_key: leaseKey,
            p_holder_id: holderId,
            p_fencing_token: fencingToken
          });
        }
        account.client.destroy();
      }
    }

    return json({ error: "Action inconnue." }, 400);
  } catch (error) {
    console.error("ai-memory operation failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "Opération mémoire impossible. Vérifie les journaux serveur." }, 500);
  }
});
