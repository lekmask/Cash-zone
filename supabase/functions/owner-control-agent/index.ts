import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set(
  (Deno.env.get("OWNER_AGENT_ALLOWED_ORIGINS") || "https://cash-zone-krs93bangbang-8237.vercel.app")
    .split(",").map(value => value.trim()).filter(Boolean)
);

const corsHeadersFor = (origin: string | null) => ({
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeadersFor(null), "Content-Type": "application/json" }
  });

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const corsHeaders = corsHeadersFor(origin);
  if (origin && !allowedOrigins.has(origin)) return json(403, { error: "Origine non autorisée." });
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Méthode non autorisée." });

  // The endpoint is deliberately disabled until the OWNER enables it in Edge Function secrets.
  if (Deno.env.get("OWNER_AGENT_ENABLED") !== "true") {
    return json(503, { error: "L’agent OWNER n’est pas encore activé côté serveur." });
  }

  const authorization = request.headers.get("Authorization");
  const token = authorization?.match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!token) return json(401, { error: "Connexion OWNER requise." });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  const model = Deno.env.get("OPENAI_MODEL");
  if (!url || !anonKey || !apiKey || !model) {
    return json(503, { error: "Configuration serveur incomplète. Aucun secret ne doit être transmis depuis le navigateur." });
  }

  const client = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: authData, error: authError } = await client.auth.getUser(token);
  if (authError || !authData.user) return json(401, { error: "Session invalide. Reconnecte-toi." });

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("role")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (profileError) {
    console.error("Owner agent role lookup failed.", profileError.code);
    return json(503, { error: "Impossible de vérifier les droits OWNER." });
  }
  if (profile?.role !== "OWNER") return json(403, { error: "Accès réservé au compte OWNER." });

  let prompt: unknown;
  try {
    prompt = (await request.json())?.message;
  } catch {
    return json(400, { error: "Requête JSON invalide." });
  }
  if (typeof prompt !== "string" || prompt.trim().length < 2 || prompt.length > 5000) {
    return json(400, { error: "La demande doit contenir entre 2 et 5000 caractères." });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 1200,
        instructions: [
          "Tu es l'agent central d'exploitation de CASH ZONE. Tu réponds en français.",
          "Cette première version est strictement en lecture seule : tu ne disposes d'aucun outil d'exécution.",
          "Tu peux analyser les informations fournies par l'OWNER et rédiger un plan précis, mais ne prétends jamais avoir inspecté un service, lu un secret, modifié du code, créé un token, lancé un test ou déployé.",
          "Ne demande jamais de mot de passe, token, clé API, clé service_role, code de récupération ou données bancaires.",
          "Ne propose jamais de placer des secrets dans VITE_*, le navigateur, Git ou un prompt.",
          "Les changements de production, migrations, permissions, opérations financières, retraits et décisions réglementaires nécessitent une approbation humaine explicite.",
          "Les tokens doivent venir d'intégrations OAuth ou de secrets serveur à privilèges minimaux; l'agent ne peut pas s'accorder des droits.",
          "Ne modifie jamais des soldes ni des données financières. Ne recommande pas d'activer des paiements ou jeux d'argent réels sans fournisseur autorisé et validation juridique.",
          "Sépare les faits vérifiés des hypothèses et indique exactement quelles connexions ou vérifications manquent.",
          "Quand l'OWNER demande une action non disponible, explique la dépendance manquante sans inventer de résultat."
        ].join(" "),
        input: prompt.trim()
      })
    });
    if (!response.ok) {
      console.error("Owner agent provider error.", response.status);
      return json(response.status === 429 ? 429 : 502, {
        error: response.status === 429 ? "Limite du fournisseur IA atteinte." : "Le fournisseur IA est momentanément indisponible."
      });
    }
    const result = await response.json();
    const text = (result.output || [])
      .filter((item: { type?: string }) => item.type === "message")
      .flatMap((item: { content?: Array<{ type?: string; text?: string }> }) => item.content || [])
      .filter((part: { type?: string }) => part.type === "output_text")
      .map((part: { text?: string }) => part.text || "")
      .join("\n")
      .trim();
    if (!text) return json(502, { error: "L’agent n’a pas produit de réponse exploitable." });
    return json(200, { text, mode: "read_only", createdAt: new Date().toISOString() });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return json(504, { error: "L’analyse a dépassé le délai autorisé." });
    }
    console.error("Owner agent failed.", error);
    return json(502, { error: "Impossible de joindre le service IA." });
  } finally {
    clearTimeout(timeout);
  }
});
