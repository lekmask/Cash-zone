import { resolveTelegramBotToken } from "./telegram-bot-config.ts";

Deno.test("keeps legacy requests on czfr65bot", () => {
  const result = resolveTelegramBotToken(undefined, { TELEGRAM_BOT_TOKEN: "legacy-test-token" });
  if (!result.ok || result.botId !== "czfr65bot" || result.token !== "legacy-test-token") {
    throw new Error("Legacy TELEGRAM_BOT_TOKEN must remain mapped to czfr65bot");
  }
});

Deno.test("prefers the dedicated czfr65bot token", () => {
  const result = resolveTelegramBotToken("czfr65bot", {
    TELEGRAM_BOT_TOKEN: "legacy-test-token",
    TELEGRAM_BOT_TOKEN_CZFR65BOT: "dedicated-test-token"
  });
  if (!result.ok || result.token !== "dedicated-test-token") {
    throw new Error("Dedicated czfr65bot token must take precedence");
  }
});

Deno.test("requires a dedicated token for agent_cashbot", () => {
  const missing = resolveTelegramBotToken("agent_cashbot", {
    TELEGRAM_BOT_TOKEN: "legacy-test-token"
  });
  if (missing.ok || missing.reason !== "missing_token") {
    throw new Error("agent_cashbot must never fall back to the legacy token");
  }
  const configured = resolveTelegramBotToken("agent_cashbot", {
    TELEGRAM_BOT_TOKEN_AGENT_CASHBOT: "agent-test-token"
  });
  if (!configured.ok || configured.token !== "agent-test-token") {
    throw new Error("agent_cashbot dedicated token was not selected");
  }
});

Deno.test("rejects unknown bot identifiers and invalid types", () => {
  for (const value of ["unknown", "Agent_cashbot", 123, {}, false]) {
    const result = resolveTelegramBotToken(value, {
      TELEGRAM_BOT_TOKEN: "legacy-test-token",
      TELEGRAM_BOT_TOKEN_AGENT_CASHBOT: "agent-test-token"
    });
    if (result.ok || result.reason !== "unknown_bot") {
      throw new Error("Unknown bot identifier must be rejected");
    }
  }
});

Deno.test("rejects missing server-side tokens", () => {
  const result = resolveTelegramBotToken("czfr65bot", {});
  if (result.ok || result.reason !== "missing_token") {
    throw new Error("Missing bot token must be reported as configuration failure");
  }
});
