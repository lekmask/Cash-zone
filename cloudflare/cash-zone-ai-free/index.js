// Open-weight Qwen3.8-27B (Apache-2.0 weights); inference is hosted by Cloudflare Workers AI.\nconst MODEL = "@cf/qwen/qwen3.8-27b";
const ALLOWED_ORIGINS = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev"
]);
const MAX_BODY_BYTES = 16_000;
const MAX_INPUT_CHARS = 12_000;
const MAX_OUTPUT_TOKENS = 500;

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
  });
}

function corsHeaders(origin) {
  return {
    ...(origin && ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
    "Vary": "Origin"
  };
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

function contentText(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map(part => {
      if (typeof part === "string") return part;
      if (!part || typeof part !== "object") return "";
      return typeof part.text === "string" ? part.text
        : typeof part.input_text === "string" ? part.input_text : "";
    }).filter(Boolean).join("\n");
  }
  if (content && typeof content === "object") {
    return typeof content.text === "string" ? content.text : "";
  }
  return "";
}

function normalizeMessages(input, instructions) {
  const messages = [];
  if (typeof instructions === "string" && instructions.trim()) {
    messages.push({ role: "system", content: redactSensitiveText(instructions).slice(0, 5_000) });
  }
  if (typeof input === "string") {
    messages.push({ role: "user", content: redactSensitiveText(input) });
  } else if (Array.isArray(input)) {
    for (const item of input.slice(-12)) {
      if (!item || typeof item !== "object") continue;
      if (!["user", "assistant"].includes(item.role)) continue;
      const role = item.role;
      const text = contentText(item.content ?? item.text ?? item);
      if (text) messages.push({ role, content: redactSensitiveText(text) });
    }
  } else if (input && typeof input === "object") {
    const text = contentText(input.content ?? input.text ?? input);
    if (text) messages.push({ role: "user", content: redactSensitiveText(text) });
  }
  const total = messages.reduce((sum, item) => sum + item.content.length, 0);
  if (!messages.length || total > MAX_INPUT_CHARS) return null;
  return messages;
}

async function verifyOwnerAal2(request, env) {
  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token || !env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) return false;
  const base = env.SUPABASE_URL.replace(/\/$/, "");
  const headers = {
    apikey: env.SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${token}`
  };
  const userResponse = await fetch(`${base}/auth/v1/user`, { headers });
  if (!userResponse.ok) return false;
  const user = await userResponse.json();
  if (!user?.id) return false;
  const ownerResponse = await fetch(`${base}/rest/v1/rpc/is_owner_aal2`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: "{}"
  });
  if (!ownerResponse.ok) return false;
  return (await ownerResponse.json()) === true;
}

function responsePayload(text) {
  return {
    status: "completed",
    output_text: text,
    output: [{
      type: "message",
      role: "assistant",
      status: "completed",
      content: [{ type: "output_text", text }]
    }]
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const headers = corsHeaders(origin);
    if (origin && !ALLOWED_ORIGINS.has(origin)) return json({ error: "Origine non autorisée." }, 403, headers);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method === "GET" && new URL(request.url).pathname === "/health") {
      return json({ ok: true, service: "cash-zone-ai-free", provider: "cloudflare-workers-ai" }, 200, headers);
    }
    if (request.method !== "POST" || new URL(request.url).pathname !== "/v1/responses") {
      return json({ error: "Route non disponible." }, 404, headers);
    }
    if (env.AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED !== "true") {
      return json({ error: "Activation bloquée : le statut Workers Free / zéro dépense doit être vérifié." }, 503, headers);
    }
    if (!env.AI || !env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
      return json({ error: "Configuration gratuite indisponible." }, 503, headers);
    }
    const length = Number(request.headers.get("Content-Length") || 0);
    if (length > MAX_BODY_BYTES) return json({ error: "Demande trop volumineuse." }, 413, headers);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return json({ error: "Demande trop volumineuse." }, 413, headers);
    }
    let body;
    try { body = JSON.parse(raw); }
    catch { return json({ error: "JSON invalide." }, 400, headers); }

    let authorized = false;
    try { authorized = await verifyOwnerAal2(request, env); }
    catch { return json({ error: "Vérification OWNER indisponible." }, 503, headers); }
    if (!authorized) return json({ error: "Accès réservé au compte OWNER avec MFA AAL2." }, 403, headers);

    const messages = normalizeMessages(body.input, body.instructions);
    if (!messages) return json({ error: "Contenu absent ou trop volumineux." }, 400, headers);
    const requestedTokens = Number(body.max_output_tokens || 300);
    const maxTokens = Number.isFinite(requestedTokens)
      ? Math.max(32, Math.min(MAX_OUTPUT_TOKENS, Math.floor(requestedTokens)))
      : 300;

    try {
      const result = await env.AI.run(MODEL, {
        messages,
        max_tokens: maxTokens,
        temperature: 0.2
      });
      const text = typeof result?.response === "string" ? result.response.trim()
        : typeof result?.output_text === "string" ? result.output_text.trim() : "";
      if (!text) return json({ error: "Le modèle gratuit n'a pas retourné de réponse." }, 502, headers);
      return json(responsePayload(text), 200, headers);
    } catch (error) {
      // No paid-provider fallback. Exhausted free quota or model outage fails closed.
      console.error("Workers AI request failed:", error instanceof Error ? error.name : "unknown");
      return json({ error: "Quota gratuit IA atteint ou service temporairement indisponible. Aucun fournisseur payant n'a été appelé." }, 503, headers);
    }
  }
};
