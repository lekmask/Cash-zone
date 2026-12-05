import { readFile } from "node:fs/promises";

const files = [
  "supabase/functions/private-chat/index.ts",
  "supabase/functions/owner-control-agent/index.ts",
  "supabase/functions/owner-architecture-inspector/index.ts",
  "supabase/functions/prediction-agent/index.ts",
  "supabase/functions/integration-control-agent/index.ts"
];
const forbidden = [/api\.openai\.com/i, /OPENAI_API_KEY/, /OPENAI_MODEL/];
for (const path of files) {
  const source = await readFile(path, "utf8");
  for (const pattern of forbidden) {
    if (pattern.test(source)) throw new Error(`${path} contains forbidden paid-provider reference: ${pattern}`);
  }
}
for (const path of files.slice(0, 3)) {
  const source = await readFile(path, "utf8");
  if (!source.includes("generateFreeAI")) throw new Error(`${path} is not routed through the shared AI adapter`);
}
const predictions = await readFile("supabase/functions/prediction-agent/index.ts", "utf8");
if (!predictions.includes("PREDICTION_FREE_SEARCH_UNAVAILABLE")) {
  throw new Error("prediction-agent must fail closed until an approved source is connected");
}
const router = await readFile("supabase/functions/_shared/ai-provider.js", "utf8");
for (const host of ["api.groq.com", "openrouter.ai"]) {
  if (!router.includes(host)) throw new Error(`Missing explicit provider endpoint: ${host}`);
}
if (!router.includes('litellm: { endpoint: null, allowedModels: new Set(["cashzone-ollama", "cashzone-llamacpp", "cashzone-vllm", "cashzone-localai"]) }')) throw new Error("LiteLLM must expose only the four approved engine aliases");
if (!router.includes("LITELLM_ALLOWED_HOST") || !router.includes("num_retries: 0")) throw new Error("LiteLLM HTTPS host allowlist or zero-retry guard is missing");
if (!router.includes("AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED") || !router.includes("OLLAMA_CF_ACCESS_CLIENT_SECRET")) {
  throw new Error("Cloudflare/Ollama security gates are missing");
}
console.log("AI provider policy verified: no OpenAI fallback, free-provider router required, predictions fail closed.");
