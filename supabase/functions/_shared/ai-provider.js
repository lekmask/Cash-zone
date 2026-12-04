const PROVIDERS = {
  groq: { endpoint: "https://api.groq.com/openai/v1/chat/completions", allowedModels: new Set(["openai/gpt-oss-120b", "openai/gpt-oss-20b", "llama-3.3-70b-versatile"]) },
  openrouter: { endpoint: "https://openrouter.ai/api/v1/chat/completions", allowedModels: null }
};
export class FreeAIError extends Error {
  constructor(code, message, status = 503) { super(message); this.name = "FreeAIError"; this.code = code; this.status = status; }
}
function redactSensitiveText(value) {
  return value
    .replace(/\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b/gi, "[email masqué]")
    .replace(/\\b\\d{8,10}:[A-Za-z0-9_-]{25,}\\b/g, "[jeton Telegram masqué]")
    .replace(/\\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|Bearer\\s+[A-Za-z0-9._~-]{20,})\\b/gi, "[secret masqué]");
}
function normalizeMessages(instructions, input) {
  const messages = [];
  if (typeof instructions === "string" && instructions.trim()) messages.push({ role: "system", content: redactSensitiveText(instructions).slice(0, 8000) });
  if (typeof input === "string") messages.push({ role: "user", content: redactSensitiveText(input) });
  else if (Array.isArray(input)) for (const item of input.slice(-20)) {
    if (item && ["user", "assistant"].includes(item.role) && typeof item.content === "string" && item.content.trim()) messages.push({ role: item.role, content: redactSensitiveText(item.content).slice(0, 6000) });
  }
  if (!messages.length || messages.reduce((sum, item) => sum + item.content.length, 0) > 16000) throw new FreeAIError("AI_INPUT_INVALID", "Demande IA absente ou trop volumineuse.", 400);
  return messages;
}
export async function generateFreeAI({ instructions, input, maxOutputTokens = 700, signal, env = name => Deno.env.get(name), fetchImpl = fetch }) {
  const providerName = env("AI_PROVIDER"), provider = PROVIDERS[providerName], apiKey = env("AI_API_KEY"), model = env("AI_MODEL");
  if (!provider || !apiKey || !model) throw new FreeAIError("AI_FREE_PROVIDER_NOT_CONFIGURED", "Aucun fournisseur IA gratuit n’est configuré côté serveur.");
  if (providerName === "openrouter" && !model.endsWith(":free")) throw new FreeAIError("AI_PAID_MODEL_BLOCKED", "Seuls les modèles OpenRouter explicitement gratuits (:free) sont autorisés.");
  if (providerName === "groq" && env("AI_ZERO_SPEND_CONFIRMED") !== "true") throw new FreeAIError("AI_ZERO_SPEND_NOT_CONFIRMED", "Groq reste bloqué tant que son mode sans dépense n’a pas été confirmé côté fournisseur.");
  if (providerName === "groq" && !provider.allowedModels.has(model)) throw new FreeAIError("AI_MODEL_NOT_ALLOWLISTED", "Modèle Groq non autorisé par la politique zéro coût.");
  const tokens = Number.isFinite(Number(maxOutputTokens)) ? Math.max(32, Math.min(1200, Math.floor(Number(maxOutputTokens)))) : 700;
  const headers = { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" };
  if (providerName === "openrouter") { headers["HTTP-Referer"] = "https://lekmask.github.io"; headers["X-Title"] = "CASH ZONE"; }
  let response;
  try {
    response = await fetchImpl(provider.endpoint, { method: "POST", headers, signal, body: JSON.stringify({ model, messages: normalizeMessages(instructions, input), max_tokens: tokens, temperature: 0.2 }) });
  } catch { throw new FreeAIError("AI_PROVIDER_UNAVAILABLE", "Fournisseur IA gratuit injoignable. Aucun autre fournisseur n’a été appelé."); }
  if (!response.ok) {
    const status = response.status;
    throw new FreeAIError(status === 429 ? "AI_FREE_QUOTA_EXHAUSTED" : "AI_PROVIDER_ERROR", status === 429 ? "Quota gratuit IA atteint. Réessaie plus tard." : "Le fournisseur IA gratuit est temporairement indisponible. Aucun secours payant n’a été appelé.", status === 429 ? 429 : 503);
  }
  let payload;
  try { payload = await response.json(); } catch { throw new FreeAIError("AI_PROVIDER_INVALID_RESPONSE", "Réponse IA invalide."); }
  const text = payload?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new FreeAIError("AI_EMPTY_RESPONSE", "Le fournisseur IA n’a pas retourné de texte exploitable.");
  return { text: text.trim(), provider: providerName, model };
}
