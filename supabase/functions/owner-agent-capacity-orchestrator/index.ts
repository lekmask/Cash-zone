import { createClient } from "npm:@supabase/supabase-js@2";
import { hasAal2 } from "../_shared/owner-mfa.ts";
import { resolveOwnerAccountId } from "../_shared/owner-account.ts";

type Json = Record<string, unknown>;
type AgentRow = {
  id: string;
  agent_key: string;
  display_name: string | null;
  agent_type: string;
  runtime_status: string;
  enabled: boolean;
  supervisor_key: string | null;
  assistant_of: string | null;
  execution_mode: string | null;
  specialty: string | null;
};
type TaskRow = {
  id: string;
  status: string;
  agent_id: string | null;
  priority: number;
  attempt_count: number;
  max_attempts: number;
  locked_by: string | null;
  lock_expires_at: string | null;
  resource_keys: string[] | null;
  depends_on: string[] | null;
  created_at: string;
  updated_at: string;
};
type LockRow = {
  task_id: string;
  resource_key: string;
  locked_by: string;
  expires_at: string;
};

const MODE = "OBSERVE_ONLY" as const;
const MAX_AGENTS = 200;
const MAX_TASKS = 250;
const MAX_LOCKS = 500;
const MAX_TREE_DEPTH = 8;
const MAX_CHILDREN = 16;
const MAX_CONCURRENT_TASKS_PER_OWNER = 2; // enforced by owner_agent_claim_task SQL
const MAX_LEASE_SECONDS = 300; // existing claim RPC upper bound

function json(status: number, body: Json, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function getPublishableKey(): string | undefined {
  const keysJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keysJson) {
    try {
      const keys = JSON.parse(keysJson) as Record<string, unknown>;
      if (typeof keys.default === "string" && keys.default.trim()) return keys.default;
      const first = Object.values(keys).find((value): value is string =>
        typeof value === "string" && Boolean(value.trim())
      );
      if (first) return first;
    } catch {
      console.error("Publishable key map is invalid JSON.");
    }
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
}

const configuredOrigins = (Deno.env.get("OWNER_AGENT_ALLOWED_ORIGINS") || "")
  .split(",").map(value => value.trim()).filter(Boolean);
const allowedOrigins = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  ...configuredOrigins
]);

