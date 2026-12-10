import test from "node:test";
import assert from "node:assert/strict";
import { resolveTelegramBotId } from "./telegram-bot-id.js";

test("defaults to the historical bot only when selector is absent or empty", () => {
  assert.equal(resolveTelegramBotId(""), "czfr65bot");
  assert.equal(resolveTelegramBotId("?other=value"), "czfr65bot");
  assert.equal(resolveTelegramBotId("?botId="), "czfr65bot");
});

test("accepts only the two configured bot identifiers", () => {
  assert.equal(resolveTelegramBotId("?botId=agent_cashbot"), "agent_cashbot");
  assert.equal(resolveTelegramBotId("?botId=czfr65bot"), "czfr65bot");
});

test("rejects unknown, case-mismatched and duplicated selectors", () => {
  for (const search of [
    "?botId=unknown",
    "?botId=Agent_cashbot",
    "?botId=123",
    "?botId=agent_cashbot&botId=czfr65bot"
  ]) {
    assert.throws(() => resolveTelegramBotId(search), { message: "TELEGRAM_BOT_ID_UNKNOWN" });
  }
});
