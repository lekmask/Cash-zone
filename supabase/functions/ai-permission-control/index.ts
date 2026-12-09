import { createClient } from "npm:@supabase/supabase-js@2";
import { hasAal2 } from "../_shared/owner-mfa.ts";

const env=(key:string)=>Deno.env.get(key)||"";
const allowedOrigins=new Set(["https://lekmask.github.io","https://cash-zone.krs93bangbang.workers.dev",...env("AI_PERMISSION_ALLOWED_ORIGINS").split(",").map(x=>x.trim()).filter(Boolean)]);
const headers=(origin:string|null)=>({...origin&&allowedOrigins.has(origin)?{"Access-Control-Allow-Origin":origin}:{},
  "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"});
const reply=(status:number,body:Record<string,unknown>,origin:string|null)=>new Response(JSON.stringify(body),{status,headers:{...headers(origin),"Content-Type":"application/json"}});

function freshAal2(jwt:string):boolean{
  try{const part=jwt.split(".")[1];if(!part)return false;const p=JSON.parse(atob(part.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(part.length/4)*4,"=")));
    const now=Math.floor(Date.now()/1000);return p.aal==="aal2"&&Number.isInteger(p.auth_time)&&p.auth_time<=now+30&&now-p.auth_time<=300;
  }catch{return false;}
}
Deno.serve(async req=>{
  const origin=req.headers.get("Origin");
  if(origin&&!allowedOrigins.has(origin))return reply(403,{error:"Origine non autorisée."},origin);
  if(req.method==="OPTIONS")return new Response("ok",{headers:headers(origin)});
  if(req.method!=="POST")return reply(405,{error:"Méthode non autorisée."},origin);
  const url=env("SUPABASE_URL"),anon=env("SUPABASE_ANON_KEY")||env("SUPABASE_PUBLISHABLE_KEY"),service=env("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!anon||!service)return reply(503,{error:"Service de gouvernance non configuré côté serveur."},origin);
  const token=req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if(!token)return reply(401,{error:"Session OWNER requise."},origin);
  const auth=createClient(url,anon,{auth:{autoRefreshToken:false,persistSession:false},global:{headers:{Authorization:`Bearer ${token}`}}});
  const {data:userData,error:authError}=await auth.auth.getUser(token);
  if(authError||!userData.user)return reply(401,{error:"Session invalide."},origin);
  const admin=createClient(url,service,{auth:{autoRefreshToken:false,persistSession:false}});
  const {data:profile,error:profileError}=await admin.from("profiles").select("role,display_name").eq("id",userData.user.id).maybeSingle();
  if(profileError)return reply(503,{error:"Vérification OWNER indisponible."},origin);
  if(profile?.role!=="OWNER")return reply(403,{error:"Accès réservé à OWNER."},origin);
  if(!(req.headers.get("Content-Type")||"").toLowerCase().includes("application/json"))return reply(415,{error:"JSON requis."},origin);
  let body:Record<string,unknown>;
  try{const raw=await req.text();if(new TextEncoder().encode(raw).byteLength>256_000)return reply(413,{error:"Requête trop volumineuse."},origin);
    const parsed=JSON.parse(raw);if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))return reply(400,{error:"Objet JSON invalide."},origin);body=parsed;
  }catch{return reply(400,{error:"JSON invalide."},origin);}
  if(body.action==="identity"){
    return reply(200,{ok:true,role:profile.role,display_name:profile.display_name||null},origin);
  }
  const {data:canonicalOwnerId,error:ownerAccountError}=await auth.rpc("current_owner_account_id");
  if(ownerAccountError||typeof canonicalOwnerId!=="string")return reply(403,{code:"OWNER_ACCOUNT_UNAVAILABLE",error:"Espace OWNER partagé indisponible ou MFA AAL2 manquante."},origin);
  if(body.action==="status"){
    const [{count:agents, error:aErr},{count:grants,error:gErr}] = await Promise.all([
      admin.from("ai_agent_registry").select("id",{count:"exact",head:true}).eq("owner_id",canonicalOwnerId),
      admin.from("ai_agent_permission_grants").select("id",{count:"exact",head:true}).eq("owner_id",canonicalOwnerId)
    ]);
    if(aErr||gErr)return reply(503,{error:"Tables de gouvernance indisponibles. Applique d'abord la migration SQL."},origin);
    return reply(200,{ready:true,agents:agents||0,grants:grants||0,can_sync:hasAal2(token)&&freshAal2(token),mfa:hasAal2(token)&&freshAal2(token)?"AAL2 récent":"AAL2 requis pour modifier",server_enforced:false,notice:"La politique est stockée côté serveur. Les agents d'exécution doivent encore appeler le contrôle de permission avant chaque outil."},origin);
  }
  if(body.action==="list"){
    const [{data:agents,error:aErr},{data:grants,error:gErr},{data:catalog,error:cErr},{data:audit,error:logErr}]=await Promise.all([
      admin.from("ai_agent_registry").select("agent_key,display_name,role_description,agent_type,job_title,specialty,skills,execution_mode,supervisor_key,assistant_of,permission_profile,runtime_status,enabled,updated_at").eq("owner_id",canonicalOwnerId).order("display_name"),
      admin.from("ai_agent_permission_grants").select("agent_id,permission_code,ai_agent_registry!inner(agent_key,display_name,job_title)").eq("owner_id",canonicalOwnerId),
      admin.from("ai_permission_catalog").select("code,label,risk,requires_owner_approval").eq("active",true).order("code"),
      admin.from("ai_permission_audit").select("event_type,outcome,details,created_at").eq("owner_id",canonicalOwnerId).order("created_at",{ascending:false}).limit(50)
    ]);
    if(aErr||gErr||cErr||logErr)return reply(503,{error:"Lecture de la politique impossible. Vérifie la migration."},origin);
    return reply(200,{agents:agents||[],grants:grants||[],catalog:catalog||[],audit:audit||[],can_sync:hasAal2(token)&&freshAal2(token)},origin);
  }
  if(body.action==="runtime_settings_get"){
    if(!hasAal2(token))return reply(403,{code:"OWNER_MFA_REQUIRED",error:"Session OWNER AAL2 requise."},origin);
    const {data,error}=await admin.from("owner_agent_runtime_settings")
      .select("max_model_concurrency").eq("owner_id",canonicalOwnerId).maybeSingle();
    if(error)return reply(503,{error:"Lecture du plafond de concurrence serveur impossible."},origin);
    return reply(200,{ok:true,max_model_concurrency:Number(data?.max_model_concurrency??2)},origin);
  }
  if(body.action==="runtime_settings_save"){
    if(!hasAal2(token)||!freshAal2(token))return reply(403,{code:"OWNER_FRESH_MFA_REQUIRED",error:"Authentification OWNER AAL2 récente requise (5 minutes) pour modifier le plafond serveur."},origin);
    const requested=body.max_model_concurrency;
    if(!Number.isInteger(requested)||Number(requested)<1||Number(requested)>2)return reply(400,{error:"Le plafond de concurrence doit être compris entre 1 et 2."},origin);
    const {data,error}=await admin.from("owner_agent_runtime_settings")
      .upsert({owner_id:canonicalOwnerId,max_model_concurrency:Number(requested),updated_at:new Date().toISOString()},{onConflict:"owner_id"})
      .select("max_model_concurrency").single();
    if(error)return reply(503,{error:"Enregistrement du plafond de concurrence impossible."},origin);
    return reply(200,{ok:true,max_model_concurrency:Number(data.max_model_concurrency)},origin);
  }
  if(body.action==="sync"){
    if(!hasAal2(token)||!freshAal2(token))return reply(403,{code:"OWNER_FRESH_MFA_REQUIRED",error:"Authentification OWNER AAL2 récente requise (5 minutes) pour modifier les permissions."},origin);
    if(!Array.isArray(body.agents)||!Array.isArray(body.grants))return reply(400,{error:"Agents et permissions doivent être des listes."},origin);
    const result=await admin.rpc("owner_sync_ai_agent_permissions",{p_owner_id:canonicalOwnerId,p_actor_user_id:userData.user.id,p_agents:body.agents,p_grants:body.grants});
    if(result.error)return reply(400,{error:"Enregistrement refusé : "+result.error.message},origin);
    return reply(200,{saved:true,...result.data},origin);
  }
  return reply(400,{error:"Action inconnue."},origin);
});
