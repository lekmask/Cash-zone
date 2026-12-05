import { createClient } from "npm:@supabase/supabase-js@2";
import { generateFreeAI } from "../_shared/ai-provider.js";

const ALLOWED_ORIGINS = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev"
]);
const cors = (origin: string | null) => ({
  ...(origin && ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Cache-Control": "no-store"
});
const getPublishableKey = () => {
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (raw) {
    try {
      const keys = JSON.parse(raw) as Record<string, unknown>;
      if (typeof keys.default === "string" && keys.default.trim()) return keys.default;
      const first = Object.values(keys).find((value): value is string => typeof value === "string" && !!value.trim());
      if (first) return first;
    } catch { console.error("Invalid publishable key map."); }
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
};
const weatherLabel = (code: number) => {
  if (code === 0) return "ciel dégagé";
  if ([1, 2, 3].includes(code)) return "éclaircies et nuages";
  if ([45, 48].includes(code)) return "brouillard";
  if ([51, 53, 55, 56, 57].includes(code)) return "bruine";
  if ([61, 63, 65, 66, 67].includes(code)) return "pluie";
  if ([71, 73, 75, 77].includes(code)) return "neige";
  if ([80, 81, 82].includes(code)) return "averses";
  if ([85, 86].includes(code)) return "averses de neige";
  if ([95, 96, 99].includes(code)) return "orage";
  return "conditions variables";
};
const readBoundedJson = async (request: Request, maxBytes: number): Promise<Record<string, unknown>> => {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("INVALID_BODY");
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("BODY_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  const parsed = JSON.parse(new TextDecoder().decode(bytes));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("INVALID_BODY");
  return parsed as Record<string, unknown>;
};
const json = (status: number, body: Record<string, unknown>, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  if (origin && !ALLOWED_ORIGINS.has(origin)) return json(403, { error: "Origine non autorisée." }, headers);
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json(405, { error: "Méthode non autorisée." }, headers);

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json(401, { error: "Connecte-toi pour demander une analyse." }, headers);

  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json(415, { error: "Content-Type application/json requis." }, headers);
  }
  let body: Record<string, unknown>;
  try {
    body = await readBoundedJson(request, 4096);
  } catch (error) {
    if (error instanceof Error && error.message === "BODY_TOO_LARGE") {
      return json(413, { error: "Requête trop volumineuse (4 Ko maximum)." }, headers);
    }
    return json(400, { error: "Requête JSON invalide." }, headers);
  }
  const domain = body.domain;
  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (!["Météo", "Sport"].includes(String(domain))) return json(400, { error: "Domaine invalide." }, headers);
  if (question.length < 2 || question.length > 120) return json(400, { error: "Indique une ville ou un sujet de 2 à 120 caractères." }, headers);

  if (domain === "Sport") {
    return json(503, {
      code: "SPORT_DATA_SOURCE_NOT_CONNECTED",
      error: "Les pronostics sportifs restent désactivés tant qu’une source sportive officielle ou licenciée n’est pas raccordée. Aucun pronostic n’est inventé."
    }, headers);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = getPublishableKey();
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !publishableKey || !serviceRoleKey) {
    return json(503, { error: "La configuration serveur de l’agent météo est incomplète." }, headers);
  }

  const authClient = createClient(supabaseUrl, publishableKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json(401, { error: "Session expirée. Reconnecte-toi." }, headers);

  const userClient = createClient(supabaseUrl, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: quota, error: quotaError } = await userClient.rpc("consume_prediction_agent_quota");
  if (quotaError) return json(503, { error: "Le quota quotidien des analyses n’est pas disponible." }, headers);
  if (quota !== true) return json(429, { error: "Limite atteinte : 10 analyses par jour." }, headers);

  const locationName = question.split(",")[0].trim();
  const geocodeUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
  geocodeUrl.search = new URLSearchParams({ name: locationName, count: "1", language: "fr", format: "json" }).toString();

  try {
    const geocodeResponse = await fetch(geocodeUrl, { signal: AbortSignal.timeout(12000) });
    if (!geocodeResponse.ok) return json(502, { error: "Le service de géolocalisation météo est indisponible." }, headers);
    const geocode = await geocodeResponse.json();
    const place = geocode?.results?.[0];
    if (!place || !Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) {
      return json(404, { error: "Ville introuvable. Indique une ville plus précise, par exemple « Tarbes, France »." }, headers);
    }

    const forecastUrl = new URL("https://api.open-meteo.com/v1/forecast");
    forecastUrl.search = new URLSearchParams({
      latitude: String(place.latitude),
      longitude: String(place.longitude),
      daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max",
      forecast_days: "3",
      timezone: "auto"
    }).toString();
    const forecastResponse = await fetch(forecastUrl, { signal: AbortSignal.timeout(12000) });
    if (!forecastResponse.ok) return json(502, { error: "Le service de prévisions météo est indisponible." }, headers);
    const forecast = await forecastResponse.json();
    const daily = forecast?.daily;
    if (!Array.isArray(daily?.time) || daily.time.length < 1) return json(502, { error: "Aucune prévision exploitable n’a été reçue." }, headers);

    const days: Array<{ date: string; conditions: string; minC: number | null | undefined; maxC: number | null | undefined; precipitationProbability: number | null | undefined; maxWindKmh: number | null | undefined }> = daily.time.map((date: string, index: number) => ({
      date,
      conditions: weatherLabel(Number(daily.weather_code?.[index])),
      minC: daily.temperature_2m_min?.[index],
      maxC: daily.temperature_2m_max?.[index],
      precipitationProbability: daily.precipitation_probability_max?.[index],
      maxWindKmh: daily.wind_speed_10m_max?.[index]
    }));
    const placeLabel = [place.name, place.admin1, place.country].filter(Boolean).join(", ");
    const summary = days.map(day =>
      `• ${day.date} : ${day.conditions}, ${day.minC} à ${day.maxC} °C, risque de précipitations ${day.precipitationProbability ?? "non renseigné"} %, vent maximal ${day.maxWindKmh ?? "non renseigné"} km/h.`
    ).join("\n");
    let text = `Prévision météo pour ${placeLabel} (3 jours)\n\n${summary}\n\nLecture : ces valeurs sont des prévisions de modèle, pas des certitudes. Le risque de pluie est la probabilité maximale quotidienne fournie par la source. Vérifie les alertes officielles avant une activité exposée.`;
    let mode = "source_only";

    const provider = Deno.env.get("AI_PROVIDER");
    const model = Deno.env.get("AI_MODEL");
    const apiKey = Deno.env.get("AI_API_KEY");
    if (provider && model && (["groq", "openrouter"].includes(provider) ? !!apiKey : true)) {
      try {
        const ai = await generateFreeAI({
          instructions: "Tu es un analyste météo prudent. Résume exclusivement les données météo structurées fournies. Ne crée aucune donnée, probabilité ou alerte absente des données. Réponds en français et indique les limites.",
          input: `Lieu : ${placeLabel}\nDonnées quotidiennes : ${JSON.stringify(days)}`,
          maxOutputTokens: 450,
          signal: AbortSignal.timeout(20000),
          authToken: token
        });
        text = ai.text;
        mode = "ai_with_official_data";
      } catch {
        // Keep the factual source-only report if the optional free AI provider is unavailable.
      }
    }

    const citations = [
      { title: "Prévisions Open-Meteo", url: forecastUrl.toString() },
      { title: "Documentation et modèle Open-Meteo", url: "https://open-meteo.com/" }
    ];
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error: saveError } = await admin.from("prediction_runs").insert({
      user_id: authData.user.id,
      domain: "Météo",
      question,
      source_data: { location: placeLabel, days },
      prediction_text: text,
      citations
    });
    if (saveError) {
      console.error("Could not save prediction run.", saveError);
      return json(503, { error: "La prévision a été calculée mais son enregistrement sécurisé a échoué. Réessaie." }, headers);
    }

    return json(200, {
      text,
      citations,
      mode,
      createdAt: new Date().toISOString(),
      confidence: "Prévision de modèle, non garantie",
      source: "Open-Meteo"
    }, headers);
  } catch (error) {
    console.error("Weather prediction failed.", error);
    return json(502, { error: "Impossible de récupérer les prévisions météo pour le moment." }, headers);
  }
});
