import { createClient } from "npm:@supabase/supabase-js@2";
import { validateTelegramInitData } from "../_shared/telegram-init-data.ts";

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

Deno.serve(async request => {
  const requestOrigin = request.headers.get("Origin");
  const corsHeaders = getCorsHeaders(requestOrigin);
  const jsonResponse = (status: number, body: Record<string, string>) =>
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
  if (request.method !== "POST") return jsonResponse(405, { error: "Méthode non autorisée." });

  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!botToken || !supabaseUrl || !serviceRoleKey) {
    console.error("Telegram authentication is missing required server configuration.");
    return jsonResponse(503, { error: "La connexion Telegram n’est pas configurée côté serveur." });
  }

  let initData: string;
  try {
    const body = await request.json();
    if (typeof body?.initData !== "string") {
      return jsonResponse(400, { error: "Données Telegram manquantes." });
    }
    initData = body.initData;
  } catch {
    return jsonResponse(400, { error: "Requête JSON invalide." });
  }

  let telegramData;
  try {
    telegramData = await validateTelegramInitData(initData, botToken);
  } catch (error) {
    console.error("Telegram initData validation failed.", error);
    return jsonResponse(500, { error: "La validation Telegram a échoué." });
  }
  if (!telegramData) return jsonResponse(401, { error: "Données Telegram invalides ou expirées." });

  const telegramUser = telegramData.user;
  // Only accept referral codes from Telegram's signed start_param field.
  const referralMatch = telegramData.startParam?.match(/^ref_([A-Za-z0-9_-]{4,64})$/);
  const referralCode = referralMatch?.[1] || null;

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const telegramId = String(telegramUser.id);
  let email = `telegram-${telegramId}@telegram.cash-zone.invalid`;

  // A verified OWNER link takes precedence over the legacy Telegram-only identity.
  // This reuses the existing OWNER auth user; it never changes roles or moves wallet data.
  const { data: ownerLink, error: ownerLinkError } = await admin
    .from("owner_telegram_links")
    .select("owner_user_id")
    .eq("telegram_id", telegramId)
    .maybeSingle();
  if (ownerLinkError) {
    console.error("OWNER Telegram link lookup failed.", ownerLinkError);
    return jsonResponse(500, { error: "Impossible de vérifier l’association OWNER." });
  }

  let userId = ownerLink?.owner_user_id || null;
  if (userId) {
    const { data: ownerUser, error: ownerUserError } = await admin.auth.admin.getUserById(userId);
    if (ownerUserError || !ownerUser?.user?.email) {
      console.error("Linked OWNER auth user lookup failed.", ownerUserError);
      return jsonResponse(500, { error: "Le compte OWNER associé est indisponible." });
    }
    const { data: ownerProfile, error: ownerProfileError } = await admin
      .from("profiles").select("role").eq("id", userId).maybeSingle();
    if (ownerProfileError || ownerProfile?.role !== "OWNER") {
      console.error("Linked Telegram account no longer resolves to an OWNER profile.");
      return jsonResponse(403, { error: "L’association OWNER doit être vérifiée par le support." });
    }
    // Telegram identity alone must never create an OWNER session or bypass MFA.
    // The OWNER signs in with the normal account flow, completes AAL2, then links Telegram.
    return jsonResponse(403, { error: "Pour le compte OWNER, connecte-toi avec ton adresse habituelle et valide la MFA AAL2, puis associe Telegram depuis ton espace OWNER." });
  } else {
    const { data: linkedAccount, error: lookupError } = await admin
      .from("telegram_accounts")
      .select("user_id")
      .eq("telegram_id", telegramId)
      .maybeSingle();
    if (lookupError) {
      console.error("Telegram account lookup failed.", lookupError);
      return jsonResponse(500, { error: "Impossible de charger le compte Telegram." });
    }
    userId = linkedAccount?.user_id;
  }
  if (!userId) {
    const displayName = (telegramUser.username ||
      [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(" ") ||
      "Utilisateur Telegram").slice(0, 80);
    const { data: createdUser, error: createError } = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: {
        display_name: displayName,
        ...(referralCode ? { referral_code: referralCode } : {})
      },
      app_metadata: { provider: "telegram", providers: ["telegram"], telegram_user_id: telegramId }
    });
    if (createError || !createdUser.user) {
      console.error("Telegram user creation failed.", createError);
      return jsonResponse(500, { error: "Impossible de créer le compte Telegram." });
    }
    userId = createdUser.user.id;

    const { error: linkError } = await admin
      .from("telegram_accounts")
      .insert({ telegram_id: telegramId, user_id: userId });
    if (linkError) {
      console.error("Telegram account linking failed.", linkError);
      const { error: cleanupError } = await admin.auth.admin.deleteUser(userId);
      if (cleanupError) console.error("Failed to remove the unlinked Telegram user.", cleanupError);
      return jsonResponse(500, { error: "Impossible d’associer le compte Telegram." });
    }
  }

  const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email
  });
  if (linkError || !linkData?.properties?.hashed_token) {
    console.error("Telegram session token generation failed.", linkError);
    return jsonResponse(500, { error: "Impossible de créer la session Telegram." });
  }

  return jsonResponse(200, {
    email,
    token_hash: linkData.properties.hashed_token
  });
});
