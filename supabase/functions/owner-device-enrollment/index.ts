import { createClient } from "npm:@supabase/supabase-js@2";
import { hasAal2 } from "../_shared/owner-mfa.ts";
import { resolveOwnerAccountId } from "../_shared/owner-account.ts";

const enc = new TextEncoder();
const slots = new Set(["iphone-se","iphone-13"]);
const allowedOrigins = new Set(["https://lekmask.github.io","https://cash-zone.krs93bangbang.workers.dev",...(Deno.env.get("OWNER_AGENT_ALLOWED_ORIGINS")||"").split(",").map(x=>x.trim()).filter(Boolean)]);
const toB64 = (bytes:Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
const fromB64 = (s:string) => Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
const canonical = (c:any) => [c.purpose,c.id,c.nonce,c.owner_id,c.slot,c.device_id||"",c.expires_at].join("\n");
const fingerprint = async (j:JsonWebKey) => toB64(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(JSON.stringify({kty:j.kty,crv:j.crv,x:j.x,y:j.y})))));
Deno.serve(async req => {
 const origin=req.headers.get("Origin");
 const respond=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store",...(origin&&allowedOrigins.has(origin)?{"Access-Control-Allow-Origin":origin}:{}),"Vary":"Origin"}});
 if(origin&&!allowedOrigins.has(origin))return respond(403,{error:"Origine non autorisée."});
 if(req.method==="OPTIONS") return new Response(null,{status:204,headers:{"Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS",...(origin?{"Access-Control-Allow-Origin":origin}:{}),"Vary":"Origin"}});
 if(req.method!=="POST") return respond(405,{error:"Méthode non autorisée."});
 const token=req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
 const url=Deno.env.get("SUPABASE_URL"), anon=Deno.env.get("SUPABASE_ANON_KEY")||Deno.env.get("SUPABASE_PUBLISHABLE_KEY"), service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!token||!url||!anon||!service) return respond(503,{error:"Service d'enrôlement non configuré."});
 let body:any; try { const raw=await req.text(); if(raw.length>12000)return respond(413,{error:"Requête trop volumineuse."}); body=JSON.parse(raw); } catch { return respond(400,{error:"JSON invalide."}); }
 const user=createClient(url,anon,{auth:{autoRefreshToken:false,persistSession:false},global:{headers:{Authorization:`Bearer ${token}`}}});
 const {data:auth,error:authErr}=await user.auth.getUser(token);
 if(authErr||!auth.user)return respond(401,{error:"Session invalide."});
 const {data:profile,error:profileErr}=await user.from("profiles").select("role").eq("id",auth.user.id).maybeSingle();
 if(profileErr)return respond(503,{error:"Vérification OWNER indisponible."});
 if(profile?.role!=="OWNER")return respond(403,{error:"Accès réservé à OWNER."});
 if(!hasAal2(token))return respond(403,{code:"OWNER_MFA_REQUIRED",error:"Session OWNER AAL2 requise."});
 const ownerId=await resolveOwnerAccountId(user); if(!ownerId)return respond(403,{error:"Espace OWNER central introuvable."});
 const admin=createClient(url,service,{auth:{autoRefreshToken:false,persistSession:false}});
 if(body.action==="snapshot"){
  const {data,error}=await admin.from("owner_enrolled_devices").select("id,slot,key_fingerprint,status,created_at,last_seen_at,revoked_at,app_version,user_agent_hint").eq("owner_id",ownerId).order("created_at");
  if(error)return respond(503,{error:"Inventaire appareil indisponible.",code:error.code});
  const devices=(data||[]).map(d=>({...d,status:d.status==="HEALTHY"&&(!d.last_seen_at||Date.now()-Date.parse(d.last_seen_at)>120000)?"STALE":d.status}));
  return respond(200,{devices,services:[
   {id:"supabase",label:"Supabase / base et Edge Functions",state:"UNKNOWN",source:"Télémétrie non raccordée"},
   {id:"cloudflare",label:"Cloudflare / passerelle",state:"UNKNOWN",source:"Télémétrie non raccordée"},
   {id:"blomp",label:"Blomp / stockage mémoire",state:"UNKNOWN",source:"Compte et protocole non vérifiés"},
   {id:"agents",label:"Agents IA / workers",state:"UNKNOWN",source:"Heartbeat agents non raccordé"},
   {id:"github",label:"GitHub / CI",state:"UNKNOWN",source:"Télémétrie CI non raccordée"}],
   captured_at:new Date().toISOString(),note:"UNKNOWN signifie qu'aucune télémétrie vérifiée n'est disponible."});
 }
 if(body.action==="challenge"){
  const slot=String(body.slot||""),purpose=String(body.purpose||""),deviceId=body.device_id||null;
  if(!slots.has(slot)||!["enroll","heartbeat"].includes(purpose)||(purpose==="heartbeat"&&!deviceId))return respond(400,{error:"Emplacement ou objectif invalide."});
  if(purpose==="heartbeat"){
   const {data:d,error}=await admin.from("owner_enrolled_devices").select("id,status").eq("id",deviceId).eq("owner_id",ownerId).eq("slot",slot).maybeSingle();
   if(error||!d||d.status==="REVOKED")return respond(403,{error:"Appareil absent ou révoqué."});
  }
  const nonce=toB64(crypto.getRandomValues(new Uint8Array(32))),expires=new Date(Date.now()+90000).toISOString();
  const {data:c,error}=await admin.from("owner_device_enrollment_challenges").insert({owner_id:ownerId,actor_user_id:auth.user.id,slot,purpose,device_id:deviceId,nonce,expires_at:expires}).select("id,owner_id,slot,purpose,device_id,nonce,expires_at").single();
  if(error)return respond(503,{error:"Création du défi impossible.",code:error.code});
  return respond(200,{challenge:c,message:canonical(c)});
 }
 if(body.action==="enroll"||body.action==="heartbeat"){
  const {data:c,error:ce}=await admin.from("owner_device_enrollment_challenges").select("*").eq("id",body.challenge_id).eq("owner_id",ownerId).eq("actor_user_id",auth.user.id).maybeSingle();
  if(ce||!c||c.consumed_at||Date.parse(c.expires_at)<=Date.now())return respond(409,{error:"Défi absent, expiré ou déjà consommé."});
  if(c.purpose!==body.action||!slots.has(c.slot))return respond(400,{error:"Le défi ne correspond pas à cette opération."});
  let jwk:JsonWebKey;
  if(body.action==="enroll"){
   jwk=body.public_jwk;
   if(!jwk||jwk.kty!=="EC"||jwk.crv!=="P-256"||!jwk.x||!jwk.y||jwk.d)return respond(400,{error:"Clé publique P-256 invalide."});
  }else{
   const {data:d,error}=await admin.from("owner_enrolled_devices").select("public_jwk").eq("id",c.device_id).eq("owner_id",ownerId).eq("slot",c.slot).neq("status","REVOKED").maybeSingle();
   if(error||!d)return respond(403,{error:"Appareil absent ou révoqué."}); jwk=d.public_jwk;
  }
  try{
   const key=await crypto.subtle.importKey("jwk",jwk,{name:"ECDSA",namedCurve:"P-256"},true,["verify"]);
   if(!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,fromB64(String(body.signature||"")),enc.encode(canonical(c))))return respond(403,{error:"Signature de l'appareil invalide."});
  }catch{return respond(400,{error:"Clé ou signature mal formée."});}
  const {data:used,error:useErr}=await admin.from("owner_device_enrollment_challenges").update({consumed_at:new Date().toISOString()}).eq("id",c.id).is("consumed_at",null).gt("expires_at",new Date().toISOString()).select("id").maybeSingle();
  if(useErr||!used)return respond(409,{error:"Défi déjà consommé ou expiré."});
  if(body.action==="enroll"){
   const fp=await fingerprint(jwk);
   const {data:exists,error:ee}=await admin.from("owner_enrolled_devices").select("id").eq("owner_id",ownerId).eq("slot",c.slot).neq("status","REVOKED").maybeSingle();
   if(ee)return respond(503,{error:"Inventaire indisponible."});
   if(exists)return respond(409,{error:"Cet emplacement est déjà enrôlé. Révoque-le avant remplacement."});
   const {data:d,error}=await admin.from("owner_enrolled_devices").insert({owner_id:ownerId,actor_user_id:auth.user.id,slot:c.slot,public_jwk:jwk,key_fingerprint:fp,status:"ENROLLED",app_version:String(body.app_version||"").slice(0,40),user_agent_hint:String(body.user_agent_hint||"").slice(0,180)}).select("id,slot,status,created_at,key_fingerprint").single();
   if(error)return respond(503,{error:"Enrôlement non enregistré.",code:error.code}); return respond(201,{enrolled:true,device:d});
  }
  const {data:d,error}=await admin.from("owner_enrolled_devices").update({status:"HEALTHY",last_seen_at:new Date().toISOString(),app_version:String(body.app_version||"").slice(0,40)}).eq("id",c.device_id).eq("owner_id",ownerId).in("status",["ENROLLED","HEALTHY","STALE"]).select("id,slot,status,last_seen_at").maybeSingle();
  if(error||!d)return respond(409,{error:"Heartbeat refusé ou appareil révoqué."}); return respond(200,{heartbeat:true,device:d});
 }
 if(body.action==="revoke"){
  const {data:d,error}=await admin.from("owner_enrolled_devices").update({status:"REVOKED",revoked_at:new Date().toISOString()}).eq("id",body.device_id).eq("owner_id",ownerId).neq("status","REVOKED").select("id,slot,status,revoked_at").maybeSingle();
  if(error||!d)return respond(404,{error:"Appareil introuvable ou déjà révoqué."}); return respond(200,{revoked:true,device:d});
 }
 return respond(400,{error:"Action inconnue."});
});
