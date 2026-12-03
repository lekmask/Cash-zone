import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowRight, Bot, CheckCircle2, ChevronRight, CircleAlert,
  Cloud, Code2, Database, GitBranch, GitPullRequest, LayoutDashboard,
  LockKeyhole, LogOut, MessageSquare, Plus, RefreshCw, Send, ShieldCheck,
  Sparkles, Terminal, Workflow, X
} from "lucide-react";
import { supabase, supabaseConfigured } from "./supabase";
import "./owner-studio.css";

const REPO = "https://github.com/lekmask/Cash-zone";
const SUPABASE_DASHBOARD = "https://supabase.com/dashboard/project/gsybqmxspsuvtypmhtwr";
const VERCEL_PROJECT = "https://vercel.com/krs93bangbang-8237/cash-zone";
const GCP_PROJECT = "https://console.cloud.google.com/home/dashboard?project=scenic-edition-516510-v4";
const APP_HOME = window.location.pathname.replace(/owner-studio\/?$/, "") || "/";
const OWNER_STUDIO_URL = `${APP_HOME.endsWith("/") ? APP_HOME : `${APP_HOME}/`}owner-studio`;

const NAV = [
  ["Vue générale", LayoutDashboard],
  ["Équipes IA", Bot],
  ["Tâches", Workflow],
  ["Services", Cloud],
  ["Sécurité", ShieldCheck],
  ["Assistant OWNER", MessageSquare]
];

const TEAMS = [
  { id: "github", name: "GitHub & ingénierie", icon: Code2, lead: "Responsable code", agents: ["Audit fichiers et dépendances", "CI, tests et qualité"] },
  { id: "data", name: "Supabase & données", icon: Database, lead: "Responsable données", agents: ["Schéma, index et RLS", "RPC, Edge Functions et migrations"] },
  { id: "cloud", name: "Cloud & DevOps", icon: Cloud, lead: "Responsable infrastructure", agents: ["Cloudflare et hébergement", "Vercel, Google Cloud et IAM"] },
  { id: "security", name: "Sécurité & conformité", icon: ShieldCheck, lead: "Responsable sécurité", agents: ["Identité, sessions et secrets", "Fraude, KYC/AML et conformité"] },
  { id: "qa", name: "Architecture & QA", icon: CheckCircle2, lead: "Responsable qualité", agents: ["Architecture et contrats API", "Tests, performance et régressions"] }
];

const STATUS_LABELS = {
  REQUESTED: "En attente",
  PROCESSING: "En cours",
  COMPLETED: "Terminée",
  CANCELLED: "Annulée",
  FAILED: "Échec"
};

const CATEGORIES = ["GENERAL", "ERREUR", "FONCTIONNALITE", "APPARENCE", "CONTENU"];
const concurrencyCapEnabled = import.meta.env.VITE_OWNER_CONCURRENCY_CAP_ENABLED === "true";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

function Status({ value }) {
  const tone = value === "COMPLETED" ? "good" : value === "FAILED" ? "danger" : value === "PROCESSING" ? "active" : value === "CANCELLED" ? "muted" : "pending";
  return <span className={`om-status ${tone}`}>{STATUS_LABELS[value] || value || "Inconnu"}</span>;
}

