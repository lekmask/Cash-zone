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
    input: "Contact test@example.com, phone 0612345678, IBAN FR7612345678901234567890123, card 4242 4242 4242 4242 and Bearer abcdefghijklmnopqrstuvwxyz0123456789",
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
  assert.equal(sent.includes("0612345678"), false);
  assert.equal(sent.includes("FR7612345678901234567890123"), false);
  assert.equal(sent.includes("4242 4242 4242 4242"), false);
});

test("Cloudflare adapter requires AAL2 token and explicit zero-spend confirmation", async () => {
  await assert.rejects(generateFreeAI({
    input: "hello",
    env: envFor({ AI_PROVIDER: "cloudflare", AI_MODEL: "cloudflare-free", AI_CLOUDFLARE_URL: "https://cash-zone-ai-free.example.workers.dev", AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED: "true" }),
    fetchImpl: async () => { throw new Error("must not fetch"); }
  }), error => error.code === "AI_CLOUDFLARE_NOT_READY");
});
test("Cloudflare adapter calls only the configured workers.dev URL with the verified caller token", async () => {
  let sentUrl = "", sentAuth = "";
  const result = await generateFreeAI({
    input: "hello", authToken: "verified-owner-jwt",
    env: envFor({ AI_PROVIDER: "cloudflare", AI_MODEL: "cloudflare-free", AI_CLOUDFLARE_URL: "https://cash-zone-ai-free.example.workers.dev", AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED: "true" }),
    fetchImpl: async (url, options) => {
      sentUrl = url; sentAuth = options.headers.Authorization;
      return Response.json({ output_text: "Cloudflare OK" });
    }
  });
  assert.equal(sentUrl, "https://cash-zone-ai-free.example.workers.dev/v1/responses");
  assert.equal(sentAuth, "Bearer verified-owner-jwt");
  assert.equal(result.text, "Cloudflare OK");
});
test("Ollama requires a strict HTTPS host allowlist and Cloudflare Access service token", async () => {
  let sentUrl = "", accessId = "";
  const result = await generateFreeAI({
    input: "hello",
    env: envFor({ AI_PROVIDER: "ollama", AI_MODEL: "unused", OLLAMA_MODEL: "qwen3:4b", OLLAMA_BASE_URL: "https://ollama.example.com", OLLAMA_ALLOWED_HOST: "ollama.example.com", OLLAMA_CF_ACCESS_CLIENT_ID: "id", OLLAMA_CF_ACCESS_CLIENT_SECRET: "secret" }),
    fetchImpl: async (url, options) => {
      sentUrl = url; accessId = options.headers["CF-Access-Client-Id"];
      return Response.json({ message: { content: "Local OK" } });
    }
  });
  assert.equal(sentUrl, "https://ollama.example.com/api/chat");
  assert.equal(accessId, "id");
  assert.equal(result.text, "Local OK");
});
test("Ollama blocks non-HTTPS and mismatched hosts before network access", async () => {
  await assert.rejects(generateFreeAI({
    input: "hello",
    env: envFor({ AI_PROVIDER: "ollama", AI_MODEL: "unused", OLLAMA_MODEL: "qwen3:4b", OLLAMA_BASE_URL: "http://127.0.0.1:11434", OLLAMA_ALLOWED_HOST: "127.0.0.1", OLLAMA_CF_ACCESS_CLIENT_ID: "id", OLLAMA_CF_ACCESS_CLIENT_SECRET: "secret" }),
    fetchImpl: async () => { throw new Error("must not fetch"); }
  }), error => error.code === "AI_OLLAMA_URL_INVALID");
});

test("Ollama rejects loopback and private IP hosts even over HTTPS", async () => {
  await assert.rejects(generateFreeAI({
    input: "hello",
    env: envFor({ AI_PROVIDER: "ollama", AI_MODEL: "unused", OLLAMA_MODEL: "qwen3:4b", OLLAMA_BASE_URL: "https://127.0.0.1:11434", OLLAMA_ALLOWED_HOST: "127.0.0.1", OLLAMA_CF_ACCESS_CLIENT_ID: "id", OLLAMA_CF_ACCESS_CLIENT_SECRET: "secret" }),
    fetchImpl: async () => { throw new Error("must not fetch"); }
  }), error => error.code === "AI_OLLAMA_URL_INVALID");
});


