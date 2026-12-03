export type AiChatMessage = { role: "user" | "assistant"; content: string };
export type AiProviderId =
  | "openai" | "openrouter" | "groq" | "cerebras" | "gemini"
  | "anthropic" | "mistral" | "deepseek" | "together" | "cloudflare";

type ProviderDefinition = {
  id: AiProviderId;
  label: string;
  protocol: "responses" | "chat-completions" | "anthropic" | "gemini" | "cloudflare";
  keyEnv: string;
  modelEnv: string;
  defaultModel?: string;
  endpoint: string;
  freeTier: "possible" | "limited" | "paid" | "variable";
  requiresAccountId?: boolean;
};

const PROVIDERS: ProviderDefinition[] = [
  { id: "openai", label: "OpenAI", protocol: "responses", keyEnv: "OPENAI_API_KEY", modelEnv: "OPENAI_MODEL", endpoint: "https://api.openai.com/v1/responses", freeTier: "paid" },
  { id: "openrouter", label: "OpenRouter", protocol: "chat-completions", keyEnv: "OPENROUTER_API_KEY", modelEnv: "OPENROUTER_MODEL", endpoint: "https://openrouter.ai/api/v1/chat/completions", freeTier: "possible" },
  { id: "groq", label: "Groq", protocol: "chat-completions", keyEnv: "GROQ_API_KEY", modelEnv: "GROQ_MODEL", endpoint: "https://api.groq.com/openai/v1/chat/completions", freeTier: "limited" },
  { id: "cerebras", label: "Cerebras", protocol: "chat-completions", keyEnv: "CEREBRAS_API_KEY", modelEnv: "CEREBRAS_MODEL", endpoint: "https://api.cerebras.ai/v1/chat/completions", freeTier: "limited" },
  { id: "gemini", label: "Google Gemini", protocol: "gemini", keyEnv: "GEMINI_API_KEY", modelEnv: "GEMINI_MODEL", defaultModel: "gemini-2.0-flash", endpoint: "https://generativelanguage.googleapis.com/v1beta/models", freeTier: "limited" },
  { id: "anthropic", label: "Anthropic Claude", protocol: "anthropic", keyEnv: "ANTHROPIC_API_KEY", modelEnv: "ANTHROPIC_MODEL", endpoint: "https://api.anthropic.com/v1/messages", freeTier: "paid" },
  { id: "mistral", label: "Mistral AI", protocol: "chat-completions", keyEnv: "MISTRAL_API_KEY", modelEnv: "MISTRAL_MODEL", endpoint: "https://api.mistral.ai/v1/chat/completions", freeTier: "variable" },
  { id: "deepseek", label: "DeepSeek", protocol: "chat-completions", keyEnv: "DEEPSEEK_API_KEY", modelEnv: "DEEPSEEK_MODEL", endpoint: "https://api.deepseek.com/chat/completions", freeTier: "paid" },
  { id: "together", label: "Together AI", protocol: "chat-completions", keyEnv: "TOGETHER_API_KEY", modelEnv: "TOGETHER_MODEL", endpoint: "https://api.together.xyz/v1/chat/completions", freeTier: "variable" },
  { id: "cloudflare", label: "Cloudflare Workers AI", protocol: "cloudflare", keyEnv: "CLOUDFLARE_AI_TOKEN", modelEnv: "CLOUDFLARE_AI_MODEL", endpoint: "https://api.cloudflare.com/client/v4/accounts", freeTier: "limited", requiresAccountId: true }
];

const configured = (definition: ProviderDefinition) => {
  const key = Deno.env.get(definition.keyEnv)?.trim();
  const model = (Deno.env.get(definition.modelEnv) || definition.defaultModel || "").trim();
  const accountId = definition.requiresAccountId ? Deno.env.get("CLOUDFLARE_ACCOUNT_ID")?.trim() : "not-required";
  return Boolean(key && model && accountId);
};

export function isFreeEligibleModel(providerId: string, model: string): boolean {
  if (["groq", "cerebras", "gemini"].includes(providerId)) return true;
  if (providerId === "openrouter") return model.toLowerCase().endsWith(":free");
  return false;
}

function isFreeEligible(provider: ProviderDefinition, model: string): boolean {
  return isFreeEligibleModel(provider.id, model);
}

export function listAiProviders() {
  return PROVIDERS.map(provider => ({
    id: provider.id,
    label: provider.label,
    configured: configured(provider),
    model: configured(provider) ? (Deno.env.get(provider.modelEnv) || provider.defaultModel || "") : null,
    freeTier: provider.freeTier,
    freeEligible: configured(provider) && isFreeEligible(provider, Deno.env.get(provider.modelEnv) || provider.defaultModel || ""),
    paidLocked: configured(provider)
      && !isFreeEligible(provider, Deno.env.get(provider.modelEnv) || provider.defaultModel || "")
      && Deno.env.get("AI_ALLOW_PAID_PROVIDERS") !== "true",
    protocol: provider.protocol
  }));
}

function extractText(payload: any): string {
  if (typeof payload?.output_text === "string") return payload.output_text.trim();
  if (Array.isArray(payload?.output)) {
    return payload.output.filter((item: any) => item?.type === "message")
      .flatMap((item: any) => item.content || [])
      .filter((item: any) => item?.type === "output_text")
      .map((item: any) => item.text || "").join("\n").trim();
  }
  if (typeof payload?.choices?.[0]?.message?.content === "string") return payload.choices[0].message.content.trim();
  if (Array.isArray(payload?.content)) return payload.content.filter((item: any) => item?.type === "text").map((item: any) => item.text || "").join("\n").trim();
  if (Array.isArray(payload?.candidates?.[0]?.content?.parts)) return payload.candidates[0].content.parts.map((part: any) => part.text || "").join("\n").trim();
  if (typeof payload?.result?.response === "string") return payload.result.response.trim();
  return "";
}

