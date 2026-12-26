import { readFile } from "node:fs/promises";

const files = [
  "supabase/functions/private-chat/index.ts",
  "supabase/functions/user-assistant/index.ts",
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
for (const path of ["supabase/functions/private-chat/index.ts", "supabase/functions/owner-control-agent/index.ts", "supabase/functions/owner-architecture-inspector/index.ts", "supabase/functions/user-assistant/index.ts", "supabase/functions/owner-agent-runtime/index.ts", "supabase/functions/owner-agent-scheduler/index.ts", "supabase/functions/prediction-agent/index.ts"]) {
  const source = await readFile(path, "utf8");
  if (!source.includes("generateFreeAI")) throw new Error(`${path} is not routed through the shared AI adapter`);
}
const predictions = await readFile("supabase/functions/prediction-agent/index.ts", "utf8");
if (!predictions.includes("SPORT_DATA_SOURCE_NOT_CONNECTED") || !predictions.includes("api.open-meteo.com")) {
  throw new Error("prediction-agent must use a trusted weather source and fail closed for unsupported sports data");
}
const router = await readFile("supabase/functions/_shared/ai-provider.js", "utf8");
if (!router.includes("CASH_ZONE_GOLDEN_RESPONSE_RULES") || !router.includes("exactement deux actions de suivi") || !router.includes("POSSIBILITÉS / PROPOSITIONS")) {
  throw new Error("The shared AI router must enforce the global golden response rule for all routed agents");
}
for (const host of ["api.groq.com", "openrouter.ai"]) {
  if (!router.includes(host)) throw new Error(`Missing explicit provider endpoint: ${host}`);
}
if (!router.includes("AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED") || !router.includes("OLLAMA_CF_ACCESS_CLIENT_SECRET")) {
  throw new Error("Cloudflare/Ollama security gates are missing");
}
console.log("AI policy verified: global golden response rule covers all seven AI routes, no paid-provider fallback, weather forecasts use Open-Meteo and sports fail closed.");
