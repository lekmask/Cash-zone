import { createClient } from "npm:@supabase/supabase-js@2";

const AUTH_URL = Deno.env.get("BLOMP_AUTH_URL") || "https://authenticate.blomp.com";
const CONTAINER = Deno.env.get("BLOMP_CONTAINER") || "cash-zone-memory";
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const ALLOWED_ORIGINS = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev"
]);

const cors = (origin: string | null) => ({
  ...(origin && ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});

const publishableKey = () => {
  const map = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (map) {
    try {
      const parsed = JSON.parse(map) as Record<string, unknown>;
      if (typeof parsed.default === "string") return parsed.default;
      const first = Object.values(parsed).find((v): v is string => typeof v === "string" && !!v);
      if (first) return first;
    } catch { /* use legacy key below */ }
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
};

type SwiftSession = { token: string; storageUrl: string };

async function authenticateBlomp(): Promise<SwiftSession> {
  const username = Deno.env.get("BLOMP_USERNAME");
  const password = Deno.env.get("BLOMP_PASSWORD");
  if (!username || !password) throw new Error("BLOMP_CREDENTIALS_MISSING");

  const response = await fetch(AUTH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      auth: {
        tenantName: "storage",
        passwordCredentials: { username, password }
      }
    }),
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) {
    console.error("Blomp identity authentication failed:", response.status);
    throw new Error("BLOMP_AUTH_FAILED");
  }
  const payload = await response.json();
  const token = payload?.access?.token?.id;
  const endpoints = payload?.access?.serviceCatalog?.flatMap((service: any) =>
    service.type === "object-store" ? service.endpoints || [] : []
  ) || [];
  const endpoint = endpoints.find((item: any) => item.publicURL)?.publicURL;
  if (typeof token !== "string" || typeof endpoint !== "string") {
    throw new Error("BLOMP_SWIFT_CATALOG_INVALID");
  }

  const parsed = new URL(endpoint);
  // Never send storage tokens or user files over cleartext HTTP.
  if (parsed.protocol !== "https:") throw new Error("BLOMP_STORAGE_ENDPOINT_NOT_HTTPS");
  return { token, storageUrl: endpoint.replace(/\/$/, "") };
}

