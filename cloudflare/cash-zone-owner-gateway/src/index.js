import { signRuntimePayload } from "./signature.js";

const json = (status, body, headers = {}) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers }
});

function allowedOrigins(env) {
  return new Set((env.OWNER_COMMAND_ORIGIN_ALLOWLIST || "")
    .split(",").map(value => value.trim()).filter(Boolean));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowed = allowedOrigins(env);
    if (origin && !allowed.has(origin)) return json(403, { error: "Origine non autorisée." });
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          ...(origin && allowed.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "authorization, content-type",
          "Access-Control-Max-Age": "600",
          "Vary": "Origin"
        }
      });
    }
    if (request.method !== "POST" || url.pathname !== "/owner/commands") {
      return json(404, { error: "Route introuvable." });
    }
    const authorization = request.headers.get("Authorization");
    if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) {
      return json(401, { error: "Session OWNER requise." });
    }
    if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
      return json(503, { error: "Passerelle OWNER non configurée." });
    }
    const raw = await request.text();
    if (raw.length > 12000) return json(413, { error: "Ordre trop volumineux." });
    let payload;
    try { payload = JSON.parse(raw); } catch { return json(400, { error: "JSON invalide." }); }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return json(400, { error: "Corps de requête invalide." });
    }

    // Optional Cloudflare HTTP front door. OwnerStudio currently calls the same
    // authenticated Edge Function directly; both paths rely on server-side OWNER/AAL2 validation.
    const upstream = await fetch(`${env.SUPABASE_URL.replace(/\/$/, "")}/functions/v1/owner-agent-command`, {
      method: "POST",
      headers: {
        "Authorization": authorization,
        "apikey": env.SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000)
    });
    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("Content-Type") || "application/json",
        "Cache-Control": "no-store",
        ...(origin && allowed.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
        "Vary": "Origin"
      }
    });
  },

  async scheduled(controller, env) {
    const endpoint = env.OWNER_RUNTIME_ENDPOINT;
    const secret = env.OWNER_RUNTIME_SHARED_SECRET;
    if (!endpoint || !secret || secret.length < 32) {
      console.error("OWNER runtime is not configured; no dispatch request sent.");
      return;
    }
    const timestamp = String(Date.now());
    const requestId = crypto.randomUUID();
    const body = JSON.stringify({
      invocation_id: requestId,
      scheduled_at: new Date(controller.scheduledTime).toISOString(),
      cron: controller.cron
    });
    const signature = await signRuntimePayload(secret, timestamp, requestId, body);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CZ-Scheduler-Timestamp": timestamp,
          "X-CZ-Scheduler-Id": requestId,
          "X-CZ-Scheduler-Signature": signature
        },
        body,
        signal: AbortSignal.timeout(120000)
      });
      if (!response.ok) {
        console.error("OWNER runtime dispatch failed.", {
          status: response.status,
          code: response.headers.get("x-cz-error-code") || "RUNTIME_UPSTREAM_ERROR",
          requestId
        });
      }
    } catch (error) {
      console.error("OWNER runtime request failed.", {
        name: error instanceof Error ? error.name : "unknown",
        requestId
      });
    }
  }
};
