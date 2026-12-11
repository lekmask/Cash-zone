import { createClient } from "npm:@supabase/supabase-js@2";
import { validateTelegramInitData } from "../_shared/telegram-init-data.ts";
import { resolveTelegramBotToken } from "../_shared/telegram-bot-config.ts";
import { claimTelegramInitDataReplay } from "../_shared/telegram-init-data-replay.ts";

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

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Telegram authentication is missing required server configuration.");
    return jsonResponse(503, { error: "La connexion Telegram n’est pas configurée côté serveur." });
  }

  let initData: string;
  let requestedBotId: unknown;
  try {
    const body = await request.json();
    if (typeof body?.initData !== "string" || body.initData.length > 8192) {
      return jsonResponse(400, { error: "Données Telegram manquantes ou invalides." });
    }
    initData = body.initData;
    requestedBotId = body.botId;
  } catch {
    return jsonResponse(400, { error: "Requête JSON invalide." });
  }

  const botResolution = resolveTelegramBotToken(requestedBotId, {
    TELEGRAM_BOT_TOKEN_AGENT_CASHBOT: Deno.env.get("TELEGRAM_BOT_TOKEN_AGENT_CASHBOT"),
    TELEGRAM_BOT_TOKEN_CZFR65BOT: Deno.env.get("TELEGRAM_BOT_TOKEN_CZFR65BOT"),
    TELEGRAM_BOT_TOKEN: Deno.env.get("TELEGRAM_BOT_TOKEN")
  });
  if (!botResolution.ok) {
    if (botResolution.reason === "unknown_bot") {
      return jsonResponse(400, { error: "Bot Telegram non autorisé." });
    }
    console.error("Telegram authentication is missing a token for the selected bot.");
    return jsonResponse(503, { error: "Le bot Telegram sélectionné n’est pas configuré côté serveur." });
  }

  let telegramData;
  try {
    telegramData = await validateTelegramInitData(initData, botResolution.token);
  } catch (error) {
    console.error("Telegram initData validation failed.");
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
    email = ownerUser.user.email;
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

    // Legacy Telegram association may already point to the existing OWNER account.
    // Reuse that verified auth email so the magic link creates a session for the
    // existing OWNER identity instead of the synthetic Telegram email.
    if (userId) {
      const { data: linkedUser, error: linkedUserError } = await admin.auth.admin.getUserById(userId);
      const { data: linkedProfile, error: linkedProfileError } = await admin
        .from("profiles").select("role").eq("id", userId).maybeSingle();
      if (linkedUserError || linkedProfileError) {
        console.error("Existing Telegram account identity lookup failed.");
        return jsonResponse(500, { error: "Impossible de vérifier le compte Telegram associé." });
      }
      if (linkedProfile?.role === "OWNER") {
        const ownerEmail = linkedUser?.user?.email;
        if (!ownerEmail || !linkedUser.user.email_confirmed_at) {
          return jsonResponse(403, { error: "Le compte OWNER associé ne possède pas d’adresse vérifiée." });
        }
        email = ownerEmail;
      }
    }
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

  // Claim the signed payload only after identity checks and before minting a session.
  // Missing table/permissions fail closed; the same initData cannot mint another session.
  const replayClaim = await claimTelegramInitDataReplay(admin, initData);
  if (!replayClaim.ok) {
    if (replayClaim.reason === "replay") {
      return jsonResponse(409, { error: "Ces données Telegram ont déjà été utilisées." });
    }
    console.error("Telegram replay protection is unavailable.");
    return jsonResponse(503, { error: "La protection anti-rejeu Telegram est indisponible." });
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
    user_id: userId,
    email,
    token_hash: linkData.properties.hashed_token
  });
});
