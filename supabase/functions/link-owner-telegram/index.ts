import { createClient } from "npm:@supabase/supabase-js@2";
import { validateTelegramInitData } from "../_shared/telegram-init-data.ts";
import { hasAal2 } from "../_shared/owner-mfa.ts";
import { resolveTelegramBotToken } from "../_shared/telegram-bot-config.ts";
import { evaluateOwnerTelegramLink } from "../_shared/owner-telegram-link-policy.ts";

const ALLOWED_ORIGINS = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  "https://web.telegram.org",
  "https://telegram.org"
]);
const cors = (origin: string | null) => ({
  ...(origin && ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  const respond = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
  if (origin && !ALLOWED_ORIGINS.has(origin)) return respond(403, { error: "Origine non autorisée." });
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return respond(405, { error: "Méthode non autorisée." });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return respond(503, { error: "Configuration serveur incomplète." });

  const authorization = request.headers.get("Authorization") || "";
  const accessToken = authorization.replace(/^Bearer\s+/i, "");
  if (!accessToken || accessToken === authorization) return respond(401, { error: "Connexion OWNER requise." });

  const authClient = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${accessToken}` } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(accessToken);
  if (authError || !authData.user) return respond(401, { error: "Session invalide ou expirée." });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: profile, error: profileError } = await admin.from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
  if (profileError || profile?.role !== "OWNER") return respond(403, { error: "Seul le compte OWNER existant peut associer Telegram." });
  if (!hasAal2(accessToken)) return respond(403, { error: "Une authentification multifacteur AAL2 est requise avant d’associer Telegram." });

  let initData: string;
  let requestedBotId: unknown;
  try {
    const body = await request.json();
    if (typeof body?.initData !== "string" || body.initData.length > 8192) return respond(400, { error: "Données Telegram manquantes ou invalides." });
    initData = body.initData;
    requestedBotId = body.botId;
  } catch {
    return respond(400, { error: "Requête JSON invalide." });
  }

  const botResolution = resolveTelegramBotToken(requestedBotId, {
    TELEGRAM_BOT_TOKEN_AGENT_CASHBOT: Deno.env.get("TELEGRAM_BOT_TOKEN_AGENT_CASHBOT"),
    TELEGRAM_BOT_TOKEN_CZFR65BOT: Deno.env.get("TELEGRAM_BOT_TOKEN_CZFR65BOT"),
    TELEGRAM_BOT_TOKEN: Deno.env.get("TELEGRAM_BOT_TOKEN")
  });
  if (!botResolution.ok) {
    if (botResolution.reason === "unknown_bot") return respond(400, { error: "Bot Telegram non autorisé." });
    console.error("Telegram OWNER linking is missing a token for the selected bot.");
    return respond(503, { error: "Le bot Telegram sélectionné n’est pas configuré côté serveur." });
  }

  let telegramData;
  try { telegramData = await validateTelegramInitData(initData, botResolution.token); }
  catch (error) {
    console.error("Telegram initData verification failed.", error);
    return respond(401, { error: "Impossible de vérifier l’identité Telegram." });
  }
  if (!telegramData?.user?.id) return respond(401, { error: "Données Telegram invalides ou expirées." });

  const telegramId = String(telegramData.user.id);
  const { data: existing, error: lookupError } = await admin.from("owner_telegram_links")
    .select("owner_user_id").eq("telegram_id", telegramId).maybeSingle();
  if (lookupError) return respond(500, { error: "Impossible de vérifier l’association existante." });
  const linkDecision = evaluateOwnerTelegramLink(existing?.owner_user_id ?? null, authData.user.id);
  if (!linkDecision.allowed) {
    return respond(409, { error: "Ce compte Telegram est déjà associé à un autre compte OWNER, ou l’identité OWNER est invalide. Aucune modification effectuée." });
  }
  const { data: ownerLink, error: linkError } = await admin.from("owner_telegram_links").upsert({
    telegram_id: telegramId,
    owner_user_id: authData.user.id,
    linked_by: authData.user.id
  }, { onConflict: "telegram_id", ignoreDuplicates: true }).select("telegram_id").maybeSingle();
  if (linkError) {
    console.error("OWNER Telegram link write failed.", linkError);
    return respond(409, { error: "Association impossible : vérifie qu’aucun autre compte n’utilise déjà ce compte Telegram." });
  }
  if (!ownerLink && !existing) return respond(409, { error: "Association non confirmée. Réessaie après vérification." });

  return respond(200, { linked: true, telegram_id: telegramId, bot_id: botResolution.botId, message: "Telegram est maintenant associé au compte OWNER existant." });
});
