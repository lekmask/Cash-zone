import test from "node:test";
import assert from "node:assert/strict";
import { generateFreeAI, FreeAIError } from "./ai-provider.js";
const envFor = values => name => values[name];
test("fails closed when no free provider is configured", async () => {
  await assert.rejects(generateFreeAI({ input: "bonjour", env: envFor({}) }), error => error instanceof FreeAIError && error.code === "AI_FREE_PROVIDER_NOT_CONFIGURED");
});
test("blocks OpenRouter paid model identifiers", async () => {
  await assert.rejects(generateFreeAI({ input: "bonjour", env: envFor({ AI_PROVIDER: "openrouter", AI_API_KEY: "test", AI_MODEL: "openai/gpt-4o" }), fetchImpl: async () => { throw new Error("must not fetch"); } }), error => error.code === "AI_PAID_MODEL_BLOCKED");
});
test("blocks Groq models outside the allowlist", async () => {
  await assert.rejects(generateFreeAI({ input: "bonjour", env: envFor({ AI_PROVIDER: "groq", AI_API_KEY: "test", AI_MODEL: "unknown-model", AI_ZERO_SPEND_CONFIRMED: "true" }), fetchImpl: async () => { throw new Error("must not fetch"); } }), error => error.code === "AI_MODEL_NOT_ALLOWLISTED");
});
test("uses only the selected free provider and returns text", async () => {
  let calledUrl = "";
  const result = await generateFreeAI({ instructions: "Réponds en français.", input: "Bonjour", env: envFor({ AI_PROVIDER: "openrouter", AI_API_KEY: "server-secret", AI_MODEL: "vendor/model:free" }), fetchImpl: async (url, options) => {
    calledUrl = url; assert.equal(options.method, "POST"); assert.equal(JSON.parse(options.body).model, "vendor/model:free");
    return new Response(JSON.stringify({ choices: [{ message: { content: "Salut !" } }] }), { status: 200 });
  }});
  assert.equal(calledUrl, "https://openrouter.ai/api/v1/chat/completions"); assert.equal(result.text, "Salut !"); assert.equal(result.provider, "openrouter");
});
test("never retries or falls back after provider quota exhaustion", async () => {
  let calls = 0;
  await assert.rejects(generateFreeAI({ input: "bonjour", env: envFor({ AI_PROVIDER: "groq", AI_API_KEY: "test", AI_MODEL: "openai/gpt-oss-120b", AI_ZERO_SPEND_CONFIRMED: "true" }), fetchImpl: async () => { calls++; return new Response("{}", { status: 429 }); }}), error => error.code === "AI_FREE_QUOTA_EXHAUSTED" && error.status === 429);
  assert.equal(calls, 1);
});

test("Groq remains blocked until zero-spend status is explicitly confirmed", async () => {
  await assert.rejects(
    generateFreeAI({
      input: "bonjour",
      env: envFor({ AI_PROVIDER: "groq", AI_API_KEY: "test", AI_MODEL: "openai/gpt-oss-120b" }),
      fetchImpl: async () => { throw new Error("must not fetch"); }
    }),
    error => error.code === "AI_ZERO_SPEND_NOT_CONFIRMED"
  );
});

test("redacts common email addresses and bearer secrets before sending prompts", async () => {
  let sent = "";
  await generateFreeAI({
    input: "Contact test@example.com with Bearer abcdefghijklmnopqrstuvwxyz0123456789",
    env: envFor({ AI_PROVIDER: "openrouter", AI_API_KEY: "test", AI_MODEL: "vendor/model:free" }),
    fetchImpl: async (_url, options) => {
      sent = options.body;
      return new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), { status: 200 });
    }
  });
  assert.equal(sent.includes("test@example.com"), false);
  assert.equal(sent.includes("abcdefghijklmnopqrstuvwxyz0123456789"), false);
  assert.match(sent, /email masqué/);
  assert.match(sent, /secret masqué/);
});
