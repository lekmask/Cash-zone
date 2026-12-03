import { isFreeEligibleModel } from "./ai-provider-registry.ts";

Deno.test("free routing accepts providers with free-tier eligibility", () => {
  for (const provider of ["groq", "cerebras", "gemini"]) {
    if (!isFreeEligibleModel(provider, "test-model")) throw new Error(`${provider} should be free-tier eligible`);
  }
});

Deno.test("OpenRouter is free-tier eligible only for models explicitly marked :free", () => {
  if (!isFreeEligibleModel("openrouter", "meta-llama/llama-3.3-70b-instruct:free")) {
    throw new Error("OpenRouter :free model should be eligible");
  }
  if (isFreeEligibleModel("openrouter", "openai/gpt-4o")) {
    throw new Error("Paid OpenRouter model must not be eligible");
  }
});

Deno.test("paid and variable providers are blocked in free-only mode", () => {
  for (const provider of ["openai", "anthropic", "mistral", "deepseek", "together", "cloudflare"]) {
    if (isFreeEligibleModel(provider, "test-model")) throw new Error(`${provider} must not be free-only eligible`);
  }
});
