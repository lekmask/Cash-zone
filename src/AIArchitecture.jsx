import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";
import { Activity, Bot, Cable, Check, ChevronDown, ChevronRight, Cloud, Database, GitBranch, KeyRound, LockKeyhole, Plus, Save, Shield, ShieldCheck, Workflow, X, Crown, BrainCircuit, Server, Globe, FileText, Mail, Code2, CreditCard, Trash2, Eye, Pencil, Play, Settings2, Search, ShieldAlert, CheckCircle2, RefreshCw } from "lucide-react";
import "./ai-architecture.css";

const BASE_NODES = [
  { id: "owner", label: "OWNER ROOT", kind: "security", detail: "Autorité suprême · validation finale", x: 290, y: 20 },
  { id: "governance", label: "GOUVERNANCE & POLITIQUES", kind: "security", detail: "Règles, permissions, audit", x: 290, y: 145 },
  { id: "orchestrator", label: "DIRECTION IA", kind: "agent", detail: "Orchestration · planification · arbitrage", x: 290, y: 270 },
  { id: "research", label: "PÔLE INTELLIGENCE", kind: "agent", detail: "Recherche · analyse · raisonnement", x: 25, y: 410 },
  { id: "operations", label: "PÔLE OPÉRATIONS", kind: "workflow", detail: "Automatisation · exécution · tâches", x: 290, y: 410 },
  { id: "security", label: "PÔLE SÉCURITÉ", kind: "security", detail: "Confidentialité · conformité · surveillance", x: 555, y: 410 },
  { id: "memory", label: "PÔLE MÉMOIRE", kind: "cloud", detail: "Stockage Blomp via API S3 · index et métadonnées Supabase", x: 25, y: 555 },
  { id: "integrations", label: "PÔLE INTÉGRATIONS", kind: "integration", detail: "API · connecteurs · outils", x: 290, y: 555 },
  { id: "platform", label: "PÔLE PLATEFORME", kind: "database", detail: "Infrastructure · observabilité · modèles", x: 555, y: 555 },
  { id: "system-cartographer", label: "CARTOGRAPHE SYSTÈME", kind: "security", detail: "Audit transversal en lecture seule · supervision deputy-foreman · adjoint contre-audit", x: 290, y: 700 },
  { id: "blomp-memory-manager", label: "GESTIONNAIRE MÉMOIRE BLOMP", kind: "cloud", detail: "Capacité · intégrité · déduplication · archivage réversible · budget 0 €", x: 555, y: 700 },
  { id: "execution-integration-main", label: "AGENT PRINCIPAL EXÉCUTION & INTÉGRATION", kind: "agent", detail: "Planification raisonnée · coordination · code · tests · intégrations · validation OWNER", x: 25, y: 835 },
  { id: "assistant-supabase-integration", label: "AGENT IA SUPABASE", kind: "database", detail: "PostgreSQL · RLS · Auth · Edge Functions · migrations · tests", x: 555, y: 835 },
  { id: "ai-router", label: "PASSERELLE LITELLM", kind: "integration", detail: "Adaptateur serveur ajouté · passerelle cloud non déployée", x: 290, y: 980 },
  { id: "engine-ollama", label: "MOTEUR OLLAMA", kind: "cloud", detail: "Alias cashzone-ollama · endpoint cloud non vérifié", x: 25, y: 1100 },
  { id: "engine-llamacpp", label: "MOTEUR LLAMA.CPP", kind: "cloud", detail: "Alias cashzone-llamacpp · backend non déployé", x: 210, y: 1100 },
  { id: "engine-vllm", label: "MOTEUR VLLM", kind: "cloud", detail: "Alias cashzone-vllm · capacité GPU non provisionnée", x: 395, y: 1100 },
  { id: "engine-localai", label: "MOTEUR LOCALAI", kind: "cloud", detail: "Alias cashzone-localai · backend non déployé", x: 580, y: 1100 }
];
const BASE_LINKS = [
  ["owner","governance","définit"],["governance","orchestrator","autorise"],["orchestrator","research","délègue"],["orchestrator","operations","coordonne"],["orchestrator","security","supervise"],["research","memory","consulte selon droits"],["operations","integrations","appelle sous contrôle"],["security","platform","surveille"],["memory","platform","indexe"],["orchestrator","system-cartographer","supervision · audit transversal en lecture seule"],["memory","blomp-memory-manager","mesure et optimisation supervisées"],["orchestrator","blomp-memory-manager","délégation sous contrôle"],["orchestrator","execution-integration-main","coordination technique sous supervision"],["execution-integration-main","assistant-supabase-integration","agent IA spécialisé subordonné"],["integrations","execution-integration-main","coordonne les intégrations"],["platform","ai-router","héberge la passerelle privée"],["ai-router","engine-ollama","route vers"],["ai-router","engine-llamacpp","route vers"],["ai-router","engine-vllm","route vers"],["ai-router","engine-localai","route vers"]
].map(([from,to,label],i)=>({id:"base-"+i,from,to,label}));

