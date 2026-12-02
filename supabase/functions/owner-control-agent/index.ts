import { createClient } from "npm:@supabase/supabase-js@2";

const hasFreshAal2 = (jwt: string): boolean => {
  try {
    const part = jwt.split(".")[1];
    if (!part) return false;
    const payload = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")));
    const now = Math.floor(Date.now() / 1000);
    const recentTotp = Array.isArray(payload.amr) && payload.amr.some((item: { method?: unknown; timestamp?: unknown }) =>
      item.method === "totp" && typeof item.timestamp === "number" &&
      Number.isFinite(item.timestamp) && item.timestamp <= now + 30 && now - item.timestamp <= 300
    );
    return payload.aal === "aal2" && recentTotp;
  } catch {
    return false;
  }
};

const getSupabasePublishableKey = () => {
  const keysJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keysJson) {
    try {
      const keys = JSON.parse(keysJson) as Record<string, unknown>;
      if (typeof keys.default === "string" && keys.default.trim()) return keys.default;
      const firstKey = Object.values(keys).find(
        (value): value is string => typeof value === "string" && Boolean(value.trim())
      );
      if (firstKey) return firstKey;
    } catch {
      console.error("Supabase publishable key map is invalid JSON.");
    }
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
};
const configuredOrigins = (Deno.env.get("OWNER_AGENT_ALLOWED_ORIGINS") || "")
  .split(",").map(value => value.trim()).filter(Boolean);
const allowedOrigins = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  "https://cash-zone-krs93bangbang-8237.vercel.app",
  ...configuredOrigins
]);
const cors = (origin: string | null) => ({
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin"
});
Deno.serve(async request => {
  const origin=request.headers.get("Origin"), headers=cors(origin);
  const json=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:{...headers,"Content-Type":"application/json"}});
  if(origin&&!allowedOrigins.has(origin))return json(403,{error:"Origine non autorisée."});
  if(request.method==="OPTIONS")return new Response("ok",{headers});
  if(request.method!=="POST")return json(405,{error:"Méthode non autorisée."});
  if(Deno.env.get("OWNER_AGENT_ENABLED")!=="true")return json(503,{code:"OWNER_AGENT_DISABLED",error:"L’agent OWNER est désactivé côté serveur. Active OWNER_AGENT_ENABLED=true dans les secrets Supabase après vérification de la configuration IA."});
  const token=request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if(!token)return json(401,{error:"Connexion OWNER requise."});
  if(!hasFreshAal2(token))return json(401,{code:"FRESH_MFA_REQUIRED",error:"Une vérification MFA récente est requise pour l’assistant OWNER."});
  const url=Deno.env.get("SUPABASE_URL"), anon=getSupabasePublishableKey();
  const apiKey=Deno.env.get("OPENAI_API_KEY"),model=Deno.env.get("OPENAI_MODEL");
  const missingConfig = [!url && "SUPABASE_URL", !anon && "SUPABASE_ANON_KEY ou SUPABASE_PUBLISHABLE_KEY", !apiKey && "OPENAI_API_KEY", !model && "OPENAI_MODEL"].filter(Boolean);
  if(!url||!anon||!apiKey||!model)return json(503,{code:"OWNER_AGENT_CONFIG_MISSING",error:`Configuration serveur incomplète : ${missingConfig.join(", ")}.`});
  const client=createClient(url,anon,{auth:{autoRefreshToken:false,persistSession:false},global:{headers:{Authorization:`Bearer ${token}`}}});
  const {data:auth,error:authError}=await client.auth.getUser(token);
  if(authError||!auth.user)return json(401,{error:"Session invalide. Reconnecte-toi."});
  const {data:profile,error:profileError}=await client.from("profiles").select("role").eq("id",auth.user.id).maybeSingle();
  if(profileError)return json(503,{error:"Impossible de vérifier les droits OWNER."});
  if(profile?.role!=="OWNER")return json(403,{error:"Accès réservé au compte OWNER."});
  let prompt:unknown;try{prompt=(await request.json())?.message;}catch{return json(400,{error:"Requête JSON invalide."});}
  if(typeof prompt!=="string"||prompt.trim().length<2||prompt.length>5000)return json(400,{error:"La demande doit contenir entre 2 et 5000 caractères."});
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),45000);
  try{
    const response=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{Authorization:`Bearer ${apiKey}`,"Content-Type":"application/json"},signal:controller.signal,
      body:JSON.stringify({model,store:false,max_output_tokens:1200,instructions:[
        "Tu es l'agent central CASH ZONE. Réponds en français.",
        "Tu es strictement en lecture seule et ne disposes d'aucun outil d'exécution.",
        "Ne prétends jamais avoir inspecté un service, lu un secret, modifié du code, lancé un test ou déployé.",
        "Ne demande jamais de mot de passe, token, clé API, code de récupération ou données bancaires.",
        "Les changements de production, migrations, permissions et opérations financières exigent une approbation humaine explicite.",
        "Ne modifie jamais les soldes et n'active pas les paiements ou jeux d'argent réels sans fournisseur autorisé et validation réglementaire.",
        "Sépare les faits vérifiés des hypothèses et indique les dépendances manquantes."
      ].join(" "),input:prompt.trim()})});
    if(!response.ok){console.error("Owner agent provider error.",response.status);return json(response.status===429?429:502,{error:response.status===429?"Limite IA atteinte.":"Fournisseur IA indisponible."});}
    const result=await response.json();
    const answer=(result.output||[]).filter((x:{type?:string})=>x.type==="message").flatMap((x:{content?:Array<{type?:string;text?:string}>})=>x.content||[]).filter((x:{type?:string})=>x.type==="output_text").map((x:{text?:string})=>x.text||"").join("\n").trim();
    if(!answer)return json(502,{error:"L’agent n’a pas produit de réponse exploitable."});
    return json(200,{text:answer,mode:"read_only",createdAt:new Date().toISOString()});
  }catch(error){if(error instanceof DOMException&&error.name==="AbortError")return json(504,{error:"Délai d’analyse dépassé."});console.error("Owner agent failed.",error);return json(502,{error:"Impossible de joindre le service IA."});}
  finally{clearTimeout(timeout);}
});
