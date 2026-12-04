import { createClient } from "npm:@supabase/supabase-js@2";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "npm:@aws-sdk/client-s3";
import { hasAal2 } from "../_shared/owner-mfa.ts";
import { requireAgentPermission } from "../_shared/ai-permissions.ts";

const env = (name: string) => Deno.env.get(name) || "";
const bucket = env("AI_BLOMP_BUCKET");
const s3Ready = Boolean(env("AI_BLOMP_ACCESS_KEY_ID") && env("AI_BLOMP_SECRET_ACCESS_KEY") && bucket);
const s3 = s3Ready ? new S3Client({
  region: "us-east-1", endpoint: "https://storage.blomp.com", forcePathStyle: true,
  credentials: { accessKeyId: env("AI_BLOMP_ACCESS_KEY_ID"), secretAccessKey: env("AI_BLOMP_SECRET_ACCESS_KEY") }
}) : null;
const origins = new Set(["https://lekmask.github.io","https://cash-zone.krs93bangbang.workers.dev",
  ...env("AI_MEMORY_ALLOWED_ORIGINS").split(",").map(x=>x.trim()).filter(Boolean)]);
const cors = (origin: string | null) => ({
  ...(origin && origins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin"
});
const clean = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0,max) : "";
const jsonKey = (owner: string, agent: string, id: string) => `owner/${owner}/agents/${agent}/${id}.json`;