const PERMISSIONS = [
  { group:"Identité & gouvernance", items:[
    ["identity.read","Lire les identités et rôles","low"],["identity.manage","Créer / modifier des identités d'agents","high"],["roles.read","Consulter les rôles et politiques","low"],["roles.assign","Attribuer un rôle à un agent","critical"],["permissions.request","Demander une permission temporaire","low"],["permissions.grant","Accorder ou retirer des permissions","critical"],["policy.edit","Modifier les politiques globales","critical"],["audit.read","Consulter les journaux d'audit","medium"]
  ]},
  { group:"Mémoire & données", items:[
    ["memory.read.own","Lire sa mémoire privée","medium"],["memory.write.own","Écrire dans sa mémoire privée","medium"],["memory.read.shared","Lire la mémoire partagée","high"],["memory.write.shared","Écrire dans la mémoire partagée","high"],["memory.read.private","Accéder aux mémoires privées d'autrui","critical"],["memory.export","Exporter des mémoires / données","high"],["memory.delete","Supprimer des mémoires / fichiers","critical"],["data.classify","Classifier et étiqueter les données","medium"]
  ]},
  { group:"Recherche & communication", items:[
    ["web.search","Recherche web","low"],["web.fetch","Ouvrir des pages et documents externes","medium"],["web.submit","Envoyer des données vers un service externe","critical"],["messages.read","Lire les messages connectés","high"],["messages.send","Envoyer des messages","critical"],["files.read","Lire les fichiers autorisés","medium"],["files.write","Créer / modifier des fichiers","high"],["files.share","Partager des fichiers","critical"]
  ]},
  { group:"Outils & exécution", items:[
    ["tools.catalog.read","Voir le catalogue des outils / API","low"],["tools.invoke.read","Appeler des outils en lecture seule","medium"],["tools.invoke.write","Appeler des outils qui modifient des données","high"],["code.run.sandbox","Exécuter du code en bac à sable","high"],["code.run.host","Exécuter du code sur l'hôte / production","critical"],["network.allowlisted","Accéder aux domaines autorisés","medium"],["network.unrestricted","Accès réseau non restreint","critical"],["workflow.run","Lancer un workflow approuvé","medium"],["workflow.edit","Créer / modifier des workflows","high"]
  ]},
  { group:"Infrastructure & finances", items:[
    ["models.select","Choisir parmi les modèles connectés","low"],["models.configure","Configurer fournisseurs et modèles","high"],["secrets.use.scoped","Utiliser un secret temporaire et limité","high"],["secrets.read","Lire une clé secrète en clair","critical"],["billing.read","Consulter les coûts et quotas","medium"],["billing.spend","Engager des dépenses / crédits","critical"],["deploy.preview","Préparer un déploiement de prévisualisation","high"],["deploy.production","Déployer en production","critical"],["system.restart","Redémarrer un service","critical"],["system.delete","Supprimer une ressource d'infrastructure","critical"]
  ]}
];
const DEFAULT_GRANTS = {};
const ALLOWED_BY_AGENT_TYPE = {
  AI_SPECIALIST: ["roles.read","audit.read","web.search","web.fetch","files.read","tools.catalog.read","tools.invoke.read","network.allowlisted","models.select","data.classify","memory.read.own","memory.write.own"],
  AUTOMATION: ["workflow.run","audit.read","files.read","tools.catalog.read","tools.invoke.read","memory.read.own","memory.write.own"],
  HUMAN_REVIEW: ["roles.read","audit.read","files.read","tools.catalog.read","tools.invoke.read","data.classify"]
};
const ALLOWED_BY_AGENT_KEY = {
  automation: ["workflow.run","audit.read","tools.catalog.read","tools.invoke.read","memory.read.own","memory.write.own"],
  "pr-reviewer": ["files.read","tools.catalog.read","tools.invoke.read","audit.read"],
  "ci-runner": ["workflow.run","files.read","tools.catalog.read","tools.invoke.read","audit.read"],
  "migration-auditor": ["files.read","tools.catalog.read","tools.invoke.read","audit.read"],
  "release-validator": ["files.read","tools.catalog.read","tools.invoke.read","audit.read"],
  "webhook-guardian": ["tools.catalog.read","tools.invoke.read","audit.read"],
  "security-sentinel": ["files.read","tools.catalog.read","tools.invoke.read","audit.read"]
};
const allowedPermissionsFor = agent =>
  ALLOWED_BY_AGENT_KEY[agent?.agent_key] || ALLOWED_BY_AGENT_TYPE[agent?.agent_type] || [];
