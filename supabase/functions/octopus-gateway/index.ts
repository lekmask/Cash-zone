import { createClient } from "npm:@supabase/supabase-js@2";
import { hasRecentAal2 } from "../_shared/owner-mfa.ts";
import { resolveOwnerAccountId } from "../_shared/owner-account.ts";
import { validateOctopusAppend } from "../_shared/octopus-validation.js";

const allowedOrigins = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  ...(Deno.env.get("OCTOPUS_ALLOWED_ORIGINS") || "").split(",").map(value => value.trim()).filter(Boolean)
]);
const cors = (origin: string | null) => ({
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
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
      .order("created_at", { ascending: true }).order("id", { ascending: true }).limit(200);
    if (error) return reply(503, { error: "Conversation history unavailable." }, headers);
    return reply(200, { ok: true, items: data || [] }, headers);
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

  return reply(400, { error: "Unsupported OCTOPUS action." }, headers);
});