Deno.serve(async request => {
  const origin=request.headers.get("Origin"), headers=cors(origin);
  const json=(body: unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,"Content-Type":"application/json"}});
  if(origin&&!origins.has(origin)) return json({error:"Origine non autorisée."},403);
  if(request.method==="OPTIONS") return new Response("ok",{headers});
  if(request.method!=="POST") return json({error:"Méthode non autorisée."},405);
  const token=request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if(!token) return json({error:"Session requise."},401);
  const url=env("SUPABASE_URL"), pub=env("SUPABASE_ANON_KEY")||env("SUPABASE_PUBLISHABLE_KEY"), service=env("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!pub||!service) return json({error:"Configuration Supabase incomplète."},503);
  const authClient=createClient(url,pub,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{autoRefreshToken:false,persistSession:false}});
  const {data:auth,error:authError}=await authClient.auth.getUser(token);
  if(authError||!auth.user) return json({error:"Session invalide."},401);
  const admin=createClient(url,service,{auth:{autoRefreshToken:false,persistSession:false}});
  const {data:profile,error:profileError}=await admin.from("profiles").select("role").eq("id",auth.user.id).maybeSingle();
  if(profileError) return json({error:"Vérification du rôle impossible."},503);
  if(profile?.role!=="OWNER") return json({error:"Accès réservé à OWNER."},403);
  if(!hasAal2(token)) return json({code:"OWNER_MFA_REQUIRED",error:"MFA AAL2 requise pour la mémoire IA."},403);
  const audit = async (agentKey: string, eventType: "READ"|"WRITE"|"DELETE"|"DENIED", memoryId: string | null, outcome: "SUCCESS"|"DENIED"|"FAILURE", details: Record<string, string | number | boolean | null> = {}) => {
    const { error } = await admin.from("ai_memory_audit").insert({
      owner_id: auth.user.id, agent_key: agentKey, memory_id: memoryId, event_type: eventType, outcome, details
    });
    if (error) throw error;
  };

  const permissionFailure = async (agentKey: string, permission: string) => {
    try {
      await requireAgentPermission(admin, auth.user.id, agentKey, permission);
      return null;
    } catch (error) {
      const denied = error instanceof Error && error.message === "AGENT_PERMISSION_DENIED";
      console.warn("AI memory permission gate blocked the operation.");
      return json({
        code: denied ? "AGENT_PERMISSION_DENIED" : "AGENT_PERMISSION_CHECK_UNAVAILABLE",
        error: denied ? "Cet agent ne possède pas le droit mémoire requis." : "Le contrôle des permissions est indisponible."
      }, denied ? 403 : 503);
    }
  };
  try {
    const body=await request.json(), action=clean(body?.action,30), agent=clean(body?.agent_key,100);
    if(!/^[A-Za-z0-9._:-]{1,100}$/.test(agent)) return json({error:"Identifiant agent invalide."},400);
    if(action==="status") return json({ok:true,provider:"blomp_s3",configured:Boolean(s3&&s3Ready),agent_key:agent,scopes:["PRIVATE","SHARED"],writes_enabled:Boolean(s3&&s3Ready)&&env("AI_MEMORY_WRITES_ENABLED")==="true"});
    if(!s3||!s3Ready) return json({code:"BLOMP_NOT_CONFIGURED",error:"Blomp n'est pas configuré côté serveur."},503);
    if(action==="context"||action==="list"){
      const blocked=await permissionFailure(agent,"memory.read.own");
      if(blocked) return blocked;
      const limit=Math.min(20,Math.max(1,Number(body?.limit)||8));
      const {data:rows,error}=await admin.from("ai_memory_records").select("id,agent_key,scope,memory_type,title,summary,tags,object_key,content_bytes,created_at,updated_at")
        .eq("owner_id",auth.user.id).or(`agent_key.eq.${agent},and(scope.eq.SHARED,agent_key.eq.orchestrator)`)
        .order("updated_at",{ascending:false}).limit(limit);
      if(error) throw error;
      const memories=[];
      for(const row of rows||[]){
        try{
          const obj=await s3.send(new GetObjectCommand({Bucket:bucket,Key:row.object_key}));
          const raw=await obj.Body?.transformToString();
          if(!raw) continue;
          const record=JSON.parse(raw);
          memories.push({...row,content:clean(record.content,8000)});
        }catch(e){console.error("AI memory object read failed",row.id);}
      }
      await audit(agent,"READ",null,"SUCCESS",{count:memories.length});
      return json({memories});
    }
    if(action==="remember"){
      const blocked=await permissionFailure(agent,"memory.write.own");
      if(blocked) return blocked;
      if(env("AI_MEMORY_WRITES_ENABLED")!=="true") return json({code:"AI_MEMORY_WRITES_DISABLED",error:"Écriture mémoire verrouillée côté serveur."},503);
      const title=clean(body?.title,180), content=clean(body?.content,8000), summary=clean(body?.summary,1200);
      const type=clean(body?.memory_type,30)||"fact", scope=body?.scope==="SHARED"?"SHARED":"PRIVATE";
      const allowedTypes=new Set(["fact","preference","decision","task_summary","knowledge","instruction"]);
      if(title.length<1||content.length<1||!allowedTypes.has(type)) return json({error:"Titre, contenu ou type mémoire invalide."},400);
      if(scope==="SHARED" && body?.owner_approved!==true) return json({error:"Le partage exige une validation explicite OWNER."},403);
      const id=crypto.randomUUID(), key=jsonKey(auth.user.id,agent,id), payload=JSON.stringify({version:1,owner_id:auth.user.id,agent_key:agent,scope,memory_type:type,title,content,created_at:new Date().toISOString()});
      const bytes=new TextEncoder().encode(payload);
      if(bytes.byteLength>65536) return json({error:"Mémoire trop volumineuse (64 Kio maximum)."},413);
      await s3.send(new PutObjectCommand({Bucket:bucket,Key:key,Body:bytes,ContentType:"application/json",ServerSideEncryption:"AES256"}));
      const {data:row,error}=await admin.from("ai_memory_records").insert({id,owner_id:auth.user.id,agent_key:agent,scope,memory_type:type,title,summary, tags:Array.isArray(body?.tags)?body.tags.filter((x: unknown): x is string => typeof x === "string").slice(0,12).map(x => x.slice(0,40)):[],object_key:key,content_bytes:bytes.byteLength}).select("id,agent_key,scope,memory_type,title,summary,tags,created_at,updated_at").single();
      if(error){await s3.send(new DeleteObjectCommand({Bucket:bucket,Key:key}));throw error;}
      await audit(agent,"WRITE",id,"SUCCESS",{scope,memory_type:type});
      return json({saved:true,memory:row});
    }
    if(action==="delete"){
      if(body?.owner_approved!==true) return json({error:"La suppression exige une validation OWNER explicite."},403);
      const id=clean(body?.id,64);
      const {data:row,error}=await admin.from("ai_memory_records").select("id,object_key").eq("id",id).eq("owner_id",auth.user.id).eq("agent_key",agent).maybeSingle();
      if(error||!row) return json({error:"Mémoire introuvable."},404);
      await s3.send(new DeleteObjectCommand({Bucket:bucket,Key:row.object_key}));
      const {error:delError}=await admin.from("ai_memory_records").delete().eq("id",id).eq("owner_id",auth.user.id);
      if(delError) throw delError;
      await audit(agent,"DELETE",id,"SUCCESS");
      return json({deleted:true});
    }
    return json({error:"Action inconnue."},400);
  }catch(error){console.error("ai-memory operation failed",error instanceof Error?error.message:"unknown");return json({error:"Opération mémoire impossible. Vérifie les journaux serveur."},500);}
});
