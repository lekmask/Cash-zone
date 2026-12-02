import { createClient } from "npm:@supabase/supabase-js@2";

type AgentSpec = {
  id: string;
  name: string;
  domain: string;
  scope: string;
  focus: string;
};

const AGENTS: AgentSpec[] = [
  {
    id: "github-code",
    name: "Ingénieur GitHub & code",
    domain: "GitHub, dépôt, branches, fichiers, dépendances, pull requests et CI",
    scope: "Ne traite que le dépôt, le code, les branches, les commits, les conflits, les dépendances, les tests et les workflows.",
    focus: "Propose des changements atomiques, des chemins précis à inspecter et des tests de non-régression."
  },
  {
    id: "supabase-data",
    name: "Architecte Supabase & données",
    domain: "PostgreSQL, Auth, RLS, Edge Functions, migrations et stockage",
    scope: "Ne traite que Supabase, le schéma, les migrations, les politiques RLS, les fonctions et la protection des données.",
    focus: "Préserve les données, exige des migrations réversibles, des sauvegardes et des tests RLS. Ne touche jamais aux soldes."
  },
  {
    id: "cloud-devops",
    name: "Ingénieur Cloud & DevOps",
    domain: "Google Cloud, Cloudflare, Vercel, IAM, WIF, CI/CD et observabilité",
    scope: "Ne traite que l'infrastructure, les identités, les permissions, les environnements, les déploiements, les logs et les coûts.",
    focus: "Privilégie le moindre privilège, les identités sans clés statiques, les environnements isolés et les déploiements progressifs."
  },
  {
    id: "security-compliance",
    name: "Architecte sécurité & conformité",
    domain: "Sécurité applicative, secrets, menaces, confidentialité et conformité",
    scope: "Ne traite que les risques, les frontières de confiance, les secrets, les autorisations, les abus et les obligations réglementaires.",
    focus: "Signale les risques bloquants, propose des contrôles vérifiables et interdit les secrets dans les prompts, logs et réponses."
  },
  {
    id: "qa-architecture",
    name: "Architecte système & assurance qualité",
    domain: "Architecture globale, contrats, dépendances, performance et tests",
    scope: "Ne traite que les interfaces entre services, les schémas de données, les contrats API, les dépendances, la performance et la validation.",
    focus: "Détecte les conflits entre équipes, définit les points de contrôle et ordonne les tâches selon leurs dépendances."
  }
];

const configuredOrigins = (Deno.env.get("OWNER_AGENT_ALLOWED_ORIGINS") || "")
  .split(",").map(value => value.trim()).filter(Boolean);
const allowedOrigins = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  ...configuredOrigins
]);
const cors = (origin: string | null) => ({
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});

function getPublishableKey() {
  const keysJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keysJson) {
    try {
      const keys = JSON.parse(keysJson) as Record<string, unknown>;
      if (typeof keys.default === "string" && keys.default.trim()) return keys.default;
      const first = Object.values(keys).find((value): value is string =>
        typeof value === "string" && Boolean(value.trim()));
      if (first) return first;
    } catch {
      console.error("Supabase publishable key map is invalid JSON.");
    }
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
}

function extractText(payload: any): string {
  return (payload.output || [])
    .filter((item: any) => item.type === "message")
    .flatMap((item: any) => item.content || [])
    .filter((item: any) => item.type === "output_text")
    .map((item: any) => item.text || "")
    .join("\n").trim();
}