test("Cloudflare adapter redacts sensitive data before sending prompts", async () => {
  let sent = "";
  await generateFreeAI({
    instructions: "Réponds en français.",
    input: "Contact test@example.com, téléphone 0612345678 et IBAN FR7612345678901234567890123",
    authToken: "verified-owner-jwt",
    env: envFor({ AI_PROVIDER: "cloudflare", AI_MODEL: "cloudflare-free", AI_CLOUDFLARE_URL: "https://cash-zone-ai-free.example.workers.dev", AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED: "true" }),
    fetchImpl: async (_url, options) => {
      sent = options.body;
      return Response.json({ output_text: "OK" });
    }
  });
  assert.equal(sent.includes("test@example.com"), false);
  assert.equal(sent.includes("0612345678"), false);
  assert.equal(sent.includes("FR7612345678901234567890123"), false);
  assert.match(sent, /email masqué/);
  assert.match(sent, /téléphone masqué/);
  assert.match(sent, /IBAN masqué/);
});


test("LiteLLM routes only approved CASH ZONE engine aliases through the HTTPS private gateway", async () => {
  let sentUrl = "", sentModel = "", sentRetries = null, sentAuth = "";
  const result = await generateFreeAI({
    instructions: "Réponds en français.",
    input: "Vérifie le moteur.",
    env: envFor({
      AI_PROVIDER: "litellm",
      AI_MODEL: "cashzone-llamacpp",
      LITELLM_BASE_URL: "https://ai-gateway.example.com",
      LITELLM_ALLOWED_HOST: "ai-gateway.example.com",
      LITELLM_API_KEY: "server-only-gateway-key"
    }),
    fetchImpl: async (url, options) => {
      sentUrl = url;
      sentModel = JSON.parse(options.body).model;
      sentRetries = JSON.parse(options.body).num_retries;
      sentAuth = options.headers.Authorization;
      return Response.json({ choices: [{ message: { content: "Passerelle OK" } }] });
    }
  });
  assert.equal(sentUrl, "https://ai-gateway.example.com/v1/chat/completions");
  assert.equal(sentModel, "cashzone-llamacpp");
  assert.equal(sentRetries, 0);
  assert.equal(sentAuth, "Bearer server-only-gateway-key");
  assert.equal(result.text, "Passerelle OK");
  assert.equal(result.provider, "litellm");
});

test("LiteLLM blocks model aliases outside the four-engine allowlist before network access", async () => {
  await assert.rejects(generateFreeAI({
    input: "hello",
    env: envFor({
      AI_PROVIDER: "litellm",
      AI_MODEL: "paid-external-provider",
      LITELLM_BASE_URL: "https://ai-gateway.example.com",
      LITELLM_ALLOWED_HOST: "ai-gateway.example.com",
      LITELLM_API_KEY: "server-key"
    }),
    fetchImpl: async () => { throw new Error("must not fetch"); }
  }), error => error.code === "AI_MODEL_NOT_ALLOWLISTED");
});

test("LiteLLM rejects non-HTTPS, mismatched and private gateway hosts before network access", async () => {
  for (const [base, allowed] of [
    ["http://ai-gateway.example.com", "ai-gateway.example.com"],
    ["https://other.example.com", "ai-gateway.example.com"],
    ["https://127.0.0.1", "127.0.0.1"]
  ]) {
    await assert.rejects(generateFreeAI({
      input: "hello",
      env: envFor({
        AI_PROVIDER: "litellm",
        AI_MODEL: "cashzone-ollama",
        LITELLM_BASE_URL: base,
        LITELLM_ALLOWED_HOST: allowed,
        LITELLM_API_KEY: "server-key"
      }),
      fetchImpl: async () => { throw new Error("must not fetch"); }
    }), error => error.code === "AI_LITELLM_URL_INVALID");
  }
});

test("LiteLLM quota and gateway failures are returned without retry or paid fallback", async () => {
  let calls = 0;
  await assert.rejects(generateFreeAI({
    input: "hello",
    env: envFor({
      AI_PROVIDER: "litellm",
      AI_MODEL: "cashzone-vllm",
      LITELLM_BASE_URL: "https://ai-gateway.example.com",
      LITELLM_ALLOWED_HOST: "ai-gateway.example.com",
      LITELLM_API_KEY: "server-key"
    }),
    fetchImpl: async () => { calls++; return new Response("quota", { status: 429 }); }
  }), error => error.code === "AI_FREE_QUOTA_EXHAUSTED");
  assert.equal(calls, 1);
});
