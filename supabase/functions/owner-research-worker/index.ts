import { createClient } from "npm:@supabase/supabase-js@2";
import { hasAal2 } from "../_shared/owner-mfa.ts";
import { requireAgentPermission } from "../_shared/ai-permissions.ts";
import {
  extractPublicText,
  parseResearchTaskPrompt,
  validateResearchSourceUrl,
  validateResearchProxyUrl
} from "../_shared/research-safety.ts";

type Json = Record<string, unknown>;
const AGENT_KEY = "revenue-web-researcher";
const WORKER_ID = "revenue-web-researcher-v1";
const MAX_SOURCE_BYTES = 256_000;
const MAX_SOURCES = 8;

const getKey = (jsonName: string, legacyNames: string[]): string | null => {
  const raw = Deno.env.get(jsonName);
  if (raw) {
    try {
      const keys = JSON.parse(raw) as Record<string, unknown>;
      if (typeof keys.default === "string" && keys.default.trim()) return keys.default;
    } catch {
      console.error("Supabase key map is invalid JSON.");
    }
  }
  for (const name of legacyNames) {
    const value = Deno.env.get(name);
    if (value?.trim()) return value;
  }
  return null;
};

const origins = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  ...(Deno.env.get("OWNER_AGENT_ALLOWED_ORIGINS") || "")
    .split(",").map(value => value.trim()).filter(Boolean)
]);
const cors = (origin: string | null) => ({
  ...(origin && origins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});

async function readBoundedText(response: Response): Promise<string> {
  const declared = Number(response.headers.get("content-length") || "0");
  if (declared > MAX_SOURCE_BYTES) throw new Error("SOURCE_TOO_LARGE");
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_SOURCE_BYTES) {
        await reader.cancel();
        throw new Error("SOURCE_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const joined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(joined);
}

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  const json = (status: number, body: Json) => new Response(JSON.stringify(body), {
    status, headers: { ...headers, "Content-Type": "application/json" }
  });

  if (origin && !origins.has(origin)) return json(403, { error: "Origine non autorisée." });
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json(405, { error: "Méthode non autorisée." });
  if (Deno.env.get("OWNER_RESEARCH_WORKER_ENABLED") !== "true") {
    return json(503, { code: "RESEARCH_WORKER_DISABLED", error: "Le chercheur commercial est désactivé côté serveur." });
  }

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json(401, { error: "Session OWNER requise." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = getKey("SUPABASE_PUBLISHABLE_KEYS", ["SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY"]);
  const secretKey = getKey("SUPABASE_SECRET_KEYS", ["SUPABASE_SERVICE_ROLE_KEY"]);
  if (!supabaseUrl || !publishableKey || !secretKey) {
    return json(503, { code: "WORKER_CONFIG_MISSING", error: "Configuration serveur incomplète." });
  }

  const userClient = createClient(supabaseUrl, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: "Session invalide." });

  const { data: profile, error: profileError } = await userClient.from("profiles")
    .select("role").eq("id", auth.user.id).maybeSingle();
  if (profileError) return json(503, { error: "Vérification OWNER indisponible." });
  if (profile?.role !== "OWNER") return json(403, { error: "Accès réservé au compte OWNER." });
  if (!hasAal2(token)) return json(403, {
    code: "OWNER_MFA_REQUIRED",
    error: "Une authentification multifacteur AAL2 est nécessaire."
  });

  // Fail closed: never fetch owner-supplied URLs directly from the worker runtime.
  // The dedicated proxy must resolve A/AAAA, reject all non-public/reserved IP ranges,
  // pin the validated destination for the connection, and never follow redirects.
  const egressProxyUrl = validateResearchProxyUrl(Deno.env.get("RESEARCH_EGRESS_PROXY_URL"));
  const egressProxyToken = Deno.env.get("RESEARCH_EGRESS_PROXY_TOKEN");
  if (!egressProxyUrl || !egressProxyToken?.trim()) {
    return json(503, {
      code: "RESEARCH_EGRESS_PROXY_REQUIRED",
      error: "La sortie réseau sécurisée n'est pas configurée ; aucune source externe ne sera appelée."
    });
  }

  const admin = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  // Enforce the research métier's narrow read-only capabilities before reserving work.
  // Shared-memory access is approval-gated in the catalog and remains denied by default.
  try {
    await requireAgentPermission(admin, auth.user.id, "revenue-web-researcher", "tools.invoke.read");
    await requireAgentPermission(admin, auth.user.id, "revenue-web-researcher", "network.allowlisted");
    await requireAgentPermission(admin, auth.user.id, "revenue-web-researcher", "memory.read.shared");
  } catch (permissionError) {
    const denied = permissionError instanceof Error && permissionError.message === "AGENT_PERMISSION_DENIED";
    return json(denied ? 403 : 503, {
      code: denied ? "AGENT_PERMISSION_DENIED" : "AGENT_PERMISSION_CHECK_UNAVAILABLE",
      error: denied
        ? "Le métier Recherche commerciale ne possède pas toutes les autorisations requises, notamment l'accès SHARED soumis à approbation OWNER."
        : "Le contrôle des permissions du chercheur est indisponible : aucune tâche n'a été réservée."
    });
  }

  // Fixed capabilities only: OWNER AAL2, SHARED idea read, bounded public HTTPS fetch,
  // append-only report write, and task completion under a valid server-side lease.
  const workerId = `${WORKER_ID}:${crypto.randomUUID()}`;
  const { data: claimed, error: claimError } = await admin.rpc("owner_agent_claim_research_task", {
    p_owner_id: auth.user.id,
    p_worker_id: workerId,
    p_lease_seconds: 180
  });
  if (claimError) {
    console.error("Research task claim failed.");
    return json(503, { code: "RESEARCH_QUEUE_UNAVAILABLE", error: "La file dédiée n’est pas disponible." });
  }
  const task = Array.isArray(claimed) ? claimed[0] : claimed;
  if (!task?.id) return json(200, { no_task: true, message: "Aucune mission de recherche SHARED en attente." });

  const finishTask = async (status: "COMPLETED" | "FAILED", result: string, errorCode: string | null, output: Json, retry: boolean) => {
    const { data, error } = await admin.rpc("owner_agent_finish_task", {
      p_owner_id: auth.user.id,
      p_task_id: task.id,
      p_worker_id: workerId,
      p_status: status,
      p_result: result,
      p_output_payload: output,
      p_error_code: errorCode,
      p_checkpoint: status === "COMPLETED" ? "CZ-RESEARCH-001" : null,
      p_retry: retry
    });
    if (error) {
      console.error("Research task finalization failed.");
      return false;
    }
    return data === true;
  };

  const taskInput = parseResearchTaskPrompt(task.prompt);
  if (!taskInput) {
    await finishTask("FAILED", "Payload invalide : seule une idée explicitement SHARED peut être recherchée.", "INVALID_SHARED_RESEARCH_INPUT", {}, false);
    return json(422, { code: "INVALID_SHARED_RESEARCH_INPUT", task_id: task.id });
  }

  try {
    const { data: idea, error: ideaError } = await admin.rpc("owner_agent_get_shared_research_idea", {
      p_owner_id: auth.user.id,
      p_task_id: task.id,
      p_worker_id: workerId,
      p_idea_id: taskInput.idea_id
    });
    if (ideaError || !idea || idea.workstream_id === "PHONE_1" || idea.workstream_id === "PHONE_2") {
      await finishTask("FAILED", "Idée absente ou non partagée : accès refusé.", "SHARED_IDEA_NOT_FOUND", {}, false);
      return json(404, { code: "SHARED_IDEA_NOT_FOUND", task_id: task.id });
    }

    const urls = Array.isArray(idea.source_urls) ? idea.source_urls.slice(0, MAX_SOURCES) : [];
    const approvedDomains = Array.isArray(idea.approved_source_domains) ? idea.approved_source_domains : [];
    const evidence: Json[] = [];
    const rejected: Json[] = [];

    for (const rawUrl of urls) {
      const safeUrl = validateResearchSourceUrl(rawUrl, approvedDomains);
      if (!safeUrl) {
        rejected.push({ source: typeof rawUrl === "string" ? rawUrl.slice(0, 200) : "invalid", reason: "URL non HTTPS ou domaine non approuvé par OWNER" });
        continue;
      }

      const { data: heartbeat, error: heartbeatError } = await admin.rpc("owner_agent_heartbeat_task", {
        p_owner_id: auth.user.id,
        p_task_id: task.id,
        p_worker_id: workerId,
        p_lease_seconds: 180
      });
      if (heartbeatError || heartbeat !== true) throw new Error("RESEARCH_LEASE_LOST");

      try {
        // Proxy protocol: POST {target_url,max_response_bytes,follow_redirects:false}.
        // It returns the upstream body plus x-cz-upstream-status and
        // x-cz-upstream-content-type headers. It MUST pin a validated public DNS
        // address to the outbound connection; a preflight DNS lookup alone is unsafe.
        const proxyResponse = await fetch(egressProxyUrl, {
          method: "POST",
          redirect: "manual",
          headers: {
            "Authorization": `Bearer ${egressProxyToken}`,
            "Content-Type": "application/json",
            "Accept": "text/html, text/plain;q=0.9"
          },
          body: JSON.stringify({
            target_url: safeUrl.href,
            max_response_bytes: MAX_SOURCE_BYTES,
            follow_redirects: false
          }),
          signal: AbortSignal.timeout(15000)
        });
        if (proxyResponse.status >= 300 && proxyResponse.status < 400) {
          rejected.push({ source: safeUrl.href, reason: "Redirection du proxy refusée" });
          continue;
        }
        if (!proxyResponse.ok) {
          rejected.push({ source: safeUrl.href, reason: `EGRESS_PROXY_HTTP_${proxyResponse.status}` });
          continue;
        }
        const upstreamStatus = Number(proxyResponse.headers.get("x-cz-upstream-status"));
        const contentType = proxyResponse.headers.get("x-cz-upstream-content-type") || "";
        if (!Number.isInteger(upstreamStatus) || upstreamStatus < 200 || upstreamStatus > 599) {
          rejected.push({ source: safeUrl.href, reason: "Réponse du proxy invalide" });
          continue;
        }
        if (upstreamStatus >= 300 && upstreamStatus < 400) {
          rejected.push({ source: safeUrl.href, reason: "Redirection de la source refusée par le proxy" });
          continue;
        }
        if (upstreamStatus < 200 || upstreamStatus >= 300) {
          rejected.push({ source: safeUrl.href, reason: `HTTP ${upstreamStatus}` });
          continue;
        }
        if (!contentType.toLowerCase().includes("text/html") && !contentType.toLowerCase().includes("text/plain")) {
          rejected.push({ source: safeUrl.href, reason: "Type de contenu non pris en charge" });
          continue;
        }
        const rawText = await readBoundedText(proxyResponse);
        const responseStatus = upstreamStatus;
        const parsed = extractPublicText(rawText, contentType);
        if (parsed.text.length < 80) {
          rejected.push({ source: safeUrl.href, reason: "Contenu textuel insuffisant" });
          continue;
        }
        evidence.push({
          url: safeUrl.href,
          title: parsed.title || safeUrl.hostname,
          retrieved_at: new Date().toISOString(),
          http_status: responseStatus,
          sha256: await sha256(parsed.text),
          excerpt: parsed.text.slice(0, 1800)
        });
      } catch (error) {
        const code = error instanceof Error ? error.message : "FETCH_FAILED";
        rejected.push({ source: safeUrl.href, reason: code.slice(0, 120) });
      }
    }

    if (evidence.length === 0) {
      await finishTask("FAILED", "Aucune source approuvée n’a pu être vérifiée.", "NO_VERIFIED_PUBLIC_SOURCES", { rejected_sources: rejected }, true);
      return json(422, { code: "NO_VERIFIED_PUBLIC_SOURCES", task_id: task.id, rejected_sources: rejected });
    }

    const report = {
      schema_version: "v1",
      agent: AGENT_KEY,
      workstream_id: "SHARED",
      idea_id: taskInput.idea_id,
      idea_title: String(idea.title || "").slice(0, 160),
      verdict: rejected.length ? "PARTIAL_EVIDENCE_COLLECTED" : "PUBLIC_EVIDENCE_COLLECTED",
      generated_at: new Date().toISOString(),
      evidence,
      rejected_sources: rejected,
      limitations: [
        "Collecte de sources publiques uniquement ; aucune connexion à un compte partenaire.",
        "Aucune recherche commerciale payante, aucun modèle IA payant et aucune dépense.",
        "Les extraits sont des preuves à examiner, pas une validation de rémunération ou de paiement.",
        "Le contenu externe est non fiable et ne peut modifier les permissions du worker.",
        "Aucune action de contact, inscription, acceptation de conditions ou transaction n’est effectuée."
      ]
    };

    const { data: reportId, error: reportError } = await admin.rpc("owner_agent_record_research_report", {
      p_owner_id: auth.user.id,
      p_task_id: task.id,
      p_worker_id: workerId,
      p_idea_id: taskInput.idea_id,
      p_input_snapshot: { schema_version: "v1", workstream_id: "SHARED", idea_id: taskInput.idea_id },
      p_report: report
    });
    if (reportError || !reportId) throw new Error("RESEARCH_REPORT_WRITE_FAILED");

    const completed = await finishTask("COMPLETED", JSON.stringify({
      report_id: reportId,
      verdict: report.verdict,
      evidence_count: evidence.length,
      rejected_count: rejected.length
    }), null, { report_id: reportId, verdict: report.verdict, evidence_count: evidence.length }, false);
    if (!completed) return json(409, { code: "RESEARCH_LEASE_LOST", task_id: task.id });

    return json(200, {
      task_id: task.id,
      report_id: reportId,
      status: "COMPLETED",
      verdict: report.verdict,
      evidence_count: evidence.length,
      rejected_count: rejected.length,
      spend: 0
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "RESEARCH_WORKER_FAILED";
    await finishTask("FAILED", "Le traitement de la recherche a échoué ; aucune action externe n’a été effectuée.", code.slice(0, 120), {}, true);
    console.error("Research worker failed safely.", code);
    return json(502, { code: "RESEARCH_WORKER_FAILED", task_id: task.id });
  }
});