async function invokeProvider(
  provider: ProviderDefinition,
  messages: AiChatMessage[],
  instructions: string,
  maxOutputTokens: number,
  signal: AbortSignal
): Promise<{ text: string; model: string }> {
  const apiKey = Deno.env.get(provider.keyEnv)?.trim();
  const model = (Deno.env.get(provider.modelEnv) || provider.defaultModel || "").trim();
  if (!apiKey || !model || (provider.requiresAccountId && !Deno.env.get("CLOUDFLARE_ACCOUNT_ID"))) {
    throw new Error("AI_PROVIDER_NOT_CONFIGURED");
  }

  let url = provider.endpoint;
  let headers: Record<string, string> = { "Content-Type": "application/json" };
  let body: Record<string, unknown>;

  if (provider.protocol === "responses") {
    headers.Authorization = `Bearer ${apiKey}`;
    body = {
      model, store: false, max_output_tokens: maxOutputTokens, instructions,
      input: messages.map(message => ({ role: message.role, content: message.content }))
    };
  } else if (provider.protocol === "chat-completions") {
    headers.Authorization = `Bearer ${apiKey}`;
    if (provider.id === "openrouter") {
      headers["HTTP-Referer"] = "https://lekmask.github.io/Cash-zone/";
      headers["X-Title"] = "CASH ZONE";
    }
    body = {
      model,
      messages: [{ role: "system", content: instructions }, ...messages],
      max_tokens: maxOutputTokens,
      temperature: 0.4,
      stream: false
    };
  } else if (provider.protocol === "anthropic") {
    headers["x-api-key"] = apiKey;
    headers["anthropic-version"] = "2023-06-01";
    body = {
      model, max_tokens: maxOutputTokens, system: instructions,
      messages: messages.map(message => ({ role: message.role, content: message.content }))
    };
  } else if (provider.protocol === "gemini") {
    url = `${provider.endpoint}/${encodeURIComponent(model)}:generateContent`;
    headers["x-goog-api-key"] = apiKey;
    body = {
      systemInstruction: { parts: [{ text: instructions }] },
      contents: messages.map(message => ({
        role: message.role === "assistant" ? "model" : "user",
        parts: [{ text: message.content }]
      })),
      generationConfig: { maxOutputTokens, temperature: 0.4 }
    };
  } else {
    const accountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID")!.trim();
    const safeModelPath = model.split("/").map(segment => encodeURIComponent(segment)).join("/");
    url = `${provider.endpoint}/${encodeURIComponent(accountId)}/ai/run/${safeModelPath}`;
    headers.Authorization = `Bearer ${apiKey}`;
    body = {
      messages: [{ role: "system", content: instructions }, ...messages],
      max_tokens: maxOutputTokens
    };
  }

  const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal });
  if (!response.ok) {
    // Never log provider bodies: they can contain sensitive request details.
    throw new Error(response.status === 429 ? "AI_PROVIDER_RATE_LIMIT" : `AI_PROVIDER_HTTP_${response.status}`);
  }
  const text = extractText(await response.json());
  if (!text) throw new Error("AI_PROVIDER_EMPTY_RESPONSE");
  return { text, model };
}

export async function generateWithAI(options: {
  messages: AiChatMessage[];
  instructions: string;
  preferredProvider?: string;
  maxOutputTokens?: number;
  signal?: AbortSignal;
}): Promise<{ text: string; provider: string; model: string; fallbackUsed: boolean }> {
  const available = PROVIDERS.filter(configured);
  if (!available.length) throw new Error("AI_NO_PROVIDER_CONFIGURED");
  const requested = options.preferredProvider || "auto";
  const allowPaid = Deno.env.get("AI_ALLOW_PAID_PROVIDERS") === "true";
  let candidates: ProviderDefinition[];
  if (requested === "auto") {
    const configuredOrder = (Deno.env.get("AI_PROVIDER_ORDER") || "groq,cerebras,gemini,openrouter,cloudflare,mistral,deepseek,together,openai,anthropic")
      .split(",").map(value => value.trim()).filter(Boolean);
    candidates = [...available]
      .filter(provider => allowPaid || isFreeEligible(provider, Deno.env.get(provider.modelEnv) || provider.defaultModel || ""))
      .sort((a, b) => {
        const ai = configuredOrder.indexOf(a.id), bi = configuredOrder.indexOf(b.id);
        return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
      });
    if (!candidates.length) throw new Error("AI_NO_FREE_PROVIDER_CONFIGURED");
  } else {
    candidates = available.filter(provider => provider.id === requested);
    if (!candidates.length) throw new Error("AI_SELECTED_PROVIDER_NOT_CONFIGURED");
    if (!allowPaid && !isFreeEligible(candidates[0], Deno.env.get(candidates[0].modelEnv) || candidates[0].defaultModel || "")) {
      throw new Error("AI_PAID_PROVIDER_DISABLED");
    }
  }

  const failures: string[] = [];
  for (const provider of candidates) {
    try {
      const result = await invokeProvider(
        provider,
        options.messages,
        options.instructions,
        Math.min(Math.max(options.maxOutputTokens || 900, 64), 4096),
        options.signal || AbortSignal.timeout(45000)
      );
      return { ...result, provider: provider.id, fallbackUsed: failures.length > 0 };
    } catch (error) {
      failures.push(`${provider.id}:${error instanceof Error ? error.message : "failed"}`);
      if (requested !== "auto") break;
    }
  }
  console.error("All configured AI providers failed.", failures.map(value => value.split(":")[0]));
  throw new Error("AI_ALL_CONFIGURED_PROVIDERS_FAILED");
}
