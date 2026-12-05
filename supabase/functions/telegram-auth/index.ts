import { createClient } from "npm:@supabase/supabase-js@2";
import { validateTelegramInitData } from "../_shared/telegram-init-data.ts";
import { resolveTelegramAccountTarget } from "../_shared/telegram-account-link.ts";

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

function isAnonymousBearer(token: string): boolean {
  if (!token || token.startsWith("sb_publishable_")) return true;
  const segments = token.split(".");
  if (segments.length !== 3) return false;
  try {
    const encoded = segments[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=")));
    return payload.role === "anon";
  } catch {
    return false;
  }
}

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

  // If the Mini App already has a verified email session, bind this signed
  // Telegram identity to that same user instead of silently creating a duplicate.
  const authorization = request.headers.get("Authorization") ?? "";
  const bearerToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() || "";
  let authenticatedUser: { id: string; email?: string } | null = null;
  if (bearerToken && !isAnonymousBearer(bearerToken)) {
    const { data, error } = await admin.auth.getUser(bearerToken);
    if (error || !data.user) {
      console.error("Existing CASH ZONE session could not be verified.", error);
      return jsonResponse(401, { error: "La session CASH ZONE existante n’a pas pu être vérifiée." });
    }
    authenticatedUser = data.user;
  }

  const telegramId = String(telegramUser.id);
  let email = `telegram-${telegramId}@telegram.cash-zone.invalid`;

  const [ownerLinkResult, linkedAccountResult] = await Promise.all([
    admin.from("owner_telegram_links")
      .select("owner_user_id")
      .eq("telegram_id", telegramId)
      .maybeSingle(),
    admin.from("telegram_accounts")
      .select("user_id")
      .eq("telegram_id", telegramId)
      .maybeSingle()
  ]);
  if (ownerLinkResult.error) {
    console.error("OWNER Telegram link lookup failed.", ownerLinkResult.error);
    return jsonResponse(500, { error: "Impossible de vérifier l’association OWNER." });
  }
  if (linkedAccountResult.error) {
    console.error("Telegram account lookup failed.", linkedAccountResult.error);
    return jsonResponse(500, { error: "Impossible de charger le compte Telegram." });
  }

  const target = resolveTelegramAccountTarget({
    ownerUserId: ownerLinkResult.data?.owner_user_id,
    telegramUserId: linkedAccountResult.data?.user_id,
    authenticatedUserId: authenticatedUser?.id
  });
  if (target.kind === "conflict") {
    return jsonResponse(409, {
      error: "Cette identité Telegram est déjà associée à un autre compte CASH ZONE. Aucun compte n’a été fusionné."
    });
  }

  let userId = target.userId;
  if (target.kind === "link") {
    const { data: currentProfile, error: profileError } = await admin
      .from("profiles")
      .select("id,role")
      .eq("id", userId)
      .maybeSingle();
    if (profileError || !currentProfile) {
      console.error("Authenticated account profile is unavailable for Telegram linking.", profileError);
      return jsonResponse(403, { error: "Le profil CASH ZONE doit être réparé avant de lier Telegram." });
    }
    // OWNER identities use the dedicated AAL2-protected linking process.
    if (currentProfile.role === "OWNER") {
      return jsonResponse(403, { error: "Le compte OWNER doit utiliser la procédure de liaison Telegram renforcée." });
    }
    const { error: insertLinkError } = await admin
      .from("telegram_accounts")
      .insert({ telegram_id: telegramId, user_id: userId });
    if (insertLinkError) {
      // A concurrent request or a different Telegram identity may have claimed
      // this account. Re-read the mapping and accept only the exact same pair.
      const { data: racedLink, error: racedLookupError } = await admin
        .from("telegram_accounts")
        .select("user_id")
        .eq("telegram_id", telegramId)
        .maybeSingle();
      if (racedLookupError || racedLink?.user_id !== userId) {
        console.error("Telegram account linking conflict.", insertLinkError, racedLookupError);
        return jsonResponse(409, { error: "Ce compte ou cette identité Telegram est déjà lié à un autre utilisateur." });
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

    const { error: insertLinkError } = await admin
      .from("telegram_accounts")
      .insert({ telegram_id: telegramId, user_id: userId });
    if (insertLinkError) {
      console.error("Telegram account linking failed.", insertLinkError);
      const { error: cleanupError } = await admin.auth.admin.deleteUser(userId);
      if (cleanupError) console.error("Failed to remove the unlinked Telegram user.", cleanupError);
      return jsonResponse(500, { error: "Impossible d’associer le compte Telegram." });
    }
  }

  const { data: linkedUser, error: linkedUserError } = await admin.auth.admin.getUserById(userId);
  const { data: linkedProfile, error: linkedProfileError } = await admin
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (linkedUserError || linkedProfileError || !linkedUser?.user?.email || !linkedProfile) {
    console.error("Resolved Telegram account identity lookup failed.", linkedUserError, linkedProfileError);
    return jsonResponse(500, { error: "Impossible de vérifier le compte CASH ZONE associé." });
  }
  if (ownerLinkResult.data?.owner_user_id && linkedProfile.role !== "OWNER") {
    return jsonResponse(403, { error: "L’association OWNER doit être vérifiée par le support." });
  }
  if (linkedProfile.role === "OWNER" && !linkedUser.user.email_confirmed_at) {
    return jsonResponse(403, { error: "Le compte OWNER associé ne possède pas d’adresse vérifiée." });
  }
  email = linkedUser.user.email;

  const { data: linkData, error: generateLinkError } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email
  });
  if (generateLinkError || !linkData?.properties?.hashed_token) {
    console.error("Telegram session token generation failed.", generateLinkError);
    return jsonResponse(500, { error: "Impossible de créer la session Telegram." });
  }

  return jsonResponse(200, {
    user_id: userId,
    email,
    token_hash: linkData.properties.hashed_token
  });
});
