const PROVIDERS = {
  groq: { endpoint: "https://api.groq.com/openai/v1/chat/completions", allowedModels: new Set(["openai/gpt-oss-120b", "openai/gpt-oss-20b", "llama-3.3-70b-versatile"]) },
  openrouter: { endpoint: "https://openrouter.ai/api/v1/chat/completions", allowedModels: null },
  cloudflare: { endpoint: null, allowedModels: null },
  ollama: { endpoint: null, allowedModels: null },
  litellm: { endpoint: null, allowedModels: new Set(["cashzone-ollama", "cashzone-llamacpp", "cashzone-vllm", "cashzone-localai"]) }
};
export class FreeAIError extends Error {
  constructor(code, message, status = 503) { super(message); this.name = "FreeAIError"; this.code = code; this.status = status; }
}
function redactSensitiveText(value) {
  return value
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email masqué]")
    .replace(/\b\d{8,10}:[A-Za-z0-9_-]{25,}\b/g, "[jeton Telegram masqué]")
    .replace(/\bFR\d{2}(?:[ ]?[A-Z0-9]){11,27}\b/gi, "[IBAN masqué]")
    .replace(/\b(?:\+33|0)[1-9](?:[ .-]?\d{2}){4}\b/g, "[téléphone masqué]")
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, "[numéro sensible masqué]")
    .replace(/\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|Bearer\s+[A-Za-z0-9._~-]{20,})\b/gi, "[secret masqué]");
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
export async function generateFreeAI({ instructions, input, maxOutputTokens = 700, signal, authToken, env = name => Deno.env.get(name), fetchImpl = fetch }) {
  const providerName = env("AI_PROVIDER"), provider = PROVIDERS[providerName], apiKey = env("AI_API_KEY"), model = env("AI_MODEL");
  if (!provider || !model || (["groq", "openrouter"].includes(providerName) && !apiKey) || (providerName === "litellm" && !env("LITELLM_API_KEY"))) {
    throw new FreeAIError("AI_FREE_PROVIDER_NOT_CONFIGURED", "Aucun fournisseur IA gratuit n’est configuré côté serveur.");
  }
  if (providerName === "cloudflare" && (!authToken || env("AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED") !== "true" || !env("AI_CLOUDFLARE_URL"))) {
    throw new FreeAIError("AI_CLOUDFLARE_NOT_READY", "Cloudflare reste bloqué sans URL Worker, session OWNER AAL2 et confirmation zéro dépense.");
  }
  if (providerName === "ollama" && (!env("OLLAMA_BASE_URL") || !env("OLLAMA_ALLOWED_HOST") || !env("OLLAMA_CF_ACCESS_CLIENT_ID") || !env("OLLAMA_CF_ACCESS_CLIENT_SECRET"))) {
    throw new FreeAIError("AI_OLLAMA_NOT_READY", "Ollama nécessite une machine disponible et un tunnel Cloudflare Access configuré.");
  }
  if (providerName === "openrouter" && !model.endsWith(":free")) throw new FreeAIError("AI_PAID_MODEL_BLOCKED", "Seuls les modèles OpenRouter explicitement gratuits (:free) sont autorisés.");
  if (providerName === "litellm" && !provider.allowedModels.has(model)) throw new FreeAIError("AI_MODEL_NOT_ALLOWLISTED", "Alias LiteLLM non autorisé pour CASH ZONE.");
  if (providerName === "groq" && env("AI_ZERO_SPEND_CONFIRMED") !== "true") throw new FreeAIError("AI_ZERO_SPEND_NOT_CONFIRMED", "Groq reste bloqué tant que son mode sans dépense n’a pas été confirmé côté fournisseur.");
  if (providerName === "groq" && !provider.allowedModels.has(model)) throw new FreeAIError("AI_MODEL_NOT_ALLOWLISTED", "Modèle Groq non autorisé par la politique zéro coût.");
  const tokens = Number.isFinite(Number(maxOutputTokens)) ? Math.max(32, Math.min(1200, Math.floor(Number(maxOutputTokens)))) : 700;
  let endpoint = provider.endpoint;
  let headers = { "Content-Type": "application/json" };
  let requestBody;
  if (providerName === "groq" || providerName === "openrouter") {
    headers.Authorization = `Bearer ${apiKey}`;
    if (providerName === "openrouter") { headers["HTTP-Referer"] = "https://lekmask.github.io"; headers["X-Title"] = "CASH ZONE"; }
    requestBody = { model, messages: normalizeMessages(instructions, input), max_tokens: tokens, temperature: 0.2 };
  } else if (providerName === "litellm") {
    let gatewayUrl;
    try {
      gatewayUrl = new URL(env("LITELLM_BASE_URL"));
      const allowedHost = (env("LITELLM_ALLOWED_HOST") || "").toLowerCase();
      const hostLooksPrivate = allowedHost === "localhost" || allowedHost.endsWith(".localhost")
        || allowedHost.endsWith(".local") || allowedHost.endsWith(".internal")
        || allowedHost.startsWith("[") || /^\\d{1,3}(?:\\.\\d{1,3}){3}$/.test(allowedHost);
      if (gatewayUrl.protocol !== "https:" || gatewayUrl.hostname.toLowerCase() !== allowedHost
        || gatewayUrl.username || gatewayUrl.password || gatewayUrl.search || gatewayUrl.hash
        || gatewayUrl.pathname !== "/" || !allowedHost.includes(".") || hostLooksPrivate) throw new Error("invalid LiteLLM gateway URL");
    } catch { throw new FreeAIError("AI_LITELLM_URL_INVALID", "L’URL LiteLLM doit être HTTPS et correspondre exactement à l’hôte cloud autorisé."); }
    endpoint = new URL("/v1/chat/completions", gatewayUrl).toString();
    headers.Authorization = `Bearer ${env("LITELLM_API_KEY")}`;
    requestBody = { model, messages: normalizeMessages(instructions, input), max_tokens: tokens, temperature: 0.2, num_retries: 0 };
  } else if (providerName === "cloudflare") {
    let workerUrl;
    try {
      workerUrl = new URL(env("AI_CLOUDFLARE_URL"));
      if (workerUrl.protocol !== "https:" || !workerUrl.hostname.endsWith(".workers.dev") || workerUrl.username || workerUrl.password || workerUrl.search || workerUrl.hash || workerUrl.pathname !== "/") throw new Error("invalid worker URL");
    } catch { throw new FreeAIError("AI_CLOUDFLARE_URL_INVALID", "L’URL du Worker Cloudflare doit être une origine HTTPS workers.dev exacte."); }
    endpoint = new URL("/v1/responses", workerUrl).toString();
    headers.Authorization = `Bearer ${authToken}`;
    const safeMessages = normalizeMessages(instructions, input);
    requestBody = {
      instructions: safeMessages.find(message => message.role === "system")?.content || "",
      input: safeMessages.filter(message => message.role !== "system"),
      max_output_tokens: tokens
    };
  } else {
    let ollamaUrl;
    try {
      ollamaUrl = new URL(env("OLLAMA_BASE_URL"));
      const allowedHost = env("OLLAMA_ALLOWED_HOST").toLowerCase();
      const hostLooksPrivate = allowedHost === "localhost" || allowedHost.endsWith(".localhost")
        || allowedHost.endsWith(".local") || allowedHost.endsWith(".internal")
        || allowedHost.startsWith("[") || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(allowedHost);
      if (ollamaUrl.protocol !== "https:" || ollamaUrl.hostname.toLowerCase() !== allowedHost || ollamaUrl.username || ollamaUrl.password || ollamaUrl.search || ollamaUrl.hash || !allowedHost.includes(".") || hostLooksPrivate) throw new Error("invalid Ollama tunnel URL");
    } catch { throw new FreeAIError("AI_OLLAMA_URL_INVALID", "L’URL Ollama doit être HTTPS et correspondre exactement à l’hôte Cloudflare Access autorisé."); }
    endpoint = new URL("/api/chat", ollamaUrl).toString();
    headers["CF-Access-Client-Id"] = env("OLLAMA_CF_ACCESS_CLIENT_ID");
    headers["CF-Access-Client-Secret"] = env("OLLAMA_CF_ACCESS_CLIENT_SECRET");
    requestBody = { model: env("OLLAMA_MODEL") || model, messages: normalizeMessages(instructions, input), stream: false, options: { num_predict: tokens, temperature: 0.2 } };
  }
  let response;
  try {
    response = await fetchImpl(endpoint, { method: "POST", headers, signal, body: JSON.stringify(requestBody) });
  } catch { throw new FreeAIError("AI_PROVIDER_UNAVAILABLE", "Fournisseur IA gratuit injoignable. Aucun autre fournisseur n’a été appelé."); }
  if (!response.ok) {
    const status = response.status;
    throw new FreeAIError(status === 429 ? "AI_FREE_QUOTA_EXHAUSTED" : "AI_PROVIDER_ERROR", status === 429 ? "Quota gratuit IA atteint. Réessaie plus tard." : "Le fournisseur IA gratuit est temporairement indisponible. Aucun secours payant n’a été appelé.", status === 429 ? 429 : 503);
  }
  let payload;
  try { payload = await response.json(); } catch { throw new FreeAIError("AI_PROVIDER_INVALID_RESPONSE", "Réponse IA invalide."); }
  const text = providerName === "cloudflare"
    ? (payload?.output_text || payload?.output?.flatMap(item => item.content || []).find(item => item.type === "output_text")?.text)
    : providerName === "ollama"
      ? payload?.message?.content
      : payload?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new FreeAIError("AI_EMPTY_RESPONSE", "Le fournisseur IA n’a pas retourné de texte exploitable.");
  return { text: text.trim(), provider: providerName, model };
}
