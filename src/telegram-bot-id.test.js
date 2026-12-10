import test from "node:test";
import assert from "node:assert/strict";
import { resolveTelegramBotId } from "./telegram-bot-id.js";

test("keeps the legacy bot when no selector is supplied", () => {
  assert.equal(resolveTelegramBotId(""), "czfr65bot");
  assert.equal(resolveTelegramBotId("?other=value"), "czfr65bot");
});

test("keeps the legacy bot when the selector is explicitly empty", () => {
  assert.equal(resolveTelegramBotId("?botId="), "czfr65bot");
});

test("accepts each configured bot identifier exactly", () => {
  assert.equal(resolveTelegramBotId("?botId=agent_cashbot"), "agent_cashbot");
  assert.equal(resolveTelegramBotId("?botId=czfr65bot"), "czfr65bot");
});

test("rejects unknown and case-mismatched identifiers", () => {
  for (const search of ["?botId=unknown", "?botId=Agent_cashbot", "?botId=123"]) {
    assert.throws(() => resolveTelegramBotId(search), { message: "TELEGRAM_BOT_ID_UNKNOWN" });
  }
});

test("rejects duplicated bot selectors instead of silently choosing one", () => {
  assert.throws(
    () => resolveTelegramBotId("?botId=agent_cashbot&botId=czfr65bot"),
    { message: "TELEGRAM_BOT_ID_UNKNOWN" }
  );
});