const PERMISSION_PRESETS = {
  viewer: { label:"Observateur", rights:["roles.read","audit.read","tools.catalog.read"] },
  analyst: { label:"Analyste en lecture seule", rights:["roles.read","audit.read","web.search","web.fetch","files.read","tools.catalog.read","tools.invoke.read","memory.read.own","memory.write.own","models.select","data.classify"] },
  security: { label:"Auditeur sécurité", rights:["roles.read","audit.read","tools.catalog.read","tools.invoke.read","files.read","web.search","web.fetch"] }
};
const ICONS = {agent:Bot,workflow:Workflow,database:Database,cloud:Cloud,integration:Cable,security:ShieldCheck};
const readSaved = () => { try { return typeof window !== "undefined" ? JSON.parse(window.localStorage.getItem("cash-zone-ai-architecture") || "null") : null; } catch { return null; } };

export default function AIArchitecture({ bots = [], onNotice }) {
  const saved = readSaved();
  const [nodes,setNodes] = useState(saved?.nodes ? [...saved.nodes,...BASE_NODES.filter(base=>!saved.nodes.some(node=>node.id===base.id))] : BASE_NODES);
  const [links,setLinks] = useState(saved?.links ? [...saved.links,...BASE_LINKS.filter(base=>!saved.links.some(link=>link.id===base.id))] : BASE_LINKS);
  const [grants,setGrants] = useState({});
  const [selectedAgent,setSelectedAgent] = useState("owner-control-agent");
  const [serverAgents,setServerAgents] = useState([]);
  const [policyLoaded,setPolicyLoaded] = useState(false);
  const [from,setFrom] = useState("orchestrator");
  const [to,setTo] = useState("operations");
  const [linkLabel,setLinkLabel] = useState("délègue");
  const [selectedNode,setSelectedNode] = useState("owner");
  const [message,setMessage] = useState("Politique locale chargée · refus par défaut");
  const [section,setSection] = useState("org");
  const [permissionSearch,setPermissionSearch] = useState("");
  const [criticalOnly,setCriticalOnly] = useState(false);
  const [permissionPreset,setPermissionPreset] = useState("analyst");
  const [serverState,setServerState] = useState({status:"checking",agents:0,grants:0,message:"Vérification du service serveur…"});
  const [serverAudit,setServerAudit] = useState([]);
  const [serverBusy,setServerBusy] = useState(false);
  const [liveMessages,setLiveMessages] = useState([]);
  const [realtimeState,setRealtimeState] = useState("checking");
  const allNodes = useMemo(()=>[...nodes,...(serverAgents.length?serverAgents:bots).map((b,i)=>({id:"agent-"+(b.agent_key||b.id),label:b.display_name||b.name,kind:"agent",detail:b.job_title||b.role,x:35+(i%3)*260,y:720+Math.floor(i/3)*110}))], [nodes,bots,serverAgents]);
  const selectedBot = serverAgents.find(b=>b.agent_key===selectedAgent);
  const activeGrants = grants[selectedAgent] || [];
  const permissionCount = PERMISSIONS.reduce((n,g)=>n+g.items.length,0);
  const applyPreset = key => { const preset=PERMISSION_PRESETS[key]; if(!preset||!policyLoaded)return; const allowed=new Set(allowedPermissionsFor(selectedBot)); const rights=preset.rights.filter(permission=>allowed.has(permission)); setGrants(v=>({...v,[selectedAgent]:rights})); setMessage("Profil « "+preset.label+" » adapté au métier de "+(selectedBot?.display_name||selectedAgent)+" : "+rights.length+" droit(s) compatible(s)."); };
  const refreshServerPolicy = async (loadPolicy=false) => {
    if(!supabase){setServerState({status:"unconfigured",agents:0,grants:0,message:"Client Supabase non configuré."});return;}
    setServerBusy(true);
    try {
      const {data,error}=await supabase.functions.invoke("ai-permission-control",{body:{action:loadPolicy?"list":"status"}});
      if(error) throw error;
      if(data?.error) throw new Error(data.error);
      if(loadPolicy){
        const next={};
        for(const row of data.grants||[]){
          const key=row.ai_agent_registry?.agent_key||row.ai_agent_registry?.[0]?.agent_key;
          if(key) next[key]=[...(next[key]||[]),row.permission_code];
        }
        setServerAgents(data.agents||[]);
        setGrants(next);
        setPolicyLoaded(true);
        setServerAudit(data.audit||[]);
        if((data.agents||[]).length && !(data.agents||[]).some(agent=>agent.agent_key===selectedAgent)) {
          setSelectedAgent(data.agents[0].agent_key);
        }
      }
      setServerState({status:"ready",agents:loadPolicy?(data.agents||[]).length:(data.agents||0),grants:loadPolicy?(data.grants||[]).length:(data.grants||0),canSync:Boolean(data.can_sync),message:loadPolicy?"Registre métier et permissions chargés depuis Supabase.":(data.notice||"Politique serveur accessible.")});
      setMessage(loadPolicy?"Permissions rechargées depuis Supabase.":"Service de gouvernance connecté.");
    } catch(error) {
      setPolicyLoaded(false);
      setServerState({status:"blocked",agents:0,grants:0,canSync:false,message:error?.message||"Service indisponible"});
    } finally {setServerBusy(false);}
  };
  const publishServerPolicy = async () => {
    if(!supabase){setMessage("Supabase n'est pas configuré dans cette application.");return;}
    if(!policyLoaded || !serverState.canSync || serverAgents.length===0){setMessage("Une session OWNER avec MFA AAL2 récente est nécessaire pour modifier la politique serveur.");return;}
    setServerBusy(true);
    try {
      const agents=serverAgents.map(agent=>({
        agent_key:agent.agent_key,display_name:agent.display_name,role_description:agent.role_description||"",
        agent_type:agent.agent_type,job_title:agent.job_title,specialty:agent.specialty,skills:agent.skills||[],
        execution_mode:agent.execution_mode,supervisor_key:agent.supervisor_key,assistant_of:agent.assistant_of||null,
        permission_profile:agent.permission_profile,runtime_status:agent.runtime_status
      }));
      const permissionRows=serverAgents.flatMap(agent=>(grants[agent.agent_key]||[]).map(permission_code=>({agent_key:agent.agent_key,permission_code})));
      const {data,error}=await supabase.functions.invoke("ai-permission-control",{body:{action:"sync",agents,grants:permissionRows}});
      if(error) throw error;
      if(data?.error) throw new Error(data.error);
      setServerState({status:"ready",agents:data.agents||agents.length,grants:data.grants||permissionRows.length,message:"Permissions enregistrées côté serveur."});
      setMessage("Politique synchronisée côté serveur. Les agents d'exécution doivent encore appeler le contrôle avant chaque outil.");
      onNotice?.("Politique de permissions enregistrée dans Supabase.");
    } catch(error) {
      setServerState({status:"blocked",agents:0,grants:0,message:error?.message||"Synchronisation impossible."});
      setMessage(error?.message||"Synchronisation refusée.");
    } finally {setServerBusy(false);}
  };
  useEffect(()=>{refreshServerPolicy(true);},[]);

  useEffect(() => {
    if (!supabase) { setRealtimeState("unconfigured"); return; }
    let active = true;
    const loadRecentActivity = async () => {
      const { data, error } = await supabase
        .from("owner_agent_messages")
        .select("id,channel_key,sender_key,recipient_key,message_type,status,task_id,created_at,updated_at,processed_at")
        .eq("channel_key", "foreman")
        .order("updated_at", { ascending: false })
        .limit(12);
      if (!active) return;
      if (error) { setRealtimeState("blocked"); return; }
      setLiveMessages(data || []);
    };
    const channel = supabase
      .channel("owner-architecture-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "owner_agent_messages", filter: "channel_key=eq.foreman" }, payload => {
        if (!active) return;
        const row = payload.new || payload.old;
        if (!row?.id) return;
        setLiveMessages(current => {
          if (payload.eventType === "DELETE") return current.filter(item => item.id !== row.id);
          return [row, ...current.filter(item => item.id !== row.id)]
            .sort((a, b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at))
            .slice(0, 12);
        });
      })
      .subscribe(status => {
        if (!active) return;
        if (status === "SUBSCRIBED") setRealtimeState("live");
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") setRealtimeState("blocked");
      });
    loadRecentActivity();
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  const save = () => {
    try { window.localStorage.setItem("cash-zone-ai-architecture",JSON.stringify({nodes,links})); setMessage("Configuration enregistrée localement sur cet appareil."); onNotice?.("Architecture et matrice des permissions enregistrées localement."); }
    catch { setMessage("Enregistrement local impossible sur cet appareil."); }
  };
  const toggleGrant = (permission,enabled) => {
    const allowed=allowedPermissionsFor(selectedBot);
    if(!serverState.canSync)return;
    if(enabled&&!allowed.includes(permission))return;
    setGrants(current=>({...current,[selectedAgent]:enabled?[...(current[selectedAgent]||[]),permission]:((current[selectedAgent]||[]).filter(p=>p!==permission))}));
  };
  const addLink = () => {
    if(!from||!to||from===to) return setMessage("Choisis deux éléments différents.");
    if(links.some(l=>l.from===from&&l.to===to)) return setMessage("Cette liaison existe déjà.");
    setLinks(v=>[...v,{id:"custom-"+Date.now(),from,to,label:linkLabel.trim()||"liaison"}]); setMessage("Liaison ajoutée à la cartographie uniquement.");
  };
  const checks = () => {
    const ids=new Set(allNodes.map(n=>n.id)); const broken=links.filter(l=>!ids.has(l.from)||!ids.has(l.to));
    setMessage(broken.length?broken.length+" liaison(s) orpheline(s) détectée(s).":"Structure cohérente · aucune liaison orpheline détectée.");
  };
  const nodeCenter = id => {const n=allNodes.find(x=>x.id===id);return n?{x:n.x+95,y:n.y+38}:null;};
  return <section className="cz-architecture">
    <div className="cz-architecture-head"><div><span className="cz-arch-kicker">GESTIONNAIRE IA · ORGANISATION & GOUVERNANCE</span><h3>Architecture de l'environnement</h3><p>Une hiérarchie claire, des délégations contrôlées et des permissions granulaires par agent.</p><div className={"cz-server-status "+serverState.status}><i/> {serverState.status==="ready"?"SUPABASE CONNECTÉ":serverState.status==="checking"?"VÉRIFICATION…":serverState.status==="blocked"?"ACCÈS BLOQUÉ":"NON CONFIGURÉ"} <small>{serverState.agents} agents · {serverState.grants} droits</small></div></div><div className="cz-head-buttons"><button onClick={save}><Save size={15}/> Local</button><button onClick={publishServerPolicy} disabled={serverBusy||!policyLoaded||serverAgents.length===0||!serverState.canSync}><ShieldCheck size={15}/> {serverBusy?"En cours…":"Publier serveur"}</button></div></div>
    <div className="cz-arch-stats"><span><Bot size={14}/> {policyLoaded?serverAgents.length:bots.length} {policyLoaded?"agents serveur":"profils locaux"}</span><span><Cable size={14}/> {links.length} liaisons</span><span><Shield size={14}/> {permissionCount} capacités définies</span></div>
    <div className="cz-arch-tabs">
      <button className={section==="org"?"active":""} onClick={()=>setSection("org")}><GitBranch size={14}/> Organigramme</button>
      <button className={section==="permissions"?"active":""} onClick={()=>setSection("permissions")}><KeyRound size={14}/> Autorisations</button>
      <button className={section==="links"?"active":""} onClick={()=>setSection("links")}><Cable size={14}/> Liaisons</button>
    </div>
    {section==="org" && <>
      <div className="cz-org-intro"><Crown size={18}/><div><strong>OWNER ROOT · autorité finale</strong><small>La direction IA coordonne. Les pôles spécialisés exécutent uniquement dans leurs périmètres autorisés.</small></div></div>
      <div className="cz-org-chart">
        {["owner","governance","orchestrator"].map(id=>{const node=nodes.find(n=>n.id===id);if(!node)return null;const Icon=ICONS[node.kind]||Bot;return <React.Fragment key={id}><div className="cz-org-tier"><button className={"cz-org-node "+(selectedNode===id?"selected":"")} onClick={()=>setSelectedNode(id)}><Icon size={17}/><span><strong>{node.label}</strong><small>{node.detail}</small></span><ChevronRight size={15}/></button></div><div className="cz-org-connector"/></React.Fragment>;})}
        <div className="cz-org-branches">{["research","operations","security"].map(id=>{const node=nodes.find(n=>n.id===id);if(!node)return null;const Icon=ICONS[node.kind]||Bot;return <div className="cz-org-branch" key={id}><button className={"cz-org-node "+(selectedNode===id?"selected":"")} onClick={()=>setSelectedNode(id)}><Icon size={17}/><span><strong>{node.label}</strong><small>{node.detail}</small></span></button></div>;})}</div>
        <div className="cz-org-connector"/>
        <div className="cz-org-branches cz-org-services">{["memory","integrations","platform"].map(id=>{const node=nodes.find(n=>n.id===id);if(!node)return null;const Icon=ICONS[node.kind]||Bot;return <div className="cz-org-branch" key={id}><button className={"cz-org-node "+(selectedNode===id?"selected":"")} onClick={()=>setSelectedNode(id)}><Icon size={17}/><span><strong>{node.label}</strong><small>{node.detail}</small></span></button></div>;})}</div>
      </div>
      <div className="cz-arch-panel"><h4><ShieldAlert size={16}/> Cartographe système · contrôle transversal</h4><p><strong>Rôle :</strong> inventaire et audit en lecture seule de l’architecture, des métiers, des dépendances et des écarts de configuration. <strong>Supervision :</strong> deputy-foreman. <strong>Contre-audit :</strong> assistant-system-cartographer. Le Cartographe ne modifie pas les ressources, n’accorde aucun droit et ne déclenche aucun déploiement.</p><p>Statut du registre : CONFIGURED. Une exécution réelle nécessite le runtime serveur, la fonction owner-architecture-inspector activée et une session OWNER avec MFA AAL2.</p><button className={"cz-org-node "+(selectedNode==="system-cartographer"?"selected":"")} onClick={()=>setSelectedNode("system-cartographer")}><ShieldCheck size={17}/><span><strong>CARTOGRAPHE SYSTÈME</strong><small>Audit transversal · lecture seule · adjoint contre-audit dédié</small></span><ChevronRight size={15}/></button></div>
      <div className="cz-arch-panel"><h4><Database size={16}/> Gestionnaire mémoire Blomp · capacité et intégrité</h4><p><strong>Mission :</strong> surveiller la capacité, analyser les doublons, préparer compression et archivage réversibles, contrôler l’intégrité et signaler les seuils de saturation. <strong>Supervision :</strong> deputy-foreman. <strong>Adjoint :</strong> assistant-blomp-memory-manager.</p><p>Statut du registre : CONFIGURED — pas de runtime actif confirmé. Le service Memory Cloud utilise déjà l’API compatible S3 de Blomp à l’adresse serveur configurée, avec clés conservées côté serveur. Les opérations de stockage restent désactivées tant que OWNER n’a pas validé la configuration, les limites gratuites et les tests de restauration. Aucun compte multiple automatisé, aucune dépense et aucune suppression autonome.</p><button className={"cz-org-node "+(selectedNode==="blomp-memory-manager"?"selected":"")} onClick={()=>setSelectedNode("blomp-memory-manager")}><Database size={17}/><span><strong>GESTIONNAIRE MÉMOIRE BLOMP</strong><small>Surveillance et recommandations · lecture seule · zéro dépense</small></span><ChevronRight size={15}/></button></div>
      <div className="cz-arch-panel"><h4><Bot size={16}/> Pôle IA — exécution et intégration</h4><p><strong>Agent principal :</strong> execution-integration-main. Il décompose les objectifs en tâches, compare les options, vérifie les dépendances, prépare les changements, tests, intégrations et plans de retour arrière. Son cadre de réflexion impose faits vérifiés, hypothèses explicites, analyse des risques et critères d’acceptation.</p><p><strong>Agent IA subordonné :</strong> assistant-supabase-integration, spécialisé PostgreSQL, RLS, Auth, Edge Functions, RPC, Storage et migrations. Il rend compte à l’agent principal, puis au Contremaître adjoint.</p><p>Les deux agents sont CONFIGURED dans le registre. Ils ne disposent pas encore d’un runtime autonome confirmé. Les écritures, migrations, secrets et déploiements restent soumis aux permissions serveur et à l’approbation OWNER requise.</p><button className={"cz-org-node "+(selectedNode==="execution-integration-main"?"selected":"")} onClick={()=>setSelectedNode("execution-integration-main")}><Bot size={17}/><span><strong>AGENT PRINCIPAL EXÉCUTION & INTÉGRATION</strong><small>Planification raisonnée · coordination · supervision</small></span><ChevronRight size={15}/></button><button className={"cz-org-node "+(selectedNode==="assistant-supabase-integration"?"selected":"")} onClick={()=>setSelectedNode("assistant-supabase-integration")}><Database size={17}/><span><strong>AGENT IA SUPABASE</strong><small>Agent spécialisé rattaché au principal · lecture seule par défaut</small></span><ChevronRight size={15}/></button></div>
      <div className="cz-arch-panel"><h4><Cable size={16}/> Passerelle IA · moteurs interchangeables</h4><p>Le routeur serveur accepte quatre alias contrôlés. Les adaptateurs et tests sont dans la branche de préparation ; aucun endpoint d'inférence cloud n'est encore déclaré opérationnel.</p><div className="cz-agent-grid">{["ai-router","engine-ollama","engine-llamacpp","engine-vllm","engine-localai"].map(id=>{const node=nodes.find(n=>n.id===id);if(!node)return null;const Icon=ICONS[node.kind]||Server;return <button key={id} className="cz-agent-tile" onClick={()=>setSelectedNode(id)}><Icon size={15}/><span><strong>{node.label}</strong><small>{node.detail}</small></span><i className="off"/></button>;})}</div><small>État commun : PR #224 · intégration préparée · déploiement cloud en attente des validations de coûts et de sécurité.</small></div>
       <div className="cz-arch-panel"><h4><ShieldCheck size={16}/> Règles de hiérarchie</h4><ul><li>OWNER ROOT est le seul niveau d'approbation finale.</li><li>La gouvernance applique les règles, sans pouvoir les contourner.</li><li>La direction IA répartit les tâches, mais ne s'accorde aucun droit.</li><li>Chaque pôle reçoit uniquement les capacités nécessaires à sa mission.</li><li>Un agent délégué ne peut jamais transmettre plus de droits qu'il n'en possède.</li></ul></div>
      <div className="cz-arch-panel"><h4><Bot size={16}/> Agents métier rattachés au Contremaître</h4>{serverAgents.length?<div className="cz-agent-grid">{serverAgents.map(agent=><button key={agent.agent_key} className="cz-agent-tile" onClick={()=>{setSelectedAgent(agent.agent_key);setSection("permissions");}}><Bot size={15}/><span><strong>{agent.display_name}</strong><small>{agent.job_title} · {agent.specialty}</small></span><i className={agent.runtime_status==="ACTIVE"?"on":"off"}/></button>)}</div>:<p>Les métiers et leurs statuts s'afficheront ici après le déploiement du registre serveur et une connexion OWNER AAL2.</p>}</div>
      <div className="cz-arch-panel"><h4><Activity size={16}/> Élément sélectionné</h4><strong>{allNodes.find(n=>n.id===selectedNode)?.label || selectedNode}</strong><p>{allNodes.find(n=>n.id===selectedNode)?.detail || "Agent spécialisé"}</p></div>
    </>}
    {section==="permissions" && <>
      <div className="cz-permission-warning"><LockKeyhole size={17}/><div><strong>Refus par défaut · moindre privilège</strong><small>Les modifications locales ne sont actives qu'après publication et authentification OWNER avec MFA récente. L'application des droits dans les agents nécessite encore le contrôle avant chaque outil.</small></div></div><div className="cz-server-actions"><div><strong>Politique côté serveur</strong><small>{serverState.message}</small></div><div><button className="secondary" onClick={()=>refreshServerPolicy(true)} disabled={serverBusy}><RefreshCw size={13}/> Recharger</button><button onClick={publishServerPolicy} disabled={serverBusy||!policyLoaded||serverAgents.length===0}><ShieldCheck size={13}/> Publier</button></div></div>
      <label className="cz-agent-picker">Agent serveur concerné<select value={selectedAgent} onChange={e=>setSelectedAgent(e.target.value)} disabled={!policyLoaded||serverAgents.length===0}>{serverAgents.map(b=><option key={b.agent_key} value={b.agent_key}>{b.display_name} — {b.job_title}</option>)}</select></label>
      {!policyLoaded||serverAgents.length===0?<div className="cz-permission-warning"><LockKeyhole size={17}/><div><strong>Registre serveur non chargé</strong><small>La gouvernance n'est pas encore déployée ou l'accès OWNER AAL2 est indisponible. Les profils locaux ne peuvent pas être publiés à la place du registre.</small></div></div>:null}
      {policyLoaded&&!serverState.canSync?<div className="cz-permission-warning"><LockKeyhole size={17}/><div><strong>Lecture seule — validation MFA requise</strong><small>Le registre est consultable. Pour modifier les droits, une session OWNER avec MFA AAL2 récente est nécessaire.</small></div></div>:null}
      {selectedBot&&<div className="cz-selected-agent"><Bot size={18}/><div><strong>{selectedBot.display_name}</strong><small>{selectedBot.job_title} · {selectedBot.specialty} · {selectedBot.agent_type}{selectedBot.assistant_of?` · Adjoint de ${selectedBot.assistant_of}`:""}</small></div><span>{selectedBot.runtime_status||"CONFIGURED"}</span></div>}
      <div className="cz-permission-summary"><span>{activeGrants.length} / {permissionCount} droits attribués au profil serveur</span><button className="secondary" disabled={!policyLoaded||!serverState.canSync||!selectedBot} onClick={()=>{setGrants(v=>({...v,[selectedAgent]:[]}));setMessage("Tous les droits locaux de cet agent ont été retirés. Publie ensuite pour appliquer le changement.");}}><Trash2 size={13}/> Tout retirer</button></div>
      <div className="cz-permission-tools">
        <label className="cz-permission-search"><Search size={15}/><input value={permissionSearch} onChange={e=>setPermissionSearch(e.target.value)} placeholder="Rechercher une permission…"/></label>
        <label className="cz-critical-filter"><input type="checkbox" checked={criticalOnly} onChange={e=>setCriticalOnly(e.target.checked)}/> Afficher uniquement les droits critiques</label>
        <div className="cz-preset-row"><label>Profil de départ<select value={permissionPreset} onChange={e=>setPermissionPreset(e.target.value)}>{Object.entries(PERMISSION_PRESETS).map(([key,p])=><option key={key} value={key}>{p.label}</option>)}</select></label><button onClick={()=>applyPreset(permissionPreset)} disabled={!policyLoaded||!serverState.canSync||!selectedBot}><CheckCircle2 size={14}/> Appliquer le profil</button></div>
      </div>
      {PERMISSIONS.map(group=>{const visible=group.items.filter(([id,label,risk])=>(!criticalOnly||risk==="critical")&&(!permissionSearch||(id+" "+label+" "+group.group).toLowerCase().includes(permissionSearch.toLowerCase())));return visible.length?<div className="cz-permission-group" key={group.group}><h4>{group.group}<span className="cz-group-count">{visible.length}</span></h4>{visible.map(([id,label,risk])=><label className="cz-permission-row" key={id}><span><strong>{label}</strong><small>{id}{["high","critical"].includes(risk)&&!activeGrants.includes(id)?" · validation OWNER dédiée non disponible ici":selectedBot&&!(allowedPermissionsFor(selectedBot).includes(id))&&!activeGrants.includes(id)?" · hors périmètre de ce métier":""}</small></span><span className={"cz-risk "+risk}>{risk==="critical"?"CRITIQUE":risk==="high"?"ÉLEVÉ":risk==="medium"?"MODÉRÉ":"BAS"}</span><input type="checkbox" checked={activeGrants.includes(id)} disabled={!policyLoaded||!serverState.canSync||!selectedBot||((["high","critical"].includes(risk)||!allowedPermissionsFor(selectedBot).includes(id))&&!activeGrants.includes(id))} onChange={e=>toggleGrant(id,e.target.checked)}/></label>)}</div>:null;})}
      <div className="cz-arch-panel"><h4><Shield size={16}/> Autorisations sensibles</h4><p>Les droits critiques (suppression, secrets, dépenses, publication, production, changement de rôle) doivent toujours déclencher une validation OWNER distincte, même si la capacité est accordée. Aucun agent ne peut approuver sa propre demande.</p></div>
    </>}
    {section==="links" && <>
      <div className="cz-arch-panel"><h4><Cable size={16}/> Créer une liaison organisationnelle</h4><label>Depuis<select value={from} onChange={e=>setFrom(e.target.value)}>{allNodes.map(n=><option key={n.id} value={n.id}>{n.label}</option>)}</select></label><label>Vers<select value={to} onChange={e=>setTo(e.target.value)}>{allNodes.map(n=><option key={n.id} value={n.id}>{n.label}</option>)}</select></label><label>Nature de la liaison<input value={linkLabel} onChange={e=>setLinkLabel(e.target.value)} maxLength={50}/></label><button onClick={addLink}><Plus size={14}/> Ajouter</button><button className="secondary" onClick={checks}><Check size={14}/> Vérifier</button></div>
      <div className="cz-arch-panel cz-arch-link-list"><h4><GitBranch size={16}/> Liaisons configurées</h4>{links.map(link=><div key={link.id}><span>{allNodes.find(n=>n.id===link.from)?.label||link.from} → {allNodes.find(n=>n.id===link.to)?.label||link.to}</span><small>{link.label}</small><button aria-label="Supprimer la liaison" onClick={()=>setLinks(v=>v.filter(x=>x.id!==link.id))}><X size={14}/></button></div>)}</div>
    </>}
    <div className="cz-arch-panel">
      <h4><Activity size={16}/> Flux temps réel du Contremaître <span className={"cz-live-indicator "+(realtimeState==="live"?"is-live":"")}>{realtimeState==="live"?"CONNECTÉ":realtimeState==="checking"?"CONNEXION…":realtimeState==="blocked"?"INDISPONIBLE":"NON CONFIGURÉ"}</span></h4>
      <p>Événements de tâches et messages OWNER synchronisés par le canal Supabase existant. Les contenus des messages ne sont pas affichés ici.</p>
      {liveMessages.length ? liveMessages.slice(0,8).map(event=><div className="cz-audit-row" key={event.id}><span>{event.sender_key} → {event.recipient_key} · {event.message_type} · {event.status}</span><small>{new Date(event.updated_at||event.created_at).toLocaleString("fr-FR")}</small></div>) : <small>Aucune activité récente accessible dans cette session.</small>}
    </div>
    {message&&<p className="cz-arch-message" role="status">{message}</p>}
    {serverAudit.length>0&&<div className="cz-arch-panel"><h4><Activity size={16}/> Journal serveur récent</h4>{serverAudit.slice(0,8).map((event,i)=><div className="cz-audit-row" key={i}><span>{event.event_type} · {event.outcome}</span><small>{new Date(event.created_at).toLocaleString("fr-FR")}</small></div>)}</div>}<p className="cz-arch-footnote">Le serveur conserve la liste des agents, les droits et un journal de synchronisation. Les appels d'outils ne sont pas encore reliés à ce registre : chaque runtime devra vérifier le droit côté serveur avant toute exécution. Aucun secret n'est stocké dans le navigateur.</p>
  </section>;
}