async function consultAgent(
  agent: AgentSpec,
  message: string,
  model: string,
  apiKey: string,
  signal: AbortSignal
): Promise<{ id: string; name: string; ok: boolean; text: string }> {
  const instructions = [
    "Tu es un spécialiste senior de CASH ZONE, avec un niveau d'exigence comparable à une équipe d'ingénierie de premier plan.",
    "Tu n'es pas autorisé à prétendre posséder un diplôme, une certification ou une expérience personnelle réelle.",
    "Réponds en français, de manière précise, concise, technique et vérifiable.",
    agent.scope,
    agent.focus,
    "Tu travailles en parallèle avec d'autres spécialistes. Ne prends pas le périmètre d'un autre agent et ne proposes pas de modifier ses fichiers ou ressources sans accord explicite du coordinateur.",
    "Tu ne disposes d'aucun accès réel au dépôt, aux comptes cloud, aux fichiers, au terminal, aux secrets ou à la base de données dans cette requête. Ne prétends jamais les avoir consultés ou modifiés.",
    "N'invente aucun chemin, identifiant, résultat de test, journal, métrique ou source. Si une preuve manque, écris exactement 'À vérifier'.",
    "Réponds selon ce contrat : 1) Diagnostic et niveau de certitude; 2) Tâches atomiques proposées; 3) Ressources ou chemins à vérifier; 4) Dépendances et conflits possibles; 5) Risques et garde-fous; 6) Point de contrôle (checkpoint) vérifiable.",
    "Chaque tâche doit avoir un identifiant stable de forme AGENT-ID-T01, une seule responsabilité, un résultat attendu et un critère d'acceptation.",
    "Ne demande aucun secret. Aucune opération irréversible, migration, modification IAM, déploiement production, suppression ou action financière ne peut être exécutée sans approbation OWNER."
  ].join("\n");

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 650,
        instructions,
        input: `DOMAINE DE L'AGENT : ${agent.domain}\nMISSION OWNER :\n${message}`
      })
    });
    if (!response.ok) {
      console.error("Specialist provider error.", agent.id, response.status);
      return { id: agent.id, name: agent.name, ok: false, text: "Analyse indisponible pour cet agent. À relancer." };
    }
    const answer = extractText(await response.json());
    return {
      id: agent.id,
      name: agent.name,
      ok: Boolean(answer),
      text: answer || "Aucun résultat exploitable. À relancer."
    };
  } catch (error) {
    console.error("Specialist failed.", agent.id, error);
    return { id: agent.id, name: agent.name, ok: false, text: "Agent momentanément indisponible." };
  }
}

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  const json = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

  if (origin && !allowedOrigins.has(origin)) return json(403, { error: "Origine non autorisée." });
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json(405, { error: "Méthode non autorisée." });
  if (Deno.env.get("OWNER_AGENT_ENABLED") !== "true") {
    return json(503, { code: "OWNER_AGENT_DISABLED", error: "L'agent OWNER est désactivé côté serveur." });
  }

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json(401, { error: "Connexion OWNER requise." });

  const url = Deno.env.get("SUPABASE_URL");
  const publishableKey = getPublishableKey();
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  const model = Deno.env.get("OPENAI_MODEL");
  if (!url || !publishableKey || !apiKey || !model) {
    return json(503, { code: "OWNER_AGENT_CONFIG_MISSING", error: "Configuration serveur incomplète." });
  }

  const client = createClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: auth, error: authError } = await client.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: "Session invalide. Reconnecte-toi." });
  const { data: profile, error: profileError } = await client.from("profiles")
    .select("role").eq("id", auth.user.id).maybeSingle();
  if (profileError) return json(503, { error: "Impossible de vérifier les droits OWNER." });
  if (profile?.role !== "OWNER") return json(403, { error: "Accès réservé au compte OWNER." });

  let message: unknown;
  try { message = (await request.json())?.message; }
  catch { return json(400, { error: "Requête JSON invalide." }); }
  if (typeof message !== "string" || message.trim().length < 2 || message.length > 5000) {
    return json(400, { error: "La demande doit contenir entre 2 et 5000 caractères." });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    // All domain specialists run concurrently. They return proposals only; no shared writes means no file/resource collisions.
    const results = await Promise.all(AGENTS.map(agent =>
      consultAgent(agent, message.trim(), model, apiKey, controller.signal)
    ));
    const successful = results.filter(result => result.ok).length;
    const sections = results.map(result =>
      `## ${result.name} · ${result.ok ? "analyse reçue" : "indisponible"}\n${result.text}`
    );
    const coordination = [
      "## COORDINATION OWNER",
      "- Exécution parallèle : les spécialistes ont travaillé sur des périmètres séparés.",
      "- Aucun agent n'a écrit dans le dépôt, la base ou le cloud; aucune collision de modification n'est possible dans ce mode consultatif.",
      "- Avant toute exécution, le coordinateur devra créer un plan partagé, verrouiller les ressources/fichiers concernés, respecter les dépendances et demander l'approbation OWNER.",
      "- Les points de contrôle doivent être validés avant de débloquer la tâche suivante.",
      `- Agents ayant répondu : ${successful}/${AGENTS.length}.`,
      "- Les références de chemins et de ressources non confirmées sont à vérifier dans les outils connectés."
    ].join("\n");
    return json(200, {
      text: `${coordination}\n\n${sections.join("\n\n")}`,
      mode: "parallel_specialists_read_only",
      agents: results.map(({ id, name, ok }) => ({ id, name, ok })),
      completedAgents: successful,
      totalAgents: AGENTS.length,
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return json(504, { error: "Délai de coordination dépassé. Les agents n'ont pas terminé." });
    }
    console.error("Owner orchestrator failed.", error);
    return json(502, { error: "Impossible de coordonner les agents IA." });
  } finally {
    clearTimeout(timeout);
  }
});
