import { createClient } from "npm:@supabase/supabase-js@2";
import { hasAal2 } from "../_shared/owner-mfa.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type":"application/json", "Cache-Control":"no-store" }
});

Deno.serve(async request => {
  if (request.method !== "POST") return json({error:"Méthode non autorisée."},405);
  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json({error:"Session requise."},401);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({error:"Configuration serveur indisponible."},503);
  const auth = createClient(url,anon,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{autoRefreshToken:false,persistSession:false}});
  const {data:identity,error:authError}=await auth.auth.getUser(token);
  if(authError || !identity.user) return json({error:"Session invalide."},401);
  const admin=createClient(url,service,{auth:{autoRefreshToken:false,persistSession:false}});
  const {data:profile,error:profileError}=await admin.from("profiles").select("role").eq("id",identity.user.id).maybeSingle();
  if(profileError) return json({error:"Vérification OWNER indisponible."},503);
  if(profile?.role!=="OWNER") return json({error:"Accès réservé à OWNER."},403);
  if(!hasAal2(token)) return json({code:"OWNER_AAL2_REQUIRED",error:"Une authentification AAL2 est requise."},403);
  let body: Record<string,unknown>;
  try { body=await request.json(); } catch { return json({error:"JSON invalide."},400); }
  const action=body.action;
  if(action==="create") {
    const hours=Number(body.expires_in_hours);
    const key=String(body.idempotency_key||"");
    if(!Number.isInteger(hours)||hours<1||hours>720||!/^[0-9a-f-]{36}$/i.test(key))
      return json({error:"Durée (1 à 720 heures) ou clé d'idempotence invalide."},400);
    const expiresAt=new Date(Date.now()+hours*3600000).toISOString();
    const {data,error}=await admin.from("owner_agent_scheduler_mandates").insert({
      owner_id:identity.user.id,created_by:identity.user.id,aal_level:"aal2",
      scopes:["automation.workflow.run"],expires_at:expiresAt,idempotency_key:key,
      status:"ACTIVE",policy_version:"owner-scheduler-mandate-v1"
    }).select("id,status,scopes,created_at,expires_at,policy_version").single();
    if(error) return json({error:error.code==="23505"?"Clé d'idempotence déjà utilisée.":"Création du mandat impossible."},409);
    const {error:auditError}=await admin.from("owner_agent_scheduler_mandate_audit").insert({
      owner_id:identity.user.id,actor_id:identity.user.id,mandate_id:data.id,
      event:"CREATED",aal_level:"aal2",details:{scope:"automation.workflow.run",expires_at:expiresAt}
    });
    if(auditError) {
      await admin.from("owner_agent_scheduler_mandates").update({status:"REVOKED",revoked_at:new Date().toISOString()})
        .eq("id",data.id).eq("owner_id",identity.user.id);
      return json({error:"Journal d'audit indisponible ; mandat révoqué par sécurité."},503);
    }
    return json({mandate:data},201);
  }
  if(action==="revoke") {
    const id=String(body.mandate_id||"");
    if(!/^[0-9a-f-]{36}$/i.test(id)) return json({error:"Identifiant de mandat invalide."},400);
    const {data,error}=await admin.from("owner_agent_scheduler_mandates").update({status:"REVOKED",revoked_at:new Date().toISOString()})
      .eq("id",id).eq("owner_id",identity.user.id).eq("status","ACTIVE")
      .select("id,status,revoked_at").maybeSingle();
    if(error) return json({error:"Révocation indisponible."},503);
    if(!data) return json({error:"Mandat actif introuvable."},404);
    const {error:auditError}=await admin.from("owner_agent_scheduler_mandate_audit").insert({
      owner_id:identity.user.id,actor_id:identity.user.id,mandate_id:data.id,
      event:"REVOKED",aal_level:"aal2",details:{}
    });
    if(auditError) return json({error:"Mandat révoqué, mais journal d'audit indisponible. Aucune nouvelle exécution ne sera autorisée."},503);
    return json({mandate:data});
  }
  if(action==="status") {
    const {data,error}=await admin.from("owner_agent_scheduler_mandates")
      .select("id,status,scopes,created_at,expires_at,revoked_at,policy_version")
      .eq("owner_id",identity.user.id).order("created_at",{ascending:false}).limit(20);
    if(error) return json({error:"Lecture du mandat indisponible."},503);
    return json({mandates:data||[]});
  }
  return json({error:"Action inconnue."},400);
});
