export function resolveTelegramBotId(search = "") {
  const values = new URLSearchParams(search).getAll("botId");

  // Keep the historical bot as the compatibility default only when no selector is supplied.
  if (values.length === 0 || (values.length === 1 && values[0] === "")) {
    return "czfr65bot";
  }

  // Duplicate selectors are ambiguous and must fail closed.
  if (values.length !== 1) {
    throw new Error("TELEGRAM_BOT_ID_UNKNOWN");
  }

  const [requestedBotId] = values;
  if (requestedBotId === "agent_cashbot" || requestedBotId === "czfr65bot") {
    return requestedBotId;
  }

  throw new Error("TELEGRAM_BOT_ID_UNKNOWN");
}