function cors(origin: string | null): Record<string, string> {
  return {
    ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
}

function safeIso(value: string | null, nowMs: number): boolean {
  if (!value) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && time > nowMs;
}

function buildHierarchy(
  agents: AgentRow[],
  assistantParentById: Map<string, string>
) {
  const byId = new Map(agents.map(agent => [agent.id, agent]));
  const byKey = new Map(agents.map(agent => [agent.agent_key, agent]));
  const childrenByParent = new Map<string, AgentRow[]>();
  const parentById = new Map<string, string>();

  for (const agent of agents) {
    // The persisted assistant link is authoritative for personal AI assistants.
    // supervisor_key is the fallback for ordinary agents and sub-agents.
    const assistantParentId = assistantParentById.get(agent.id);
    const supervisorId = agent.supervisor_key ? byKey.get(agent.supervisor_key)?.id : undefined;
    const parentId = assistantParentId || supervisorId;
    if (!parentId || !byId.has(parentId) || parentId === agent.id) continue;
    parentById.set(agent.id, parentId);
    const children = childrenByParent.get(parentId) || [];
    children.push(agent);
    childrenByParent.set(parentId, children);
  }

  for (const children of childrenByParent.values()) {
    children.sort((a, b) => a.agent_key.localeCompare(b.agent_key));
  }

  const visited = new Set<string>();
  const cycleNodes = new Set<string>();
  const render = (agent: AgentRow, depth: number, ancestors: Set<string>): Json => {
    if (ancestors.has(agent.id)) {
      cycleNodes.add(agent.agent_key);
      return { id: agent.id, agent_key: agent.agent_key, cycle_detected: true, children: [] };
    }
    if (visited.has(agent.id)) {
      return { id: agent.id, agent_key: agent.agent_key, duplicate_reference: true, children: [] };
    }
    visited.add(agent.id);
    const nextAncestors = new Set(ancestors);
    nextAncestors.add(agent.id);
    const children = childrenByParent.get(agent.id) || [];
    const truncated = depth >= MAX_TREE_DEPTH || children.length > MAX_CHILDREN;
    return {
      id: agent.id,
      agent_key: agent.agent_key,
      display_name: agent.display_name,
      agent_type: agent.agent_type,
      runtime_status: agent.runtime_status,
      enabled: agent.enabled,
      execution_mode: agent.execution_mode,
      specialty: agent.specialty,
      hierarchy_relation: assistantParentById.has(agent.id) ? "PERSONAL_ASSISTANT" : "SUPERVISOR_CHILD",
      children: depth >= MAX_TREE_DEPTH
        ? []
        : children.slice(0, MAX_CHILDREN).map(child => render(child, depth + 1, nextAncestors)),
      ...(truncated ? { children_truncated: true } : {})
    };
  };

  const roots = agents.filter(agent => !parentById.has(agent.id));
  const tree = roots
    .sort((a, b) => a.agent_key.localeCompare(b.agent_key))
    .map(agent => render(agent, 0, new Set<string>()));

  // Preserve visibility of orphaned/cyclic nodes rather than silently dropping them.
  const unplaced = agents.filter(agent => !visited.has(agent.id));
  for (const agent of unplaced) tree.push(render(agent, 0, new Set<string>()));

  return {
    tree,
    agent_count: agents.length,
    linked_relationship_count: parentById.size,
    orphan_or_cycle_count: unplaced.length,
    cycle_agent_keys: [...cycleNodes]
  };
}

function buildRecommendations(
  pending: number,
  active: number,
  expiredProcessing: number,
  expiredLocks: number,
  configuredAutomation: AgentRow | undefined,
  configuredForeman: AgentRow | undefined
) {
  const recommendations: Json[] = [];

  if (expiredProcessing > 0 || expiredLocks > 0) {
    recommendations.push({
      code: "INVESTIGATE_EXPIRED_LEASES",
      priority: "HIGH",
      reason: "Des tâches ou verrous ont un bail expiré. Ne pas les réattribuer ni les supprimer automatiquement.",
      action: "OWNER_REVIEW_REQUIRED",
      automatic_action: false
    });
  }

  if (pending > 0 && active === 0) {
    const blockers = [
      !configuredAutomation || !configuredAutomation.enabled || configuredAutomation.runtime_status !== "ACTIVE"
        ? "automation_not_active"
        : null,
      !configuredForeman || !configuredForeman.enabled || configuredForeman.runtime_status !== "ACTIVE"
        ? "owner_control_agent_not_active"
        : null
    ].filter(Boolean);
    recommendations.push({
      code: blockers.length ? "QUEUE_WAITING_FOR_AUTHORIZED_RUNTIME" : "BACKLOG_READY_FOR_OWNER_REVIEW",
      priority: "MEDIUM",
      reason: blockers.length
        ? "La file contient des tâches en attente, mais les préconditions de runtime ne sont pas toutes ACTIVE."
        : "La file contient des tâches en attente et les deux rôles de runtime sont déclarés ACTIVE.",
      blockers,
      action: "OWNER_REVIEW_REQUIRED",
      automatic_action: false
    });
  }

  if (active >= MAX_CONCURRENT_TASKS_PER_OWNER) {
    recommendations.push({
      code: "OWNER_CONCURRENCY_LIMIT_REACHED",
      priority: "INFO",
      reason: "Le plafond SQL actuel de deux tâches PROCESSING par OWNER est atteint.",
      action: "HOLD_NEW_WORKER_STARTS",
      automatic_action: false
    });
  }

  if (pending === 0 && active === 0 && expiredProcessing === 0) {
    recommendations.push({
      code: "CAPACITY_STABLE_NO_BACKLOG",
      priority: "INFO",
      reason: "Aucune tâche en attente ou en cours avec bail valide n'a été observée.",
      action: "NO_CHANGE",
      automatic_action: false
    });
  }

  return recommendations;
}

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  const respond = (status: number, body: Json) => json(status, body, headers);

  if (origin && !allowedOrigins.has(origin)) return respond(403, { error: "Origine non autorisée." });
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return respond(405, { error: "Méthode non autorisée." });

  const rawBody = await request.text();
  if (rawBody.length > 1024) return respond(413, { error: "Requête trop volumineuse." });
  let payload: Json = {};
  if (rawBody.trim()) {
    try { payload = JSON.parse(rawBody); }
    catch { return respond(400, { error: "JSON invalide." }); }
  }
  const action = typeof payload.action === "string" ? payload.action : "observe";
  if (action !== "observe") {
    return respond(409, {
      mode: MODE,
      code: "CAPACITY_TRANSITIONS_DISABLED",
      error: "Cette version est strictement OBSERVE_ONLY. Aucune transition, activation, suspension, drain ou modification de lease n'est exécutable."
    });
  }

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return respond(401, { error: "Session OWNER requise." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = getPublishableKey();
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !publishableKey || !serviceRoleKey) {
    return respond(503, { code: "CAPACITY_CONFIG_MISSING", error: "Configuration serveur incomplète." });
  }

  const userClient = createClient(supabaseUrl, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return respond(401, { error: "Session invalide." });

  const { data: profile, error: profileError } = await userClient.from("profiles")
    .select("role").eq("id", auth.user.id).maybeSingle();
  if (profileError) return respond(503, { error: "Vérification du rôle OWNER indisponible." });
  if (profile?.role !== "OWNER") return respond(403, { error: "Accès réservé à OWNER." });
  if (!hasAal2(token)) return respond(403, {
    code: "OWNER_MFA_REQUIRED",
    error: "AAL2 est requis pour consulter le gestionnaire de capacité OWNER."
  });

  const ownerId = await resolveOwnerAccountId(userClient);
  if (!ownerId) return respond(403, { code: "OWNER_ACCOUNT_UNAVAILABLE", error: "Espace OWNER canonique indisponible." });

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const [agentsResult, tasksResult, locksResult, linksResult] = await Promise.all([
    admin.from("ai_agent_registry")
      .select("id,agent_key,display_name,agent_type,runtime_status,enabled,supervisor_key,assistant_of,execution_mode,specialty")
      .eq("owner_id", ownerId).order("agent_key").limit(MAX_AGENTS),
    admin.from("owner_agent_tasks")
      .select("id,status,agent_id,priority,attempt_count,max_attempts,locked_by,lock_expires_at,resource_keys,depends_on,created_at,updated_at")
      .eq("owner_id", ownerId).order("created_at", { ascending: true }).limit(MAX_TASKS),
    admin.from("owner_agent_resource_locks")
      .select("task_id,resource_key,locked_by,expires_at")
      .eq("owner_id", ownerId).order("expires_at", { ascending: true }).limit(MAX_LOCKS),
    admin.from("ai_agent_assistant_links")
      .select("assistant_agent_id,primary_agent_id")
      .eq("owner_id", ownerId).limit(MAX_AGENTS)
  ]);

  if (agentsResult.error || tasksResult.error || locksResult.error || linksResult.error) {
    console.error("Capacity observer could not read one or more governed sources.");
    return respond(503, {
      code: "CAPACITY_SNAPSHOT_INCOMPLETE",
      error: "Lecture partielle impossible : aucune recommandation n'a été calculée.",
      sources: {
        agent_registry: !agentsResult.error,
        task_queue: !tasksResult.error,
        resource_leases: !locksResult.error,
        assistant_links: !linksResult.error
      }
    });
  }

  const agents = (agentsResult.data || []) as AgentRow[];
  const tasks = (tasksResult.data || []) as TaskRow[];
  const locks = (locksResult.data || []) as LockRow[];
  const now = Date.now();
  const activeTasks = tasks.filter(task => task.status === "PROCESSING" && safeIso(task.lock_expires_at, now));
  const expiredProcessingTasks = tasks.filter(task =>
    task.status === "PROCESSING" && !safeIso(task.lock_expires_at, now)
  );
  const pendingTasks = tasks.filter(task => task.status === "REQUESTED");
  const activeLocks = locks.filter(lock => safeIso(lock.expires_at, now));
  const expiredLocks = locks.filter(lock => !safeIso(lock.expires_at, now));

  const assistantParentById = new Map<string, string>();
  for (const link of linksResult.data || []) {
    if (typeof link.assistant_agent_id === "string" && typeof link.primary_agent_id === "string") {
      assistantParentById.set(link.assistant_agent_id, link.primary_agent_id);
    }
  }

  const hierarchy = buildHierarchy(agents, assistantParentById);
  const byKey = new Map(agents.map(agent => [agent.agent_key, agent]));
  const workerRows = activeTasks.map(task => ({
    task_id: task.id,
    worker_id: task.locked_by,
    assigned_agent: task.agent_id,
    assigned_agent_status: task.agent_id ? byKey.get(task.agent_id)?.runtime_status || "UNRESOLVED" : "UNASSIGNED",
    lease_expires_at: task.lock_expires_at,
    seconds_until_lease_expiry: Math.max(0, Math.floor((Date.parse(task.lock_expires_at || "") - now) / 1000)),
    resource_keys: task.resource_keys || [],
    priority: task.priority,
    attempt_count: task.attempt_count,
    max_attempts: task.max_attempts
  }));

  const automation = byKey.get("automation");
  const foreman = byKey.get("owner-control-agent");
  const recommendations = buildRecommendations(
    pendingTasks.length,
    activeTasks.length,
    expiredProcessingTasks.length,
    expiredLocks.length,
    automation,
    foreman
  );

  return respond(200, {
    ok: true,
    mode: MODE,
    observed_at: new Date(now).toISOString(),
    owner_workspace: "canonical",
    hierarchy,
    queue: {
      observed_task_count: tasks.length,
      truncated: tasks.length === MAX_TASKS,
      by_status: tasks.reduce((counts: Record<string, number>, task) => {
        counts[task.status] = (counts[task.status] || 0) + 1;
        return counts;
      }, {}),
      pending_requested: pendingTasks.length,
      processing_with_valid_lease: activeTasks.length,
      processing_with_expired_or_missing_lease: expiredProcessingTasks.length,
      max_processing_per_owner: MAX_CONCURRENT_TASKS_PER_OWNER,
      worker_slots_remaining: Math.max(0, MAX_CONCURRENT_TASKS_PER_OWNER - activeTasks.length),
      workers: workerRows,
      resource_leases: {
        observed_count: locks.length,
        active: activeLocks.length,
        expired: expiredLocks.length,
        truncated: locks.length === MAX_LOCKS
      }
    },
    runtime_readiness: {
      automation: automation ? { enabled: automation.enabled, runtime_status: automation.runtime_status } : null,
      owner_control_agent: foreman ? { enabled: foreman.enabled, runtime_status: foreman.runtime_status } : null,
      note: "Les grants de permissions ne valent pas activation. Le worker existant conserve ses contrôles indépendants."
    },
    recommendations,
    transition_governance: {
      executable_transitions: [],
      pending_owner_approval: true,
      required_for_future_transition: [
        "OWNER profile verified by Supabase Auth",
        "AAL2 verified on the same validated JWT",
        "canonical OWNER workspace resolved",
        "explicit transition-specific permission grant",
        "one-time approval_id bound to target, from_state, to_state and expiry",
        "append-only audit event committed atomically with the transition",
        "precondition re-check under transaction/lease before applying"
      ],
      prepared_transition_types: [
        "START_WORKER",
        "DRAIN_WORKER",
        "SUSPEND_AGENT",
        "RESUME_AGENT",
        "CHANGE_CAPACITY_LIMIT"
      ],
      invariant: "No transition may revoke or rewrite an existing task lease. Drain stops new claims and lets valid in-flight leases finish."
    },
    safety: {
      queue_claimed: false,
      leases_created_or_extended: false,
      tasks_modified: false,
      agents_activated_or_suspended: false,
      permissions_modified: false,
      database_writes: false
    }
  });
});