function objectUrl(storageUrl: string, objectName = "") {
  const safeContainer = encodeURIComponent(CONTAINER);
  const safeObject = objectName.split("/").map(encodeURIComponent).join("/");
  return `${storageUrl}/${safeContainer}${safeObject ? `/${safeObject}` : ""}`;
}

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  const json = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

  if (origin && !ALLOWED_ORIGINS.has(origin)) return json(403, { error: "Origine non autorisée." });
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json(405, { error: "Méthode non autorisée." });

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const url = Deno.env.get("SUPABASE_URL");
  const key = publishableKey();
  if (!token || !url || !key) return json(401, { error: "Session ou configuration Supabase manquante." });

  const authClient = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: auth, error: authError } = await authClient.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: "Session invalide. Reconnecte-toi." });

  const userClient = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: profile, error: roleError } = await userClient
    .from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
  if (roleError) return json(503, { error: "Vérification OWNER indisponible." });
  if (profile?.role !== "OWNER") return json(403, { error: "Fonction réservée au compte OWNER." });

  let body: any;
  try { body = await request.json(); } catch { return json(400, { error: "JSON invalide." }); }
  const action = body?.action;
  if (!["test", "list", "upload", "download", "delete"].includes(action)) {
    return json(400, { error: "Action inconnue." });
  }

  try {
    const swift = await authenticateBlomp();
    const headers = { "X-Auth-Token": swift.token };
    const containerUrl = objectUrl(swift.storageUrl);

    if (action === "test") {
      const response = await fetch(containerUrl, { method: "GET", headers, signal: AbortSignal.timeout(15000) });
      if (!response.ok && response.status !== 404) throw new Error("BLOMP_CONTAINER_CHECK_FAILED");
      return json(200, { connected: true, containerExists: response.ok, container: CONTAINER, protocol: "OpenStack Swift HTTPS" });
    }

    if (action === "list") {
      const response = await fetch(`${containerUrl}?format=json&prefix=memory%2F`, {
        headers, signal: AbortSignal.timeout(15000)
      });
      if (!response.ok && response.status !== 404) throw new Error("BLOMP_LIST_FAILED");
      const items = response.status === 404 ? [] : await response.json();
      return json(200, { items: (Array.isArray(items) ? items : []).map((item: any) => ({
        name: item.name, bytes: item.bytes, lastModified: item.last_modified, contentType: item.content_type
      })) });
    }

    const name = typeof body?.name === "string" ? body.name : "";
    if (!name || name.length > 180 || name.startsWith("/") || name.split("/").includes("..") || !name.startsWith("memory/")) {
      return json(400, { error: "Nom de fichier invalide. Le chemin doit commencer par memory/." });
    }
    const target = objectUrl(swift.storageUrl, name);

    if (action === "upload") {
      if (typeof body?.base64 !== "string" || body.base64.length > Math.ceil(MAX_UPLOAD_BYTES * 4 / 3) + 8) {
        return json(413, { error: "Fichier trop volumineux (maximum 4 Mio)." });
      }
      const binary = atob(body.base64);
      if (binary.length > MAX_UPLOAD_BYTES) return json(413, { error: "Fichier trop volumineux (maximum 4 Mio)." });
      const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      const response = await fetch(target, {
        method: "PUT", headers: { ...headers, "Content-Type": "application/octet-stream" },
        body: bytes, signal: AbortSignal.timeout(30000)
      });
      if (!response.ok) throw new Error("BLOMP_UPLOAD_FAILED");
      return json(200, { uploaded: true, name, bytes: bytes.length });
    }

    if (action === "download") {
      const response = await fetch(target, { headers, signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(response.status === 404 ? "BLOMP_FILE_NOT_FOUND" : "BLOMP_DOWNLOAD_FAILED");
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length > MAX_UPLOAD_BYTES) return json(413, { error: "Téléchargement limité à 4 Mio par opération." });
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return json(200, { name, base64: btoa(binary), bytes: bytes.length });
    }

    const response = await fetch(target, { method: "DELETE", headers, signal: AbortSignal.timeout(15000) });
    if (!response.ok && response.status !== 404) throw new Error("BLOMP_DELETE_FAILED");
    return json(200, { deleted: true, name });
  } catch (error) {
    const code = error instanceof Error ? error.message : "BLOMP_UNKNOWN_ERROR";
    const messages: Record<string, string> = {
      BLOMP_CREDENTIALS_MISSING: "Identifiants Blomp non configurés dans les secrets Supabase.",
      BLOMP_AUTH_FAILED: "Blomp a refusé l'authentification. Vérifie les identifiants.",
      BLOMP_SWIFT_CATALOG_INVALID: "Blomp n'a pas fourni d'endpoint Swift exploitable.",
      BLOMP_STORAGE_ENDPOINT_NOT_HTTPS: "Connexion bloquée : Blomp a renvoyé un endpoint de stockage sans HTTPS. Aucun fichier ni jeton ne sera transmis en clair.",
      BLOMP_CONTAINER_CHECK_FAILED: "Impossible de vérifier le conteneur Blomp.",
      BLOMP_LIST_FAILED: "Impossible de lire la liste des fichiers Blomp.",
      BLOMP_UPLOAD_FAILED: "Envoi du fichier vers Blomp impossible.",
      BLOMP_FILE_NOT_FOUND: "Fichier introuvable sur Blomp.",
      BLOMP_DOWNLOAD_FAILED: "Téléchargement depuis Blomp impossible.",
      BLOMP_DELETE_FAILED: "Suppression du fichier Blomp impossible."
    };
    console.error("Blomp storage operation failed:", code);
    return json(code === "BLOMP_CREDENTIALS_MISSING" ? 503 : 502, {
      code, error: messages[code] || "Le stockage Blomp est momentanément indisponible."
    });
  }
});
