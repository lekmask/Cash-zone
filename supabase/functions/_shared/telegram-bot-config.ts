export type TelegramBotId = "agent_cashbot" | "czfr65bot";

export type TelegramBotResolution =
  | { ok: true; botId: TelegramBotId; token: string }
  | { ok: false; reason: "unknown_bot" | "missing_token" };

/**
 * Selects a server-side bot token from a strict allowlist.
 * The legacy TELEGRAM_BOT_TOKEN remains a fallback only for czfr65bot.
 * Never pass tokens to clients or include them in logs.
 */
export function resolveTelegramBotToken(
  requestedBotId: unknown,
  env: Record<string, string | undefined>
): TelegramBotResolution {
  const botId = requestedBotId === undefined || requestedBotId === null || requestedBotId === ""
    ? "czfr65bot"
    : requestedBotId;

  if (botId !== "agent_cashbot" && botId !== "czfr65bot") {
    return { ok: false, reason: "unknown_bot" };
  }

  const token = botId === "agent_cashbot"
    ? env.TELEGRAM_BOT_TOKEN_AGENT_CASHBOT
    : env.TELEGRAM_BOT_TOKEN_CZFR65BOT || env.TELEGRAM_BOT_TOKEN;

  if (!token) return { ok: false, reason: "missing_token" };
  return { ok: true, botId, token };
}
