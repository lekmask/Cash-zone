import React, { useEffect, useMemo, useState } from "react";
import { supabase, supabaseConfigured } from "./supabase";
import "./owner-studio.css";
import {
  Activity, Archive, ArrowUpRight, Bot, Boxes, BrainCircuit, CheckCircle2,
  ChevronDown, ChevronRight, CircleAlert, Cloud, Code2, Command, Database,
  FileCode2, FileText, Folder, GitBranch, GitPullRequest, HardDrive,
  KeyRound, LayoutDashboard, LockKeyhole, MessageSquare, Network, Play,
  RefreshCw, Search, Send, Settings2, Shield, ShieldCheck, Sparkles,
  Terminal, Workflow, X
} from "lucide-react";

const REPO = "https://github.com/lekmask/Cash-zone";
const BRANCH = "feat/internal-owner-control-plane";
const FILES = [
  ["src", "App.jsx", "Frontend principal", "React"],
  ["src", "main.jsx", "Point d’entrée et gestion des erreurs", "React"],
  ["src", "style.css", "Système visuel principal", "CSS"],
  ["src", "supabase.js", "Client Supabase", "Config"],
  ["src", "compliance.js", "Configuration conformité", "JS"],
  ["supabase/functions", "owner-control-agent/index.ts", "Agent OWNER", "Deno"],
  ["supabase/functions", "integration-control-agent/index.ts", "Contrôle des intégrations", "Deno"],
  ["supabase/functions", "private-chat/index.ts", "Chat privé", "Deno"],
  ["supabase/functions", "prediction-agent/index.ts", "Agent de pronostics", "Deno"],
  ["supabase/migrations", "011_owner_console.sql", "Console OWNER", "SQL"],
  ["supabase/migrations", "014_lock_down_client_mutations.sql", "Verrouillage des écritures client", "SQL"],
  ["infra/google-cloud", "main.tf", "Infrastructure Google Cloud", "Terraform"],
  [".github/workflows", "google-cloud-audit.yml", "Audit Cloud", "YAML"],
  ["scripts", "owner-audit.sh", "Audit OWNER en lecture seule", "Shell"],
  ["scripts", "supabase-check.mjs", "Vérification Supabase", "Node"]
];
const NAV = [
  ["Vue générale", LayoutDashboard], ["Explorateur", Folder], ["Archives & Git", GitBranch],
  ["Environnements", Cloud], ["Services & données", Database], ["Agents IA", BrainCircuit],
  ["Automatisations", Workflow], ["Sécurité", ShieldCheck], ["Paramètres", Settings2]
];
const ENV_KEYS = [
  ["SUPABASE_URL", "Backend et base de données", "Supabase"],
  ["SUPABASE_ANON_KEY", "Clé publique — jamais une clé service_role", "Supabase"],
  ["OPENAI_API_KEY", "Fournisseur IA côté serveur", "IA"],
  ["OPENAI_MODEL", "Modèle configuré côté serveur", "IA"],
  ["OWNER_AGENT_ENABLED", "Interrupteur serveur de l’agent OWNER", "IA"],
  ["OWNER_AGENT_ALLOWED_ORIGINS", "Origines autorisées", "Sécurité"],
  ["TELEGRAM_BOT_TOKEN", "Bot Telegram @Agent_cashbot", "Telegram"],
  ["GCP_PROJECT_ID", "scenic-edition-516510-v4", "Google Cloud"],
  ["GCP_WIF_PROVIDER", "Workload Identity Federation", "Google Cloud"]
];

function Status({ children, tone = "muted" }) {
  return <span className={`os-status ${tone}`}><i />{children}</span>;
}
function Metric({ label, value, note, icon: Icon }) {
  return <article className="os-metric"><span className="os-metric-icon"><Icon size={18}/></span><small>{label}</small><strong>{value}</strong><em>{note}</em></article>;
}

