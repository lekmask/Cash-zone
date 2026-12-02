import { createClient } from "npm:@supabase/supabase-js@2";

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

const bytesToHex = (bytes: Uint8Array) =>
  Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");

async function validateInitData(initData: string, botToken: string) {
  if (!initData || initData.length > 4096) return null;

  const params = new URLSearchParams(initData);
  const entries = Array.from(params.entries());
  if (new Set(entries.map(([key]) => key)).size !== entries.length) return null;

  const hash = params.get("hash");
  const authDate = Number(params.get("auth_date"));
  const now = Math.floor(Date.now() / 1000);
  if (!hash || !/^[a-f0-9]{64}$/i.test(hash) || !Number.isInteger(authDate)) return null;
  if (authDate > now + 30 || now - authDate > 300) return null;

  const checkString = entries
    .filter(([key]) => key !== "hash")
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const encoder = new TextEncoder();
  const secretKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode("WebAppData"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const secret = await crypto.subtle.sign("HMAC", secretKey, encoder.encode(botToken));
  const signingKey = await crypto.subtle.importKey(
    "raw",
    secret,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const calculatedHash = bytesToHex(
    new Uint8Array(await crypto.subtle.sign("HMAC", signingKey, encoder.encode(checkString)))
  );
  const expectedHash = hash.toLowerCase();
  let hashDifference = 0;
  for (let index = 0; index < calculatedHash.length; index += 1) {
    hashDifference |= calculatedHash.charCodeAt(index) ^ expectedHash.charCodeAt(index);
  }
  if (hashDifference !== 0) return null;

  try {
    const user = JSON.parse(params.get("user") || "null");
    if (!Number.isSafeInteger(user?.id) || user.id <= 0) return null;
    const startParam = params.get("start_param");
    return {
      user: user as { id: number; username?: string; first_name?: string; last_name?: string },
      startParam: typeof startParam === "string" ? startParam : null
    };
  } catch {
    return null;
  }
}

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
    telegramData = await validateInitData(initData, botToken);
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
  const email = `telegram-${telegramId}@telegram.cash-zone.invalid`;
  const { data: linkedAccount, error: lookupError } = await admin
    .from("telegram_accounts")
    .select("user_id")
    .eq("telegram_id", telegramId)
    .maybeSingle();
  if (lookupError) {
    console.error("Telegram account lookup failed.", lookupError);
    return jsonResponse(500, { error: "Impossible de charger le compte Telegram." });
  }

  let userId = linkedAccount?.user_id;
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
