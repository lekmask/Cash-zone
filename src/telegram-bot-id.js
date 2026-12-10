export function resolveTelegramBotId(search = "") {
  const values = new URLSearchParams(search).getAll("botId");

  if (values.length === 0 || (values.length === 1 && values[0] === "")) {
    return "czfr65bot";
  }

  if (values.length !== 1) {
    throw new Error("TELEGRAM_BOT_ID_UNKNOWN");
  }

  const [requestedBotId] = values;
  if (requestedBotId === "agent_cashbot" || requestedBotId === "czfr65bot") {
    return requestedBotId;
  }

  throw new Error("TELEGRAM_BOT_ID_UNKNOWN");
}