export default function OwnerStudio() {
  const [section, setSection] = useState("Vue générale");
  const [session, setSession] = useState(null);
  const [roleState, setRoleState] = useState("checking");
  const [profileError, setProfileError] = useState("");
  const [fileSearch, setFileSearch] = useState("");
  const [expanded, setExpanded] = useState(["src", "supabase/functions", "supabase/migrations"]);
  const [chat, setChat] = useState([]);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [agentMode, setAgentMode] = useState("Analyse");
  const [envFilter, setEnvFilter] = useState("Tous");
  const [showAllTools, setShowAllTools] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!supabaseConfigured) { if (alive) setRoleState("unconfigured"); return; }
      const { data: authData, error: authError } = await supabase.auth.getSession();
      if (authError || !authData?.session?.user) { if (alive) setRoleState("unauthenticated"); return; }
      if (!alive) return;
      setSession(authData.session);
      const { data, error } = await supabase.from("profiles").select("role,display_name").eq("id", authData.session.user.id).maybeSingle();
      if (!alive) return;
      if (error) { setProfileError(error.message); setRoleState("error"); }
      else if (data?.role === "OWNER") setRoleState("owner");
      else setRoleState("forbidden");
    })();
    return () => { alive = false; };
  }, []);

  const filteredFiles = useMemo(() => FILES.filter(([folder, name, desc]) =>
    `${folder}/${name} ${desc}`.toLowerCase().includes(fileSearch.toLowerCase())
  ), [fileSearch]);

  const toggleFolder = folder => setExpanded(current =>
    current.includes(folder) ? current.filter(item => item !== folder) : [...current, folder]
  );

  const sendToAgent = async event => {
    event.preventDefault();
    const message = prompt.trim();
    if (!message || busy) return;
    setChat(current => [...current, { role: "user", text: message }]);
    setPrompt("");
    setBusy(true);
    setNotice("");
    try {
      const { data, error } = await supabase.functions.invoke("owner-agent-orchestrator", { body: { message } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setChat(current => [...current, { role: "assistant", text: data?.text || "L’agent n’a pas renvoyé de réponse." }]);
    } catch (error) {
      setChat(current => [...current, { role: "assistant", text: error?.message || "Agent indisponible. Vérifie la configuration serveur." }]);
    } finally { setBusy(false); }
  };

  const fileUrl = ([folder, name]) => `${REPO}/blob/${BRANCH}/${folder}/${name}`;
  const folders = [...new Set(filteredFiles.map(item => item[0]))];
  const visibleEnv = ENV_KEYS.filter(item => envFilter === "Tous" || item[2] === envFilter);

  if (roleState !== "owner") {
    const title = roleState === "checking" ? "Vérification des droits OWNER…" :
      roleState === "unconfigured" ? "Backend non configuré" :
      roleState === "unauthenticated" ? "Connexion requise" :
      roleState === "forbidden" ? "Accès réservé au OWNER" : "Vérification impossible";
    return <main className="owner-studio os-gate"><div className="os-gate-card"><span className="os-brand">CZ<span>/</span>OWNER</span><LockKeyhole size={28}/><h1>{title}</h1><p>{roleState === "forbidden" ? "Cette console est réservée au compte dont le rôle serveur est OWNER." : roleState === "unconfigured" ? "Configure le client Supabase avant d’ouvrir la console." : roleState === "unauthenticated" ? "Connecte-toi à CASH ZONE avec ton compte OWNER, puis ouvre /owner-studio." : profileError || "Contrôle d’identité et de rôle en cours."}</p><a className="os-button" href="/">Retour à CASH ZONE</a></div></main>;
  }

  return <main className="owner-studio">
    <aside className="os-sidebar">
      <a className="os-brand" href="/owner-studio">CZ<span>/</span>OWNER</a>
      <div className="os-project-chip"><span className="os-project-dot"/><div><b>CASH ZONE</b><small>Centre de contrôle</small></div><ChevronDown size={14}/></div>
      <small className="os-nav-label">ESPACE PROJET</small>
      <nav>{NAV.map(([label, Icon]) => <button key={label} className={section === label ? "active" : ""} onClick={() => setSection(label)}><Icon size={17}/><span>{label}</span>{section === label && <i/>}</button>)}</nav>
      <div className="os-sidebar-bottom"><Status tone="good">Session OWNER vérifiée</Status><a href={REPO} target="_blank" rel="noreferrer">Ouvrir GitHub <ArrowUpRight size={13}/></a><small>Projet · lekmask/Cash-zone</small></div>
    </aside>
    <section className="os-main">
      <header className="os-topbar"><div><span>WORKSPACE / CASH ZONE</span><h1>{section}</h1></div><div className="os-top-actions"><Status tone="good">OWNER authentifié</Status><button title="Actualiser" onClick={() => window.location.reload()}><RefreshCw size={16}/></button><a href={REPO} target="_blank" rel="noreferrer" aria-label="GitHub"><GitBranch size={17}/></a></div></header>
      {notice && <div className="os-notice">{notice}<button onClick={() => setNotice("")}><X size={14}/></button></div>}
      {section === "Vue générale" && <div className="os-page">
        <div className="os-welcome"><div><span className="os-eyebrow"><Sparkles size={13}/> OWNER COMMAND CENTER</span><h2>Tout ton projet.<br/><span>Un seul poste de commande.</span></h2><p>Supervise le code, les services, les agents IA, les environnements et les opérations sensibles.</p></div><div className="os-orb"><BrainCircuit size={44}/><span>OWNER CORE</span></div></div>
        <div className="os-metrics"><Metric label="DÉPÔT GITHUB" value="Connecté" note="Navigation externe active" icon={Code2}/><Metric label="AGENT OWNER" value="Disponible*" note="Selon configuration serveur" icon={Bot}/><Metric label="BASE SUPABASE" value="Connectée*" note="Session et rôle vérifiés" icon={Database}/><Metric label="PRODUCTION" value="Protégée" note="Aucune action automatique" icon={Shield}/></div>
        <div className="os-grid-two"><article className="os-panel"><div className="os-panel-head"><div><small>RACCOURCIS</small><h3>Ouvrir un espace</h3></div><Command size={18}/></div><div className="os-shortcuts">{NAV.slice(1).map(([label,Icon])=><button key={label} onClick={()=>setSection(label)}><Icon size={18}/><span>{label}</span><ChevronRight size={15}/></button>)}</div></article><article className="os-panel"><div className="os-panel-head"><div><small>PROJET ACTUEL</small><h3>Références & ressources</h3></div><Boxes size={18}/></div><div className="os-resource-list"><a href={REPO} target="_blank" rel="noreferrer"><Code2/>Dépôt GitHub <ArrowUpRight/></a><a href={`${REPO}/tree/${BRANCH}`} target="_blank" rel="noreferrer"><GitBranch/>Branche de travail <ArrowUpRight/></a><a href={`${REPO}/archive/refs/heads/${BRANCH}.zip`} target="_blank" rel="noreferrer"><Archive/>Télécharger l’archive ZIP <ArrowUpRight/></a><a href="https://supabase.com/dashboard/project/gsybqmxspsuvtypmhtwr" target="_blank" rel="noreferrer"><Database/>Projet Supabase <ArrowUpRight/></a></div></article></div>
        <article className="os-panel os-roadmap"><div className="os-panel-head"><div><small>CAPACITÉS DU MANAGER</small><h3>Centre de commande modulaire</h3></div><Status tone="warn">Connecteurs à activer</Status></div><div className="os-capabilities">{[["Explorateur","Navigation fichiers et liens GitHub"],["Archives","Accès aux archives et versions du dépôt"],["Environnements","Inventaire des variables sans exposer leurs valeurs"],["Agents","Chat IA, tâches, rôles et limites"],["Automatisations","Workflows, exécutions et approbations"],["Sécurité","MFA, rôles, audit et arrêt d’urgence"]].map(([a,b])=><div key={a}><CheckCircle2 size={16}/><span><b>{a}</b><small>{b}</small></span></div>)}</div></article>
        <p className="os-footnote">* Les indicateurs ne remplacent pas un contrôle en temps réel des services distants. Les intégrations non connectées sont signalées comme telles.</p>
      </div>}
      {section === "Explorateur" && <div className="os-page"><div className="os-section-intro"><div><span className="os-eyebrow">PROJECT FILE SYSTEM</span><h2>Explorateur du dépôt</h2><p>Parcours les fichiers connus et ouvre leur version GitHub. Les modifications de fichiers seront activées via un connecteur serveur sécurisé.</p></div><a className="os-button" href={`${REPO}/tree/${BRANCH}`} target="_blank" rel="noreferrer">Parcourir le dépôt <ArrowUpRight size={15}/></a></div><div className="os-explorer"><div className="os-explorer-toolbar"><span><HardDrive size={15}/> /workspaces/Cash-zone</span><label><Search size={15}/><input value={fileSearch} onChange={e=>setFileSearch(e.target.value)} placeholder="Rechercher un fichier…"/></label></div><div className="os-tree">{folders.map(folder=><div key={folder}><button className="os-folder" onClick={()=>toggleFolder(folder)}>{expanded.includes(folder)?<ChevronDown/>:<ChevronRight/>}<Folder size={16}/>{folder}</button>{expanded.includes(folder)&&filteredFiles.filter(file=>file[0]===folder).map(file=><a className="os-file" key={file[1]} href={fileUrl(file)} target="_blank" rel="noreferrer"><FileCode2 size={15}/><span>{file[1]}<small>{file[2]}</small></span><em>{file[3]}</em><ArrowUpRight size={14}/></a>)}</div>)}{filteredFiles.length===0&&<p className="os-empty">Aucun fichier ne correspond à cette recherche.</p>}</div></div><div className="os-note"><CircleAlert size={16}/> Explorateur de référence : il présente les chemins repérés dans le dépôt. La lecture/écriture locale et l’édition de secrets nécessitent encore un service de fichiers autorisé.</div></div>}
      {section === "Archives & Git" && <div className="os-page"><div className="os-section-intro"><div><span className="os-eyebrow">VERSION CONTROL</span><h2>Branches, commits & archives</h2><p>Accès direct aux branches, historiques, pull requests et archives GitHub.</p></div></div><div className="os-grid-two">{[["Dépôt complet", "Code, issues et paramètres visibles selon tes droits",REPO,Code2],["Branche OWNER",BRANCH,`${REPO}/tree/${BRANCH}`,GitBranch],["Pull requests","Revue des changements et conflits",`${REPO}/pulls`,GitPullRequest],["Actions & pipelines","Historique CI, tests et déploiements",`${REPO}/actions`,Activity],["Commits","Historique des modifications",`${REPO}/commits/${BRANCH}`,Terminal],["Archive ZIP","Télécharger une copie de la branche",`${REPO}/archive/refs/heads/${BRANCH}.zip`,Archive]].map(([title,desc,url,Icon])=><a className="os-link-card" key={title} href={url} target="_blank" rel="noreferrer"><Icon size={20}/><span><b>{title}</b><small>{desc}</small></span><ArrowUpRight size={16}/></a>)}</div></div>}
      {section === "Environnements" && <div className="os-page"><div className="os-section-intro"><div><span className="os-eyebrow">CONFIGURATION & SECRETS</span><h2>Variables et environnements</h2><p>Inventaire des noms attendus. Les valeurs ne sont jamais affichées dans cette console.</p></div><Status tone="warn">Inventaire serveur requis</Status></div><div className="os-filter-row">{["Tous","Supabase","IA","Google Cloud","Telegram","Sécurité"].map(value=><button className={envFilter===value?"selected":""} key={value} onClick={()=>setEnvFilter(value)}>{value}</button>)}</div><div className="os-env-list">{visibleEnv.map(([key,desc,group])=><article key={key}><span className="os-env-icon"><KeyRound size={16}/></span><div><b>{key}</b><small>{desc}</small></div><span className="os-env-group">{group}</span><Status>À vérifier</Status></article>)}</div><div className="os-note"><Shield size={16}/> Ne colle jamais de clé secrète dans le chat. Les actions créer/modifier/supprimer une variable doivent passer par Secret Manager ou les secrets Supabase avec MFA et approbation explicite.</div></div>}
      {section === "Services & données" && <div className="os-page"><div className="os-section-intro"><div><span className="os-eyebrow">BACKEND TOPOLOGY</span><h2>Services & données</h2><p>Vue d’ensemble des briques connectées et des contrôles à compléter.</p></div></div><div className="os-service-grid">{[["Supabase","Auth · PostgreSQL · RLS · Edge Functions","Backend"],["Google Cloud","IAM · WIF · Monitoring · Cloud Run","Cloud"],["GitHub","Dépôt · Actions · Pull requests","Code"],["Telegram","Mini App · @Agent_cashbot","Canal"],["OpenAI","Agent OWNER · chat · pronostics","IA"],["Cloudflare","Workers · Pages · DNS · logs","Edge"]].map(([name,desc,tag])=><article className="os-service" key={name}><span>{tag}</span><h3>{name}</h3><p>{desc}</p><Status>Connecteur à vérifier</Status></article>)}</div></div>}
      {section === "Agents IA" && <div className="os-page"><div className="os-section-intro"><div><span className="os-eyebrow">MULTI-AGENT WORKSPACE</span><h2>Studio des agents IA</h2><p>5 spécialistes parallèles coordonnés par un orchestrateur, chacun avec son périmètre, ses tâches atomiques et ses points de contrôle.</p></div><Status tone="good">Chat OWNER sécurisé</Status></div><div className="os-agent-grid">{[["Coordinateur","Répartit les missions et consolide les résultats",BrainCircuit],["GitHub & code","Dépôt, branches, fichiers, CI et dépendances",Code2],["Supabase & données","PostgreSQL, Auth, RLS et migrations",Database],["Cloud & DevOps","GCP, Cloudflare, Vercel et pipelines",Cloud],["Sécurité & conformité","Menaces, secrets, IAM et conformité",ShieldCheck],["Architecture & QA","Contrats, dépendances, tests et performance",Workflow]].map(([name,desc,Icon])=><article className="os-agent-card" key={name}><Icon size={20}/><b>{name}</b><small>{desc}</small><Status>Spécification / accès à vérifier</Status></article>)}</div><div className="os-note"><LockKeyhole size={16}/> Les cinq spécialistes travaillent en parallèle et rendent des propositions structurées. Cette première version ne possède pas encore de verrous persistants ni de connecteurs d’exécution : aucune écriture n’est effectuée. Les accès outils et l’exécution coordonnée seront ajoutés par étapes.</div></div>}
      {section === "Automatisations" && <div className="os-page"><div className="os-section-intro"><div><span className="os-eyebrow">WORKFLOW CONTROL</span><h2>Automatisations & tâches</h2><p>Centre de suivi des workflows et validations.</p></div></div><div className="os-grid-two"><a className="os-link-card" href={`${REPO}/actions`} target="_blank" rel="noreferrer"><Workflow/><span><b>GitHub Actions</b><small>Consulter les exécutions, logs et artefacts</small></span><ArrowUpRight/></a><a className="os-link-card" href={`${REPO}/pulls`} target="_blank" rel="noreferrer"><GitPullRequest/><span><b>Pull requests</b><small>Revoir les propositions de correctifs</small></span><ArrowUpRight/></a></div><article className="os-panel os-approval"><div className="os-panel-head"><div><small>APPROBATION OWNER</small><h3>Opérations qui exigent ton accord</h3></div><ShieldCheck/></div>{["Créer ou modifier des secrets","Modifier les rôles IAM et identités","Exécuter une migration SQL","Modifier les portefeuilles, soldes ou paiements","Déployer en production ou changer le domaine","Supprimer des ressources ou archives"].map(item=><div key={item}><LockKeyhole size={15}/>{item}<Status tone="warn">Validation requise</Status></div>)}</article></div>}
      {section === "Sécurité" && <div className="os-page"><div className="os-section-intro"><div><span className="os-eyebrow">ZERO TRUST / LEAST PRIVILEGE</span><h2>Sécurité & audit</h2><p>État des contrôles de protection et accès rapides aux vérifications.</p></div></div><div className="os-security-list">{[["Rôle OWNER","Vérifié côté serveur pour cette session"],["MFA","À contrôler dans Supabase Auth"],["Secrets","Valeurs non exposées à l’interface"],["Google Cloud IAM","Audit authentifié requis"],["RLS Supabase","Tests et politiques à réviser"],["Journal d’audit","À connecter à l’inventaire réel"],["Arrêt d’urgence","À implémenter côté orchestrateur"]].map(([a,b])=><article key={a}><ShieldCheck size={18}/><span><b>{a}</b><small>{b}</small></span><Status>À vérifier</Status></article>)}</div><a className="os-button" href="https://supabase.com/dashboard/project/gsybqmxspsuvtypmhtwr/auth/users" target="_blank" rel="noreferrer">Ouvrir Supabase Auth <ArrowUpRight size={15}/></a></div>}
      {section === "Paramètres" && <div className="os-page"><div className="os-section-intro"><div><span className="os-eyebrow">WORKSPACE SETTINGS</span><h2>Paramètres du manager</h2><p>Préférences d’affichage et liens de gestion du projet.</p></div></div><article className="os-panel"><div className="os-panel-head"><div><small>IDENTITÉ DU PROJET</small><h3>CASH ZONE</h3></div><Settings2/></div><div className="os-setting-row"><span>Dépôt GitHub</span><a href={REPO} target="_blank" rel="noreferrer">lekmask/Cash-zone <ArrowUpRight size={14}/></a></div><div className="os-setting-row"><span>Branche de référence</span><b>{BRANCH}</b></div><div className="os-setting-row"><span>Projet Google Cloud</span><b>scenic-edition-516510-v4</b></div><div className="os-setting-row"><span>Projet Supabase</span><b>gsybqmxspsuvtypmhtwr</b></div></article></div>}
      <footer className="os-footer"><span>CASH ZONE OWNER CONSOLE · BUILD FOUNDATION</span><span>Les fonctions distantes non connectées sont signalées explicitement.</span></footer>
    </section>
    <button className="os-chat-fab" onClick={()=>setSection("Agents IA")} title="Ouvrir le studio IA"><MessageSquare size={20}/><span>Agent OWNER</span></button>
    <aside className="os-chat-dock">
      <div className="os-chat-head"><span className="os-chat-avatar"><Sparkles size={17}/></span><div><b>Agent OWNER</b><small>5 spécialistes parallèles · consultation</small></div><Status tone="good">En ligne*</Status></div>
      <div className="os-chat-tools"><button onClick={()=>setAgentMode("Analyse")} className={agentMode==="Analyse"?"active":""}>Analyse</button><button onClick={()=>setAgentMode("Planification")} className={agentMode==="Planification"?"active":""}>Planifier</button><button onClick={()=>setAgentMode("Aide")} className={agentMode==="Aide"?"active":""}>Aide</button></div>
      <div className="os-chat-messages">{chat.length===0&&<div className="os-chat-welcome"><BrainCircuit size={25}/><b>Que veux-tu piloter ?</b><p>Demande un audit, une analyse de code ou un plan de correction. L’agent distingue les faits des hypothèses.</p><div>{["Audite les risques du projet","Prépare un plan de stabilisation","Explique les environnements et secrets"].map(q=><button key={q} onClick={()=>setPrompt(q)}>{q}<ArrowUpRight size={13}/></button>)}</div></div>}{chat.map((item,index)=><article className={item.role} key={index}><small>{item.role==="user"?"TOI":"AGENT OWNER"}</small><p>{item.text}</p></article>)}{busy&&<div className="os-thinking"><span/><span/><span/>Analyse en cours…</div>}</div>
      <form className="os-chat-form" onSubmit={sendToAgent}><textarea value={prompt} onChange={e=>setPrompt(e.target.value)} rows={2} maxLength={5000} placeholder={`Demande à l’agent de ${agentMode.toLowerCase()}…`} disabled={busy}/><button type="submit" disabled={busy||!prompt.trim()}><Send size={17}/></button></form>
      <small className="os-chat-warning">5 spécialistes parallèles · propositions uniquement · aucun secret · aucune commande exécutée.</small>
    </aside>
  </main>;
}