export default function OwnerStudio() {
  const [section, setSection] = useState("Vue générale");
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authState, setAuthState] = useState("checking");
  const [authError, setAuthError] = useState("");
  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [activeTaskCount, setActiveTaskCount] = useState(0);
  const [concurrencyCap, setConcurrencyCap] = useState(2);
  const [savedConcurrencyCap, setSavedConcurrencyCap] = useState(2);
  const [concurrencyLoading, setConcurrencyLoading] = useState(false);
  const [concurrencySaving, setConcurrencySaving] = useState(false);
  const [taskError, setTaskError] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskPrompt, setTaskPrompt] = useState("");
  const [taskCategory, setTaskCategory] = useState("GENERAL");
  const [creatingTask, setCreatingTask] = useState(false);
  const [workerBusy, setWorkerBusy] = useState(false);
  const [inspectionBusy, setInspectionBusy] = useState(false);
  const [lastInspection, setLastInspection] = useState(null);
  const [specialistRoster, setSpecialistRoster] = useState([]);
  const [taskAction, setTaskAction] = useState("");
  const [chat, setChat] = useState([]);
  const [chatPrompt, setChatPrompt] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("ALL");

  const loadTasks = useCallback(async () => {
    if (!supabase || !session?.user?.id) return;
    setTasksLoading(true);
    setTaskError("");
    try {
      const taskQuery = supabase.from("owner_agent_tasks")
        .select("id,title,prompt,category,status,result,created_at,updated_at")
        .eq("owner_id", session.user.id)
        .order("created_at", { ascending: false })
        .limit(100);
      const [{ data, error }, activeResult] = await Promise.all([
        taskQuery,
        concurrencyCapEnabled
          ? supabase.from("owner_agent_tasks")
              .select("id", { count: "exact", head: true })
              .eq("owner_id", session.user.id)
              .eq("status", "PROCESSING")
              .gt("lock_expires_at", new Date().toISOString())
          : Promise.resolve({ count: 0, error: null })
      ]);
      if (error) throw error;
      if (activeResult.error) throw activeResult.error;
      setTasks(data || []);
      setActiveTaskCount(activeResult.count || 0);
    } catch (error) {
      setTaskError(error?.message || "Impossible de charger la file de tâches.");
    } finally {
      setTasksLoading(false);
    }
  }, [session?.user?.id]);

  useEffect(() => {
    let alive = true;
    const verify = async () => {
      if (!supabaseConfigured || !supabase) {
        if (alive) setAuthState("unconfigured");
        return;
      }
      const { data: authData, error: authError } = await supabase.auth.getSession();
      if (authError || !authData?.session?.user) {
        if (alive) setAuthState("unauthenticated");
        return;
      }
      const currentSession = authData.session;
      const { data, error } = await supabase
        .from("profiles")
        .select("role,display_name")
        .eq("id", currentSession.user.id)
        .maybeSingle();
      if (!alive) return;
      if (error) {
        setAuthError(error.message);
        setAuthState("error");
      } else if (data?.role === "OWNER") {
        setSession(currentSession);
        setProfile(data);
        setAuthState("owner");
      } else {
        setAuthState("forbidden");
      }
    };
    verify();
    return () => { alive = false; };
  }, []);

  const loadConcurrencySettings = useCallback(async () => {
    if (!concurrencyCapEnabled || !supabase || authState !== "owner") return;
    setConcurrencyLoading(true);
    try {
      const { data, error } = await supabase.rpc("owner_agent_get_concurrency_cap");
      if (error) throw error;
      const value = Number(data);
      if (!Number.isInteger(value) || value < 1 || value > 10) throw new Error("Le plafond retourné par le serveur est invalide.");
      setConcurrencyCap(value);
      setSavedConcurrencyCap(value);
    } catch (error) {
      setTaskError(error?.message || "Impossible de charger le plafond de concurrence.");
    } finally {
      setConcurrencyLoading(false);
    }
  }, [authState]);

  const saveConcurrencyCap = async () => {
    if (!concurrencyCapEnabled || !supabase || concurrencySaving) return;
    setConcurrencySaving(true);
    setTaskError("");
    setNotice("");
    try {
      const { data, error } = await supabase.rpc("owner_agent_set_concurrency_cap", {
        p_max_concurrent_tasks: concurrencyCap
      });
      if (error) throw error;
      const value = Number(data);
      if (!Number.isInteger(value) || value < 1 || value > 10) throw new Error("Le serveur a renvoyé un plafond inattendu.");
      setConcurrencyCap(value);
      setSavedConcurrencyCap(value);
      setNotice("Plafond OWNER enregistré : " + value + " tâche(s) simultanée(s).");
      await loadTasks();
    } catch (error) {
      setTaskError(error?.message || "Le plafond n'a pas pu être enregistré.");
      await loadConcurrencySettings();
    } finally {
      setConcurrencySaving(false);
    }
  };

  useEffect(() => {
    if (authState === "owner") {
      loadTasks();
      if (concurrencyCapEnabled) loadConcurrencySettings();
    }
  }, [authState, loadTasks, loadConcurrencySettings]);

  const counts = useMemo(() => ({
    total: tasks.length,
    requested: tasks.filter(task => task.status === "REQUESTED").length,
    processing: tasks.filter(task => task.status === "PROCESSING").length,
    completed: tasks.filter(task => task.status === "COMPLETED").length,
    failed: tasks.filter(task => task.status === "FAILED").length
  }), [tasks]);

  const visibleTasks = useMemo(() => tasks.filter(task => filter === "ALL" || task.status === filter), [tasks, filter]);

  const runArchitectureInspection = async triggerSource => {
    if (!supabase || inspectionBusy) return null;
    setInspectionBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("owner-architecture-inspector", {
        body: { trigger_source: triggerSource || "manual" }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setSpecialistRoster(Array.isArray(data.specialists) ? data.specialists : []);
      setLastInspection({
        snapshotId: data.snapshot_id,
        fingerprint: data.schema_fingerprint,
        specialists: data.specialist_count,
        at: new Date().toISOString(),
        report: data.report
      });
      return data;
    } catch (error) {
      setTaskError(error?.message || "L’inspecteur d’architecture est indisponible.");
      return null;
    } finally {
      setInspectionBusy(false);
    }
  };

  useEffect(() => {
    if (authState === "owner") runArchitectureInspection("manual");
  }, [authState]);

  const createTask = async event => {
    event.preventDefault();
    if (!supabase || !session?.user?.id || creatingTask) return;
    const title = taskTitle.trim();
    const prompt = taskPrompt.trim();
    if (title.length < 3 || prompt.length < 5) {
      setTaskError("Ajoute un titre (3 caractères minimum) et une consigne (5 caractères minimum).");
      return;
    }
    setCreatingTask(true);
    setTaskError("");
    try {
      const inspection = await runArchitectureInspection("task_created");
      if (!inspection) throw new Error("Inspection obligatoire indisponible : la tâche n’a pas été créée.");
      const { error } = await supabase.from("owner_agent_tasks").insert({
        owner_id: session.user.id,
        title,
        prompt,
        category: taskCategory,
        resource_keys: [`domain:${taskCategory.toLowerCase()}`],
        status: "REQUESTED"
      });
      if (error) throw error;
      setTaskTitle("");
      setTaskPrompt("");
      setNotice("Tâche enregistrée après inspection complète de la base.");
      await loadTasks();
    } catch (error) {
      setTaskError(error?.message || "La tâche n’a pas pu être enregistrée.");
    } finally {
      setCreatingTask(false);
    }
  };

  const updateTask = async (task, nextStatus) => {
    if (!supabase || !session?.user?.id || taskAction) return;
    const allowed = (task.status === "REQUESTED" && nextStatus === "CANCELLED")
      || (task.status === "FAILED" && nextStatus === "REQUESTED");
    if (!allowed) return;
    setTaskAction(task.id);
    setTaskError("");
    try {
      const inspection = await runArchitectureInspection("task_updated");
      if (!inspection) throw new Error("Inspection obligatoire indisponible : la tâche n’a pas été modifiée.");
      const { error } = await supabase.from("owner_agent_tasks")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", task.id)
        .eq("owner_id", session.user.id)
        .eq("status", task.status);
      if (error) throw error;
      setNotice(nextStatus === "CANCELLED"
        ? "Tâche annulée après inspection complète."
        : "Tâche remise en attente après inspection complète.");
      await loadTasks();
    } catch (error) {
      setTaskError(error?.message || "Impossible de modifier cette tâche.");
    } finally {
      setTaskAction("");
    }
  };

  const processNextTask = async () => {
    if (!supabase || workerBusy) return;
    setWorkerBusy(true);
    setTaskError("");
    setNotice("");
    try {
      const { data, error } = await supabase.functions.invoke("owner-agent-worker", { body: {} });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (data?.no_task) {
        setNotice(data.message || "Aucune tâche éligible dans la file.");
      } else {
        setNotice(`Tâche « ${data?.title || "OWNER"} » terminée par les équipes IA.`);
      }
      await loadTasks();
    } catch (error) {
      setTaskError(error?.message || "Worker indisponible. Vérifie que la migration et la fonction serveur sont activées.");
    } finally {
      setWorkerBusy(false);
    }
  };

  const sendToAgent = async event => {
    event.preventDefault();
    const message = chatPrompt.trim();
    if (!message || chatBusy || !supabase) return;
    setChat([...chat, { role: "user", text: message }]);
    setChatPrompt("");
    setChatBusy(true);
    setChatError("");
    try {
      const { data, error } = await supabase.functions.invoke("owner-control-agent", {
        body: { message, trigger_source: "owner_action" }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setChat(current => [...current, {
        role: "assistant",
        text: data?.text || "Le contremaître n’a pas renvoyé de synthèse.",
        hierarchy: data?.hierarchy
      }]);
    } catch (error) {
      setChatError(error?.message || "Agent OWNER indisponible. Vérifie les secrets serveur et OWNER_AGENT_ENABLED.");
    } finally {
      setChatBusy(false);
    }
  };

  const signOut = async () => {
    await supabase?.auth.signOut();
    window.location.assign(APP_HOME);
  };

  if (authState !== "owner") {
    const title = authState === "checking" ? "Vérification OWNER…" :
      authState === "unconfigured" ? "Backend non configuré" :
      authState === "unauthenticated" ? "Connexion requise" :
      authState === "forbidden" ? "Accès réservé au OWNER" : "Vérification impossible";
    return <main className="owner-manager om-gate">
      <section><span className="om-brand">CASH ZONE <i>/</i> MANAGER</span><LockKeyhole size={28}/><h1>{title}</h1>
        <p>{authState === "unauthenticated" ? "Connecte-toi avec ton compte OWNER depuis CASH ZONE, puis ouvre ce manager." :
          authState === "forbidden" ? "Ton profil n’a pas le rôle OWNER. Aucun accès aux données de gestion n’a été accordé." :
          authError || "La session et le rôle sont vérifiés côté Supabase."}</p>
        <a className="om-button" href={APP_HOME}>Retour à CASH ZONE</a>
      </section>
    </main>;
  }

  return <main className="owner-manager">
    <aside className="om-sidebar">
      <a className="om-brand" href={OWNER_STUDIO_URL}>CASH ZONE <i>/</i> MANAGER</a>
      <div className="om-user"><span>{(profile?.display_name || "OWNER").slice(0,1).toUpperCase()}</span><div><b>{profile?.display_name || "OWNER"}</b><small>Accès propriétaire vérifié</small></div></div>
      <nav>{NAV.map(([label, Icon]) => <button key={label} className={section === label ? "selected" : ""} onClick={() => setSection(label)}><Icon size={17}/>{label}<ChevronRight size={14}/></button>)}</nav>
      <div className="om-sidebar-bottom"><span className="om-live-dot"/> Session sécurisée <button onClick={signOut}><LogOut size={14}/> Déconnexion</button></div>
    </aside>

    <section className="om-main">
      <header className="om-header">
        <div><small>ESPACE OWNER / CASH ZONE</small><h1>{section}</h1></div>
        <div className="om-header-actions"><span className="om-owner-pill"><ShieldCheck size={14}/> OWNER</span><button onClick={loadTasks} title="Actualiser les tâches"><RefreshCw size={16}/></button><a href={REPO} target="_blank" rel="noreferrer" title="Dépôt GitHub"><GitBranch size={16}/></a></div>
      </header>

      {notice && <div className="om-notice"><CheckCircle2 size={16}/>{notice}<button onClick={() => setNotice("")}><X size={15}/></button></div>}

      {section === "Vue générale" && <div className="om-page">
        <section className="om-hero"><div><span className="om-eyebrow"><Sparkles size={13}/> OWNER COMMAND CENTER</span><h2>Le poste de pilotage<br/><em>de CASH ZONE.</em></h2><p>Gère les tâches du projet, supervise les équipes IA et accède aux services depuis une console protégée.</p></div><div className="om-hero-mark"><Bot size={42}/><b>OWNER CORE</b><small>5 équipes · agents métiers dynamiques</small></div></section>
        <div className="om-metrics">
          <article><small>TÂCHES TOTALES</small><b>{counts.total}</b><span>File OWNER</span></article>
          <article><small>EN ATTENTE</small><b>{counts.requested}</b><span>À traiter par un worker</span></article>
          <article><small>EN COURS</small><b>{counts.processing}</b><span>Réservées par un worker</span></article>
          <article><small>TERMINÉES</small><b>{counts.completed}</b><span>Résultats enregistrés</span></article>
        </div>
        <div className="om-grid-two">
          <article className="om-panel"><header><div><small>GESTION IMMÉDIATE</small><h3>Actions du manager</h3></div><LayoutDashboard size={18}/></header>
            <button className="om-action-row" onClick={() => setSection("Tâches")}><Plus/>Créer et suivre une tâche<ArrowRight/></button>
            <button className="om-action-row" onClick={() => setSection("Équipes IA")}><Bot/>Consulter les équipes IA<ArrowRight/></button>
            <button className="om-action-row" onClick={() => setSection("Assistant OWNER")}><MessageSquare/>Interroger le contremaître<ArrowRight/></button>
          </article>
          <article className="om-panel"><header><div><small>DERNIÈRES TÂCHES</small><h3>Activité récente</h3></div><Activity size={18}/></header>
            {tasks.slice(0,4).map(task=><div className="om-mini-task" key={task.id}><span>{task.title}</span><Status value={task.status}/></div>)}
            {tasks.length === 0 && <p className="om-muted">Aucune tâche enregistrée pour ce compte OWNER.</p>}
            <button className="om-text-button" onClick={() => setSection("Tâches")}>Ouvrir la file complète <ArrowRight size={14}/></button>
          </article>
        </div>
        <p className="om-footnote">La console n’affiche pas de faux indicateurs : les compteurs viennent de la table OWNER. Les connecteurs et opérations non branchés restent signalés comme indisponibles.</p>
      </div>}

      {section === "Équipes IA" && <div className="om-page">
        <div className="om-section-intro"><div><span className="om-eyebrow">ORCHESTRATION HIÉRARCHIQUE</span><h2>Contremaître & équipes spécialisées</h2><p>Le contremaître inspecte la base avant chaque action, distribue les missions aux équipes et active les agents métiers pertinents depuis le registre serveur.</p></div><span className="om-pill pending">Worker serveur à déployer</span></div>
        <article className="om-foreman"><span><Bot size={25}/></span><div><b>Contremaître OWNER</b><small>Planification · arbitrage · synthèse finale · validation des dépendances</small></div><span className="om-pill">Coordinateur</span></article>
        <div className="om-team-grid">{TEAMS.map(team=>{const Icon=team.icon;return <article className="om-team" key={team.id}><header><Icon size={19}/><span><b>{team.name}</b><small>{team.lead}</small></span><span className="om-team-count">2</span></header>{team.agents.map((agent,index)=><div className="om-subagent" key={agent}><span className="om-agent-dot"/><span><b>{agent}</b><small>Sous-agent {index+1} · analyse consultative</small></span></div>)}</article>})}</div>
        <article className="om-panel om-specialist-directory">
          <header><div><small>REGISTRE DYNAMIQUE</small><h3>Métiers spécialisés actifs</h3></div><span className="om-team-count">{specialistRoster.length}</span></header>
          <p className="om-muted">Le registre serveur est synchronisé depuis le manifeste des métiers. Un métier retiré est archivé ; son historique n’est jamais effacé.</p>
          {specialistRoster.length
            ? <div className="om-specialist-list">{specialistRoster.map(agent=><div className="om-specialist-row" key={agent.slug}><span className="om-agent-dot"/><span><b>{agent.name}</b><small>{agent.team_key} · v{agent.version}</small></span><code>{agent.slug}</code></div>)}</div>
            : <p className="om-muted">Lance une inspection complète pour charger le répertoire dynamique des agents métiers.</p>}
          <button className="om-button secondary" onClick={() => runArchitectureInspection("manual")} disabled={inspectionBusy}>{inspectionBusy?"Inspection…":"Synchroniser et inspecter"}</button>
        </article>
        <div className="om-note"><CircleAlert size={16}/> Les agents métiers sont synchronisés depuis le manifeste serveur. Chaque action commence par l'inspection des schémas, contraintes, index, RLS et files. Les agents restent en lecture seule ; les écritures exigent une PR et une validation OWNER.</div>
      </div>}

      {section === "Tâches" && <div className="om-page">
        {concurrencyCapEnabled && <article className="om-panel om-concurrency-panel">
          <header><div><small>RÉGULATION DE CHARGE IA</small><h3>Plafond simultané de cet OWNER</h3></div><Activity size={18}/></header>
          <p className="om-muted">Définis combien de tâches peuvent être traitées en même temps pour ton compte. Le contrôle est appliqué côté base de données, même si plusieurs workers démarrent simultanément.</p>
          <div className="om-concurrency-summary">
            <div><small>TÂCHES ACTIVES</small><b>{activeTaskCount}</b></div>
            <div><small>PLAFOND ENREGISTRÉ</small><b>{savedConcurrencyCap}</b></div>
            <div><small>PLACES DISPONIBLES</small><b>{Math.max(0, savedConcurrencyCap - activeTaskCount)}</b></div>
          </div>
          <label className="om-concurrency-control">Maximum de tâches simultanées
            <div className="om-concurrency-input">
              <input type="range" min="1" max="10" step="1" value={concurrencyCap} onChange={event => setConcurrencyCap(Number(event.target.value))} disabled={concurrencyLoading || concurrencySaving}/>
              <strong>{concurrencyCap}</strong>
            </div>
            <small>Réglage autorisé : 1 à 10. Valeur initiale conservée pour les comptes existants : 2.</small>
          </label>
          <div className="om-concurrency-actions">
            <button className="om-button" type="button" onClick={saveConcurrencyCap} disabled={concurrencyLoading || concurrencySaving || concurrencyCap === savedConcurrencyCap}>
              {concurrencySaving ? "Enregistrement…" : "Enregistrer le plafond"}
            </button>
            <button className="om-button secondary" type="button" onClick={() => setConcurrencyCap(savedConcurrencyCap)} disabled={concurrencySaving || concurrencyCap === savedConcurrencyCap}>Annuler</button>
            <button className="om-button secondary" type="button" onClick={loadConcurrencySettings} disabled={concurrencyLoading || concurrencySaving}><RefreshCw size={14}/> Actualiser</button>
          </div>
          <small className="om-form-help">Une baisse du plafond ne stoppe pas les tâches déjà en cours : les nouvelles réservations attendent que la charge redescende sous la limite.</small>
        </article>}
        {lastInspection && <div className="om-inspection-status">Dernière inspection : {new Date(lastInspection.at).toLocaleString("fr-FR")} · {lastInspection.specialists} métiers actifs · empreinte {lastInspection.fingerprint?.slice(0,12)}</div>}
          <div className="om-section-intro"><div><span className="om-eyebrow">TASK CONTROL</span><h2>File de tâches OWNER</h2><p>Crée des missions traçables, consulte leurs états et lance le traitement consultatif par les équipes IA.</p></div><div className="om-task-toolbar"><button className="om-button secondary" onClick={loadTasks}><RefreshCw size={15}/> Actualiser</button><button className="om-button secondary" onClick={() => runArchitectureInspection("manual")} disabled={inspectionBusy}>{inspectionBusy?"Inspection…":"Inspecter toute la base"}</button><button className="om-button" onClick={processNextTask} disabled={workerBusy || (counts.requested===0 && counts.processing===0)}>{workerBusy?"Traitement…":"Traiter la prochaine tâche"} <ArrowRight size={15}/></button></div></div>
        <div className="om-task-layout">
          <form className="om-panel om-task-form" onSubmit={createTask}>
            <header><div><small>NOUVELLE MISSION</small><h3>Donner une tâche au contremaître</h3></div><Plus size={18}/></header>
            <label>Titre<input value={taskTitle} onChange={event=>setTaskTitle(event.target.value)} maxLength={120} placeholder="Ex. Stabiliser les intégrations" required/></label>
            <label>Catégorie<select value={taskCategory} onChange={event=>setTaskCategory(event.target.value)}>{CATEGORIES.map(category=><option key={category} value={category}>{category}</option>)}</select></label>
            <label>Consigne détaillée<textarea value={taskPrompt} onChange={event=>setTaskPrompt(event.target.value)} maxLength={5000} rows={5} placeholder="Décris le résultat attendu, les limites et les critères de réussite…" required/></label>
            <button className="om-button" type="submit" disabled={creatingTask}>{creatingTask?"Enregistrement…": "Ajouter à la file"} <ArrowRight size={15}/></button>
            <small className="om-form-help">La tâche est enregistrée avec le statut EN ATTENTE. Elle ne sera pas exécutée tant qu’un worker serveur n’est pas activé.</small>
          </form>
          <section className="om-panel om-queue"><header><div><small>TRAVAIL ENREGISTRÉ</small><h3>Historique des tâches</h3></div><span>{counts.total} total</span></header>
            <div className="om-filter">{[["ALL","Toutes"],["REQUESTED","En attente"],["PROCESSING","En cours"],["COMPLETED","Terminées"],["FAILED","Échecs"],["CANCELLED","Annulées"]].map(([value,label])=><button key={value} className={filter===value?"selected":""} onClick={()=>setFilter(value)}>{label}</button>)}</div>
            {tasksLoading&&<p className="om-muted">Chargement de la file…</p>}
            {taskError&&<p className="om-error" role="alert">{taskError}</p>}
            {!tasksLoading&&visibleTasks.map(task=><article className="om-task" key={task.id}>
              <div className="om-task-head"><b>{task.title}</b><Status value={task.status}/></div>
              <p>{task.prompt}</p>
              <small>{task.category} · créée le {formatDate(task.created_at)}</small>
              {task.result&&<details><summary>Voir le résultat</summary><p>{task.result}</p></details>}
              <div className="om-task-actions">
                {task.status==="REQUESTED"&&<button onClick={()=>updateTask(task,"CANCELLED")} disabled={taskAction===task.id}>Annuler</button>}
                {task.status==="FAILED"&&<button onClick={()=>updateTask(task,"REQUESTED")} disabled={taskAction===task.id}>Remettre en attente</button>}
              </div>
            </article>)}
            {!tasksLoading&&visibleTasks.length===0&&<p className="om-muted">Aucune tâche dans cette catégorie.</p>}
          </section>
        </div>
      </div>}

      {section === "Services" && <div className="om-page">
        <div className="om-section-intro"><div><span className="om-eyebrow">CONNECTED SERVICES</span><h2>Services & environnements</h2><p>Accès aux consoles réelles. Les statuts ne sont pas inventés : ouvre le service pour vérifier son état actuel.</p></div></div>
        <div className="om-service-grid">
          {[[ "GitHub", "Code, branches, PR et CI", REPO, Code2, "Dépôt connecté" ],[ "Supabase", "Authentification, PostgreSQL, RLS et fonctions", SUPABASE_DASHBOARD, Database, "Projet actif" ],[ "Cloudflare", "Worker CASH ZONE et déploiements", "https://dash.cloudflare.com/", Cloud, "Console disponible" ],[ "Vercel", "Projet de prévisualisation / hébergement secondaire", VERCEL_PROJECT, GitPullRequest, "Projet non-live" ],[ "Google Cloud", "IAM, WIF et monitoring", GCP_PROJECT, Terminal, "Accès utilisateur requis" ]].map(([name,description,url,Icon,status])=><a className="om-service" key={name} href={url} target="_blank" rel="noreferrer"><Icon size={22}/><span><b>{name}</b><small>{description}</small><em>{status}</em></span><ArrowRight size={16}/></a>)}
        </div>
      </div>}

      {section === "Sécurité" && <div className="om-page">
        <div className="om-section-intro"><div><span className="om-eyebrow">SECURITY & GOVERNANCE</span><h2>Contrôles de sécurité</h2><p>Constats vérifiés lors de l'audit en lecture seule du 2 décembre 2026.</p></div></div>
        <div className="om-security-grid">
          <article><span className="om-alert-icon"><CircleAlert/></span><b>27 RPC SECURITY DEFINER</b><strong>À examiner</strong><small>Exécutables par authenticated ; vérification individuelle requise, aucune révocation globale.</small></article>
          <article><span className="om-alert-icon"><CircleAlert/></span><b>6 tables RLS sans politique</b><strong>À confirmer</strong><small>Accès probablement réservé au serveur ; confirmer les usages avant d'ajouter des politiques.</small></article>
          <article><span className="om-alert-icon"><CircleAlert/></span><b>Protection mots de passe compromis</b><strong>Désactivée</strong><small>À activer dans Supabase Auth après recette des parcours de connexion.</small></article>
          <article><span className="om-alert-icon"><Activity/></span><b>24 index FK manquants</b><strong>À optimiser</strong><small>Proposition SQL séparée ; aucune migration appliquée.</small></article>
        </div>
        <div className="om-note"><LockKeyhole size={16}/> Les secrets ne sont jamais affichés. Les opérations IAM, migrations, rôles, paiements et déploiements exigent un diff précis et une approbation OWNER explicite.</div>
      </div>}

      {section === "Assistant OWNER" && <div className="om-page">
        <div className="om-section-intro"><div><span className="om-eyebrow">AI COMMAND DESK</span><h2>Parler au contremaître</h2><p>Une demande est distribuée aux cinq responsables et aux dix sous-agents, puis consolidée par le contremaître si la fonction serveur est activée.</p></div></div>
        <section className="om-panel om-chat">
          <div className="om-chat-head"><span><Bot size={20}/></span><div><b>Contremaître OWNER</b><small>5 équipes · 10 sous-agents · consultation parallèle</small></div><span className="om-pill pending">Lecture seule</span></div>
          <div className="om-chat-body">{chat.length===0&&<div className="om-chat-empty"><Sparkles size={25}/><b>Quelle mission doit-on organiser ?</b><p>Demande un audit, une correction proposée, un plan de test ou une revue d'architecture.</p></div>}
            {chat.map((item,index)=><article className={item.role} key={index}><small>{item.role==="user"?"OWNER":"CONTREMAÎTRE"}</small><p>{item.text}</p>{item.hierarchy&&<small>{item.hierarchy.completedSubagents}/{item.hierarchy.totalSubagents} sous-agents ont répondu</small>}</article>)}
            {chatBusy&&<p className="om-muted">Les équipes analysent en parallèle et consolident leurs rapports…</p>}
          </div>
          {chatError&&<p className="om-error" role="alert">{chatError}</p>}
          <form className="om-chat-form" onSubmit={sendToAgent}><textarea value={chatPrompt} onChange={event=>setChatPrompt(event.target.value)} maxLength={5000} rows={3} placeholder="Décris le travail à répartir…" disabled={chatBusy}/><button type="submit" disabled={chatBusy||!chatPrompt.trim()}><Send size={17}/></button></form>
          <small className="om-form-help">Aucun agent ne peut modifier la production, les secrets ou les soldes. Les résultats restent consultatifs.</small>
        </section>
      </div>}

      {taskError && section !== "Tâches" && <p className="om-error">{taskError}</p>}
      <footer className="om-footer"><span>CASH ZONE OWNER MANAGER</span><span>Session et rôle vérifiés par Supabase</span></footer>
    </section>
  </main>;
}
