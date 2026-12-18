import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import {
  Activity, Bot, BrainCircuit, Cable, Check, ChevronRight, CirclePause,
  Cloud, Copy, Cpu, Database, Download, FileClock, Gauge, GitBranch,
  LockKeyhole, MessageSquare, Network, Plus, Radio, RefreshCw, Save,
  Settings2, ShieldCheck, SlidersHorizontal, Sparkles, Terminal, Trash2,
  Workflow, Zap
} from "lucide-react";
import "./ai-command-center.css";
import agentManifest from "../supabase/functions/_shared/owner-agent-domains.json";
import AIArchitecture from "./AIArchitecture.jsx";
import AIMemory from "./AIMemory.jsx";
import AIOperations from "./AIOperations.jsx";
import OwnerGovernorDashboard from "./OwnerGovernorDashboard.jsx";

const ownerGovernorEnabled = import.meta.env.VITE_OWNER_GOVERNOR_ENABLED === "true";
const MemoryCloud = lazy(() => import("./MemoryCloud"));
const memoryCloudEnabled = import.meta.env.VITE_MEMORY_CLOUD_ENABLED === "true";

const DEFAULT_BOTS = [
  { id: "system-cartographer", name: "Cartographe du système CASH ZONE", role: "Inventaire transversal du serveur, dépôt main, agents, dépendances, services, PR, CI, intégrations et prestataires · lecture seule", model: "IA raisonnement", status: "paused", memory: "private", autonomy: "supervised", priority: "high", approvalRequired: true, tools: ["Inventaire GitHub", "Cartographie serveur", "Dépendances", "Rapports de dérive"] },
  { id: "owner-control-agent", name: "Contremaître CASH ZONE", role: "Directeur général IA · priorisation, coordination et synthèse des spécialistes · runtime configuré", model: "IA raisonnement", status: "paused", memory: "private", autonomy: "supervised", priority: "critical", approvalRequired: true, tools: ["Coordination", "Analyse", "Rapports"] },
  { id: "automation", name: "Chef d’orchestre des tâches", role: "Orchestration déterministe de la file · runtime planifié, pas encore déployé", model: "Automatisation classique", status: "paused", memory: "private", autonomy: "supervised", priority: "high", approvalRequired: true, tools: ["File de tâches", "Leases", "Retries"] },
  { id: "pr-reviewer", name: "Contrôleur de Pull Requests", role: "Revue déterministe des diffs, sécurité et qualité · sans merge automatique", model: "Règles déterministes", status: "active", memory: "private", autonomy: "assisted", priority: "high", approvalRequired: true, tools: ["GitHub", "Revue", "Commentaires"] },
  { id: "ci-runner", name: "Technicien CI et tests", role: "Builds, tests, smoke checks et preuves de validation", model: "Règles déterministes", status: "active", memory: "private", autonomy: "assisted", priority: "high", approvalRequired: true, tools: ["CI", "Build", "Tests"] },
  { id: "migration-auditor", name: "Vérificateur de migrations", role: "Comparaison schéma/code et historique SQL · lecture seule", model: "Règles déterministes", status: "paused", memory: "private", autonomy: "assisted", priority: "critical", approvalRequired: true, tools: ["SQL", "Historique", "Diff"] },
  { id: "release-validator", name: "Contrôleur de publication", role: "Vérification builds, artefacts, déploiements et rollback · sans déploiement production", model: "Règles déterministes", status: "active", memory: "private", autonomy: "assisted", priority: "high", approvalRequired: true, tools: ["GitHub Pages", "Smoke tests", "Rollback"] },
  { id: "webhook-guardian", name: "Gardien des webhooks partenaires", role: "Validation signatures, anti-rejeu et idempotence · runtime planifié", model: "Règles déterministes", status: "paused", memory: "private", autonomy: "supervised", priority: "high", approvalRequired: true, tools: ["Webhooks", "Signatures", "Audit"] },
  { id: "security-sentinel", name: "Sentinelle de sécurité", role: "Audit dépendances, secrets et politiques · sans lecture de secrets ni modification des droits", model: "Règles déterministes", status: "active", memory: "private", autonomy: "assisted", priority: "critical", approvalRequired: true, tools: ["Audit", "Dépendances", "Alertes"] }
];

function buildAgentSyncPayload() {
  const sourceAgents = [agentManifest.lead_agent, ...agentManifest.specialists, ...agentManifest.normal_agents];
  const agents = sourceAgents.map(agent => ({
    agent_key: agent.slug,
    display_name: agent.name,
    role_description: [agent.job_title || agent.name, agent.specialty].filter(Boolean).join(" · ").slice(0, 500),
    agent_type: agent.agent_type,
    job_title: String(agent.job_title || agent.name).slice(0, 120),
    specialty: String(agent.specialty || "general").slice(0, 80),
    skills: Array.isArray(agent.skills) ? agent.skills.slice(0, 20) : [],
    execution_mode: agent.execution_mode,
    supervisor_key: agent.supervisor_key || null,
    assistant_of: agent.assistant_of || null,
    permission_profile: agent.permission_profile || "ai_specialist_readonly",
    runtime_status: agent.runtime_status || "CONFIGURED"
  }));
  const grants = [...new Map(sourceAgents.flatMap(agent =>
    (agent.permissions || []).map(permission_code => [agent.slug + ":" + permission_code, {
      agent_key: agent.slug, permission_code
    }])
  )).values()];
  return { agents, grants };
}
const NAV = [
  ["overview", "Vue générale", Activity], ["operations", "Diagnostic live", Gauge], ["bots", "Agents & métiers", Bot],
  ["studio", "Laboratoire IA", BrainCircuit], ["workflows", "Automatisations", Workflow],
  ["architecture", "Architecture IA", Network], ["ai-memory", "Mémoire IA", BrainCircuit],
  ["memory", "Mémoire Cloud", Cloud], ["integrations", "Connexions", Cable],
  ["security", "Sécurité OWNER", ShieldCheck], ["settings", "Réglages", Settings2],
  ["logs", "Journaux système", Terminal]
];
const CONFIG_STORAGE_KEY = "cash-zone-ai-console";
const readConfig = () => {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return JSON.parse(window.localStorage.getItem(CONFIG_STORAGE_KEY) || "null");
  } catch {
    return null;
  }
};
const writeConfig = value => {
  try {
    if (typeof window === "undefined" || !window.localStorage) return false;
    window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};
const clearConfig = () => {
  try {
    if (typeof window !== "undefined" && window.localStorage) window.localStorage.removeItem(CONFIG_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
};

export default function AICommandCenter({ onNotice, supabase, session, initialTab = "overview" }) {
  const [tab, setTab] = useState(() => NAV.some(([id]) => id === initialTab) ? initialTab : "overview");
  const [bots, setBots] = useState(() => readConfig()?.bots || DEFAULT_BOTS);
  const [settings, setSettings] = useState(() => readConfig()?.settings || {
    model: "IA principale", creativity: 65, responseSpeed: 60, memoryMode: "Étendue",
    approval: true, multiAgent: true, autoBackup: true, encryption: true,
    theme: "Sombre", maxParallel: 2, dailyBudget: 10
  });
  const [workflows, setWorkflows] = useState(() => readConfig()?.workflows || [
    { id: "backup", name: "Sauvegarde des mémoires", trigger: "Chaque nuit", enabled: true, approval: false },
    { id: "review", name: "Validation des actions sensibles", trigger: "Avant exécution", enabled: true, approval: true },
    { id: "monitor", name: "Surveillance des erreurs", trigger: "En continu", enabled: true, approval: false },
    { id: "digest", name: "Rapport quotidien des agents", trigger: "Chaque jour", enabled: false, approval: false }
  ]);
  const [selectedBot, setSelectedBot] = useState("owner-control-agent");
  const [newBotName, setNewBotName] = useState("");
  const [filter, setFilter] = useState("");
  const [notice, setNotice] = useState("");
  const [logs, setLogs] = useState(() => readConfig()?.logs || ["Console OWNER ouverte", "Mémoire projet : docs/knowledge GitHub (contenu public non sensible)", "Aucune clé secrète exposée au navigateur"]);
  const [savedAt, setSavedAt] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [serverLimit, setServerLimit] = useState(null);
  const [serverLimitBusy, setServerLimitBusy] = useState(false);
  const [serverLimitMessage, setServerLimitMessage] = useState("");
  const [serverAgents, setServerAgents] = useState(null);
  const [serverRegistryBusy, setServerRegistryBusy] = useState(false);
  const [serverRegistryMessage, setServerRegistryMessage] = useState("Lecture du registre serveur…");
  const [serverRegistryRefresh, setServerRegistryRefresh] = useState(0);
  const [serverSyncBusy, setServerSyncBusy] = useState(false);
  const [serverSyncMessage, setServerSyncMessage] = useState("");
  const [cartographerBusy, setCartographerBusy] = useState(false);
  const [cartographerReport, setCartographerReport] = useState(null);
  const [cartographerError, setCartographerError] = useState("");
  const [mfaFactors, setMfaFactors] = useState([]);
  const [mfaCurrentLevel, setMfaCurrentLevel] = useState("aal1");
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaQrCode, setMfaQrCode] = useState("");
  const [mfaSecret, setMfaSecret] = useState("");
  const [mfaFactorId, setMfaFactorId] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaMessage, setMfaMessage] = useState("");

  useEffect(() => {
    setTab(NAV.some(([id]) => id === initialTab) ? initialTab : "overview");
  }, [initialTab]);

  useEffect(() => {
    if (!supabase || !session?.user?.id) return undefined;
    let cancelled = false;
    supabase.from("owner_agent_runtime_settings")
      .select("max_model_concurrency")
      .eq("owner_id", session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setServerLimit(null);
          setServerLimitMessage("Réglage serveur indisponible : applique la migration et vérifie les droits OWNER.");
          return;
        }
        setServerLimit(Number(data?.max_model_concurrency ?? 2));
        setServerLimitMessage("Plafond lu depuis Supabase. Il est appliqué aux appels de modèle côté serveur.");
      });
    return () => { cancelled = true; };
  }, [supabase, session?.user?.id]);

  useEffect(() => {
    if (!supabase || !session?.access_token) {
      setServerAgents(null);
      setServerRegistryMessage("Connexion OWNER requise pour lire le registre serveur.");
      return undefined;
    }
    let cancelled = false;
    setServerRegistryBusy(true);
    supabase.functions.invoke("ai-permission-control", { body: { action: "list" } })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) throw error;
        if (!Array.isArray(data?.agents)) throw new Error(data?.error || "Réponse du registre invalide.");
        setServerAgents(data.agents);
        setServerRegistryMessage("Registre serveur lu. Ces états proviennent de Supabase, pas du stockage local.");
      })
      .catch(error => {
        if (cancelled) return;
        setServerAgents(null);
        setServerRegistryMessage(error?.message || "Registre serveur indisponible.");
      })
      .finally(() => { if (!cancelled) setServerRegistryBusy(false); });
    return () => { cancelled = true; };
  }, [supabase, session?.access_token, serverRegistryRefresh]);

  useEffect(() => {
    if (tab !== "security" || !supabase || !session?.access_token) return undefined;
    let cancelled = false;
    setMfaBusy(true);
    Promise.all([supabase.auth.mfa.listFactors(), supabase.auth.mfa.getAuthenticatorAssuranceLevel()])
      .then(([factorResult, levelResult]) => {
        if (cancelled) return;
        if (factorResult.error) throw factorResult.error;
        if (levelResult.error) throw levelResult.error;
        const verified = (factorResult.data?.totp || []).filter(factor => factor.status === "verified");
        setMfaFactors(verified);
        setMfaCurrentLevel(levelResult.data?.currentLevel || "aal1");
        setMfaMessage(verified.length
          ? "Facteur TOTP vérifié. La synchronisation du registre exige une session AAL2 récente."
          : "Aucun facteur TOTP vérifié pour le compte OWNER.");
      })
      .catch(error => {
        if (!cancelled) setMfaMessage(error?.message || "Lecture de l'état MFA impossible.");
      })
      .finally(() => { if (!cancelled) setMfaBusy(false); });
    return () => { cancelled = true; };
  }, [tab, supabase, session?.access_token]);

  const saveServerLimit = async () => {
    if (!supabase || !session?.user?.id) return;
    setServerLimitBusy(true);
    setServerLimitMessage("");
    try {
      const requested = Math.min(2, Math.max(1, Number(settings.maxParallel) || 2));
      const { data, error } = await supabase.from("owner_agent_runtime_settings")
        .upsert({ owner_id: session.user.id, max_model_concurrency: requested })
        .select("max_model_concurrency")
        .single();
      if (error) throw error;
      const applied = Number(data.max_model_concurrency);
      setServerLimit(applied);
      setSettings(current => ({ ...current, maxParallel: applied }));
      setServerLimitMessage("Plafond serveur enregistré et appliqué aux prochaines coordinations.");
      record("Plafond de concurrence serveur réglé à " + applied + " appels maximum par demande.");
    } catch (error) {
      setServerLimitMessage(error?.message || "Impossible d'enregistrer le plafond serveur.");
    } finally {
      setServerLimitBusy(false);
    }
  };

  const activeCount = bots.filter(bot => bot.status === "active").length;
  const selected = bots.find(bot => bot.id === selectedBot) || bots[0];
  const filteredBots = useMemo(() => bots.filter(bot => (bot.name + " " + bot.role).toLowerCase().includes(filter.toLowerCase())), [bots, filter]);

  useEffect(() => {
    writeConfig({ bots, settings, workflows, logs: logs.slice(0, 40) });
  }, [bots, settings, workflows, logs]);

  const record = message => {
    setLogs(current => [new Date().toLocaleString("fr-FR") + " · " + message, ...current].slice(0, 40));
    setNotice(message);
    onNotice?.(message);
  };
  const startMfaEnrollment = async () => {
    if (!supabase || !session?.access_token) return;
    setMfaBusy(true);
    setMfaMessage("Préparation de l'authentification TOTP…");
    try {
      // Re-read server state before enrolling: the button state can be stale
      // after a refresh or a second owner page has already enrolled TOTP.
      const { data: factorData, error: factorListError } = await supabase.auth.mfa.listFactors();
      if (factorListError) throw factorListError;
      const verifiedTotp = (factorData?.totp || []).find(factor => factor.status === "verified");
      if (verifiedTotp) {
        setMfaFactors([verifiedTotp]);
        setMfaFactorId("");
        setMfaQrCode("");
        setMfaSecret("");
        const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (assuranceError) throw assuranceError;
        setMfaCurrentLevel(assurance?.currentLevel || "aal1");
        setMfaMessage("Un facteur TOTP est déjà configuré. Aucun nouvel enrôlement n'est nécessaire.");
        return;
      }
      const pendingTotp = (factorData?.totp || []).filter(factor => factor.status === "unverified");
      if (pendingTotp.length) {
        setMfaFactors([]);
        setMfaMessage("Une inscription TOTP incomplète existe déjà. Termine-la ou supprime-la depuis le panneau MFA du profil avant d'en créer une autre.");
        return;
      }
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "CASH ZONE OWNER"
      });
      if (error) throw error;
      setMfaFactorId(data.id);
      setMfaQrCode(data.totp?.qr_code || "");
      setMfaSecret(data.totp?.secret || "");
      setMfaMessage("Ajoute ce facteur dans ton application d'authentification, puis saisis le code à 6 chiffres.");
    } catch (error) {
      setMfaMessage("Enrôlement TOTP impossible. Vérifie que TOTP est activé dans Supabase Auth > Multi-factor Authentication. " + (error?.message || ""));
    } finally {
      setMfaBusy(false);
    }
  };

  const verifyMfaEnrollment = async () => {
    if (!supabase || !mfaFactorId || !/^\d{6}$/.test(mfaCode.trim())) {
      setMfaMessage("Saisis le code à 6 chiffres de ton application d'authentification.");
      return;
    }
    setMfaBusy(true);
    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
      if (challengeError) throw challengeError;
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: challenge.id,
        code: mfaCode.trim()
      });
      if (verifyError) throw verifyError;
      await supabase.auth.refreshSession();
      const { data: levelData, error: levelError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (levelError) throw levelError;
      setMfaCurrentLevel(levelData?.currentLevel || "aal2");
      setMfaFactors(current => [...current, { id: mfaFactorId, status: "verified", factor_type: "totp" }]);
      setMfaQrCode("");
      setMfaSecret("");
      setMfaFactorId("");
      setMfaCode("");
      setMfaMessage("Facteur TOTP vérifié. Reconnecte-toi avec le second facteur si la session actuelle n'est pas encore AAL2.");
      setServerRegistryRefresh(value => value + 1);
      record("Authentification TOTP OWNER vérifiée. Les opérations sensibles restent soumises à une session AAL2 récente.");
    } catch (error) {
      setMfaMessage(error?.message || "Vérification TOTP refusée. Vérifie le code et réessaie.");
    } finally {
      setMfaBusy(false);
    }
  };

  const syncAgentRegistry = async () => {
    if (!supabase || !session?.access_token) {
      setServerSyncMessage("Connecte-toi avec le compte OWNER et active une session MFA AAL2 récente.");
      return;
    }
    setServerSyncBusy(true);
    setServerSyncMessage("Synchronisation sécurisée du registre en cours…");
    try {
      const payload = buildAgentSyncPayload();
      const { data, error } = await supabase.functions.invoke("ai-permission-control", {
        body: { action: "sync", ...payload }
      });
      if (error) throw error;
      if (data?.saved !== true) throw new Error(data?.error || "La synchronisation serveur n'a pas été confirmée.");
      setServerSyncMessage(String(data.agents) + " profils et " + String(data.grants) + " permissions synchronisés dans Supabase. Les spécialistes restent consultatifs.");
      setServerRegistryMessage("Synchronisation terminée. Actualisation du registre serveur…");
      setServerRegistryRefresh(value => value + 1);
      record("Registre IA synchronisé côté serveur · " + data.agents + " profils · " + data.grants + " permissions.");
    } catch (error) {
      const message = error?.message || "Synchronisation refusée.";
      setServerSyncMessage(message.includes("OWNER_FRESH_MFA_REQUIRED") || message.includes("403")
        ? "AAL2 récent requis : reconnecte-toi avec la double authentification puis relance la synchronisation."
        : message);
      record("Synchronisation du registre refusée : contrôle OWNER/AAL2 ou configuration serveur à vérifier.");
    } finally {
      setServerSyncBusy(false);
    }
  };

  const runCartographerInspection = async () => {
    if (!supabase || !session?.access_token) {
      setCartographerError("Connecte-toi avec le compte OWNER. Une session AAL2 est requise.");
      return;
    }
    setCartographerBusy(true);
    setCartographerError("");
    setCartographerReport(null);
    try {
      const { data, error } = await supabase.functions.invoke("owner-architecture-inspector", {
        body: { trigger_source: "owner_action" }
      });
      if (error) throw error;
      if (!data?.ok) throw new Error(data?.error || "L'inspection n'a pas abouti.");
      setCartographerReport(data);
      record("Inspection Cartographe terminée · instantané " + data.snapshot_id);
    } catch (error) {
      setCartographerError(error?.message || "Inspection serveur indisponible.");
      record("Inspection Cartographe non exécutée : authentification, configuration ou migration à vérifier.");
    } finally {
      setCartographerBusy(false);
    }
  };
  const save = () => {
    const saved = writeConfig({ bots, settings, workflows, logs });
    setSavedAt(saved ? new Date().toLocaleTimeString("fr-FR") : "");
    record(saved
      ? "Configuration locale enregistrée sur cet appareil."
      : "Stockage local indisponible dans ce navigateur : la configuration n'a pas été sauvegardée.");
  };
  const updateSetting = (key, value) => setSettings(current => ({ ...current, [key]: value }));
  const toggleBot = id => setBots(current => current.map(bot => bot.id === id ? { ...bot, status: bot.status === "active" ? "paused" : "active" } : bot));
  const addBot = () => {
    const name = newBotName.trim();
    if (!name) return;
    const id = "bot-" + Date.now();
    setBots(current => [...current, { id, name, role: "Nouvel agent à configurer", model: settings.model, status: "paused", memory: "shared", autonomy: "supervised", priority: "normal", approvalRequired: true, tools: [] }]);
    setSelectedBot(id);
    setNewBotName("");
    setShowCreate(false);
    record("Nouvel agent créé dans la configuration locale : " + name);
    setTab("bots");
  };
  const updateSelected = patch => setBots(current => current.map(bot => bot.id === selectedBot ? { ...bot, ...patch } : bot));
  const copyConfig = async () => {
    const data = JSON.stringify({ bots, settings, workflows }, null, 2);
    try {
      await navigator.clipboard.writeText(data);
      record("Configuration JSON copiée dans le presse-papiers.");
    } catch {
      record("Copie automatique indisponible : utilise Exporter JSON pour récupérer la configuration.");
    }
  };
  const exportConfig = () => {
    const data = JSON.stringify({ bots, settings, workflows }, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "cash-zone-ai-config.json"; link.click();
    URL.revokeObjectURL(url);
    record("Export JSON de la configuration préparé.");
  };

  return (
    <main className="ai-console">
      <header className="ai-console-header">
        <div><div className="ai-kicker"><span className="ai-live-dot" /> OWNER CONTROL · PRIVATE AI ENVIRONMENT</div>
          <h1>AI Command Center</h1><p>Console OWNER connectée au contrôle de capacité serveur. Les profils affichés localement ne sont pas des processus permanents ; seules les tâches confirmées par le backend sont exécutées.</p></div>
        <div className="ai-header-actions"><span className="ai-owner-chip"><LockKeyhole size={13}/> OWNER</span><button className="ai-icon-button" onClick={exportConfig} title="Exporter la configuration"><Download size={18}/></button><button className="ai-save-button" onClick={save}><Save size={16}/> Enregistrer</button></div>
      </header>

      <section className="ai-metrics">
        <article><span>Profils locaux</span><strong>{bots.length.toString().padStart(2,"0")}</strong><small><Bot size={13}/> Configurations de cet appareil</small></article>
        <article><span>Workflows</span><strong>{workflows.length.toString().padStart(2,"0")}</strong><small><Workflow size={13}/> {workflows.filter(item=>item.enabled).length} activés</small></article>
        <article><span>Orchestration</span><strong>{settings.multiAgent ? "ON" : "OFF"}</strong><small><Network size={13}/> Multi-agents</small></article>
        <article><span>Mémoire</span><strong>Blomp</strong><small><Database size={13}/> Stockage cible des fichiers mémoire · configuration à vérifier</small></article>
      </section>

      <div className="ai-console-layout">
        <nav className="ai-console-nav" aria-label="Navigation du centre IA">
          {NAV.map(([id, label, Icon]) => <button type="button" key={id} className={tab===id?"active":""} aria-current={tab===id?"page":undefined} onClick={()=>setTab(id)}><Icon size={17}/><span>{label}</span><ChevronRight size={14}/></button>)}
          <div className="ai-nav-foot"><ShieldCheck size={16}/> Espace privé OWNER</div>
        </nav>
        <label className="ai-mobile-nav">
          <span>Rubrique du centre OWNER</span>
          <select value={tab} onChange={event=>setTab(event.target.value)}>
            {NAV.map(([id,label])=><option key={id} value={id}>{label}</option>)}
          </select>
        </label>

        <section className="ai-console-content">
          {tab === "operations" && <><div className="ai-section-heading"><div><span className="ai-eyebrow">SERVICE HEALTH</span><h2>Diagnostic live</h2><p>État vérifié depuis cette session, sans action destructive.</p></div><Gauge/></div><AIOperations/></>}

          {tab === "overview" && <>
            <div className="ai-section-heading"><div><span className="ai-eyebrow">MON ÉCOSYSTÈME</span><h2>Vue générale</h2><p>État des configurations locales et des capacités serveur confirmées.</p></div><span className="ai-status-pill"><i/> Console prête</span></div>
            {ownerGovernorEnabled && <OwnerGovernorDashboard supabase={supabase} session={session} serverAgents={serverAgents} onNavigate={setTab} />}
            <div className="ai-overview-grid">
              <article className="ai-feature-card ai-feature-main"><div className="ai-feature-icon"><BrainCircuit size={25}/></div><span className="ai-eyebrow">ORCHESTRATEUR CENTRAL</span><h3>Un cerveau. Tous tes agents.</h3><p>Le coordinateur est configuré pour découper les missions et les distribuer aux agents autorisés. L'exécution réelle dépend des outils et services serveur connectés.</p><button onClick={()=>setTab("bots")}>Gérer les agents <ChevronRight size={15}/></button></article>
              <article className="ai-info-card"><Cpu/><span>Modèle par défaut</span><strong>{settings.model}</strong><small>Modèle logique sélectionné</small></article>
              <article className="ai-info-card"><Database/><span>Stockage mémoire</span><strong>Blomp</strong><small>Stockage Blomp des fichiers mémoire · Supabase conserve comptes et métadonnées</small></article>
              <article className="ai-info-card"><LockKeyhole/><span>Validation OWNER</span><strong>{settings.approval ? "Obligatoire" : "Désactivée"}</strong><small>Pour les actions sensibles</small></article>
            </div>
            <section className="ai-panel ai-hierarchy-panel" aria-labelledby="ai-hierarchy-title">
              <div className="ai-panel-title">
                <div><span className="ai-eyebrow">GOUVERNANCE MULTI-AGENTS</span><h3 id="ai-hierarchy-title">Ta chaîne de commandement IA</h3><p>La structure prévue est visible ici, avec la différence entre profils, services actifs et agents réellement exécutables.</p></div>
                <span className="ai-hierarchy-stamp">ÉTAT DU DERNIER AUDIT</span>
              </div>
              <div className="ai-hierarchy-root"><Crown size={18}/><div><strong>OWNER ROOT · TOI</strong><small>Autorité finale · valide les actions sensibles et les changements de production</small></div><span className="ai-hierarchy-tag">AUTORITÉ</span></div>
              <div className="ai-hierarchy-connector" aria-hidden="true"/>
              <div className="ai-hierarchy-foreman"><BrainCircuit size={20}/><div><strong>CONTREMAÎTRE IA · owner-control-agent</strong><small>Reçoit tes demandes, les découpe, consulte les équipes et rassemble leurs réponses</small></div><span className="ai-hierarchy-tag">DÉPLOYÉ · CONSULTATIF</span></div>
              <div className="ai-hierarchy-teams">
                {[
                  ["GitHub & ingénierie","Code, dépôts, CI et Pull Requests"],
                  ["Supabase & données","Schéma, RLS, SQL et Edge Functions"],
                  ["Cloud & DevOps","Hébergement, infrastructure et déploiement"],
                  ["Sécurité & conformité","Identités, permissions, fraude et conformité"],
                  ["Architecture & QA","Contrats API, tests, performance et régressions"]
                ].map(([name,desc],index)=><div className="ai-hierarchy-team" key={name}><span className="ai-hierarchy-team-index">{String(index+1).padStart(2,"0")}</span><div><strong>{name}</strong><small>{desc}</small></div><span className="ai-hierarchy-tag">ÉQUIPE</span></div>)}
              </div>
              <div className="ai-hierarchy-counts">
                <article><strong>{serverAgents === null ? "—" : serverAgents.filter(agent => agent.agent_type === "AI_SPECIALIST").length}</strong><span>profils IA au registre</span><small>Profils configurés, pas des processus permanents</small></article>
                <article><strong>{serverAgents === null ? "—" : serverAgents.filter(agent => agent.agent_type === "AUTOMATION" && agent.enabled && agent.runtime_status === "ACTIVE").length}</strong><span>automatisations actives</span><small>Statut déclaré par le registre serveur</small></article>
                <article><strong>{serverAgents === null ? "—" : serverAgents.filter(agent => agent.agent_type === "AUTOMATION" && agent.runtime_status === "CONFIGURED").length}</strong><span>automatisations configurées</span><small>À tester avant activation</small></article>
                <article><strong>{serverAgents === null ? "—" : serverAgents.filter(agent => agent.agent_type === "AUTOMATION" && agent.runtime_status === "PLANNED").length}</strong><span>automatisations planifiées</span><small>Non exécutées</small></article>
              </div>
              <div className="ai-panel ai-registry-status" role="status">
                <div className="ai-panel-title"><strong>Registre Supabase</strong><button className="ai-icon-button" onClick={() => { setServerRegistryMessage("Actualisation du registre…"); setServerRegistryRefresh(value => value + 1); }} disabled={serverRegistryBusy}><RefreshCw size={15}/>{serverRegistryBusy ? "Lecture…" : "Actualiser"}</button></div>
                <p>{serverRegistryMessage}</p>
              </div>
              <div className="ai-hierarchy-alert">
                <div><strong><Activity size={15}/> Exécution des spécialistes</strong><p>{cartographerReport?.specialist_count ? cartographerReport.specialist_count + " spécialistes présents dans le roster consultatif serveur." : "L'inspection OWNER doit encore synchroniser le roster consultatif. Aucun agent n'est présenté comme actif avant cette preuve."} Le worker de tâches reste séparé et nécessite son propre déclencheur sécurisé.</p></div>
                <div><strong><LockKeyhole size={15}/> Synchronisation OWNER/AAL2</strong><p>{serverSyncMessage || "La synchronisation des profils et permissions exige une session OWNER avec MFA AAL2 récente."}</p></div>
              </div>
              <div className="ai-hierarchy-actions">
                <button className="ai-save-button" onClick={syncAgentRegistry} disabled={serverSyncBusy || !session?.access_token}><ShieldCheck size={15}/>{serverSyncBusy ? "Synchronisation…" : "Synchroniser " + (agentManifest.specialists.length + agentManifest.normal_agents.length + 1) + " profils (AAL2)"}</button>
                <button className="ai-icon-button" onClick={runCartographerInspection} disabled={cartographerBusy || !session?.access_token}><Network size={15}/>{cartographerBusy ? "Inspection…" : "Inspecter et activer le roster"}</button>
                <button className="ai-icon-button" onClick={()=>setTab("architecture")}><Network size={15}/> Architecture et permissions</button>
                <button className="ai-icon-button" onClick={()=>setTab("bots")}><Bot size={15}/> Gérer les métiers</button>
              </div>
            </section>
            <div className="ai-panel"><div className="ai-panel-title"><div><h3>Agents configurés</h3><p>État de configuration enregistré sur cet appareil (pas encore synchronisé au serveur).</p></div><button className="ai-text-button" onClick={()=>setTab("bots")}>Tous les bots <ChevronRight size={14}/></button></div>
              <div className="ai-agent-list">{bots.slice(0,5).map(bot=>{const serverAgent=serverAgents?.find(agent=>agent.agent_key===bot.id);const serverState=serverAgents===null?"NON VÉRIFIÉ":serverAgent?(serverAgent.enabled?serverAgent.runtime_status:"DISABLED"):"NON SYNCHRONISÉ";return <div className="ai-agent-row" key={bot.id}><div className="ai-agent-avatar"><Bot size={18}/></div><div className="ai-agent-copy"><strong>{bot.name}</strong><small>{bot.role}</small></div><span className={serverState==="ACTIVE"?"ai-state-on":"ai-state-off"}>{serverState}</span><button className="ai-icon-button" onClick={()=>{setSelectedBot(bot.id);setTab("bots")}}><Settings2 size={16}/></button></div>})}</div>
            </div>
            <section className="ai-panel ai-hierarchy-panel" aria-labelledby="ai-golden-rule-title">
              <div className="ai-panel-title">
                <div><span className="ai-eyebrow">RÈGLE D’OR · PRÉDICTIONS & ACTIONS</span><h3 id="ai-golden-rule-title">Chaque réponse doit préparer la suite</h3><p>Les réponses du Contremaître et des canaux de travail distinguent les faits vérifiés des prévisions, puis se terminent par exactement deux propositions cliquables.</p></div>
                <span className="ai-hierarchy-stamp">FORMAT REQUIS</span>
              </div>
              <div className="ai-hierarchy-counts">
                <article><strong>01</strong><span>Prédictions</span><small>Risques, dépendances, blocages et conséquences probables, explicitement non garantis</small></article>
                <article><strong>02</strong><span>Propositions</span><small>Étapes sûres, critères d’acceptation et contrôles à réaliser</small></article>
                <article><strong>02</strong><span>Actions cliquables</span><small>Deux suivis contextuels qui envoient une consigne, sans exécuter directement d’opération</small></article>
              </div>
              <div className="ai-chat-quick-actions">
                <button type="button" onClick={()=>setTab("workflows")}>Examiner les automatisations <ChevronRight size={14}/></button>
                <button type="button" onClick={()=>setTab("architecture")}>Vérifier les dépendances IA <ChevronRight size={14}/></button>
              </div>
            </section>
          </>}

          {tab === "bots" && <>
            <div className="ai-section-heading"><div><span className="ai-eyebrow">AGENTS AUTONOMES</span><h2>Agents & métiers</h2><p>Profils locaux de référence. Les droits réellement actifs proviennent du registre serveur et de ses contrôles.</p></div><button className="ai-save-button" onClick={()=>setShowCreate(v=>!v)}><Plus size={16}/> Nouveau bot</button></div>
            {showCreate && <div className="ai-panel ai-create-row"><input value={newBotName} onChange={e=>setNewBotName(e.target.value)} placeholder="Nom du nouvel agent"/><button className="ai-save-button" onClick={addBot} disabled={!newBotName.trim()}>Créer</button></div>}
            <div className="ai-bot-layout"><div className="ai-panel"><input className="ai-search" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Rechercher un bot…"/>{filteredBots.map(bot=><button key={bot.id} className={"ai-bot-select "+(selectedBot===bot.id?"selected":"")} onClick={()=>setSelectedBot(bot.id)}><Bot size={17}/><span><strong>{bot.name}</strong><small>{bot.role}</small></span><i className={bot.status==="active"?"on":"off"}/></button>)}</div>
              {selected && <div className="ai-panel ai-bot-editor"><div className="ai-panel-title"><div><h3>{selected.name}</h3><p>Paramètres locaux individuels · non synchronisés au runtime serveur</p></div>{selected.id === "system-cartographer" ? <span className="ai-status-pill">Runtime serveur · validation OWNER</span> : <button className="ai-save-button" onClick={()=>toggleBot(selected.id)}>{selected.status==="active"?<><CirclePause size={15}/> Retirer de la sélection locale</>:<><Zap size={15}/> Préparer localement</>}</button>}</div>
                <label>Nom du bot<input value={selected.name} onChange={e=>updateSelected({name:e.target.value})}/></label>
                <label>Mission et rôle<textarea value={selected.role} onChange={e=>updateSelected({role:e.target.value})}/></label>
                <label>Modèle<select value={selected.model} onChange={e=>updateSelected({model:e.target.value})}><option>IA principale</option><option>IA rapide</option><option>IA raisonnement</option><option>IA locale (si connectée)</option><option>Multi-modèles</option></select></label>
                <label>Mémoire<select value={selected.memory} onChange={e=>updateSelected({memory:e.target.value})}><option value="private">Privée</option><option value="shared">Partagée</option><option value="cloud" disabled={!memoryCloudEnabled}>Stockage fichier externe {memoryCloudEnabled ? "(activé)" : "(désactivé)"}</option></select></label>
                <div className="ai-agent-controls">
                  <label>Autonomie<select value={selected.autonomy || "supervised"} onChange={e=>updateSelected({autonomy:e.target.value})}><option value="supervised">Supervisée · validation fréquente</option><option value="assisted">Assistée · tâches autorisées</option><option value="autonomous">Autonome · périmètre limité</option></select></label>
                  <label>Priorité<select value={selected.priority || "normal"} onChange={e=>updateSelected({priority:e.target.value})}><option value="low">Basse</option><option value="normal">Normale</option><option value="high">Haute</option><option value="critical">Critique</option></select></label>
                  <label className="ai-agent-approval"><span>Validation OWNER avant action sensible</span><input type="checkbox" checked={selected.approvalRequired !== false} onChange={e=>updateSelected({approvalRequired:e.target.checked})}/></label>
                </div>
                {selected.id === "system-cartographer" && <section className="ai-panel ai-cartographer-panel">
                  <div className="ai-panel-title"><div><h3>Inspection réelle du système</h3><p>Lecture seule · schéma Supabase et preuves GitHub du commit courant · compte OWNER avec MFA AAL2 requis</p></div><button className="ai-save-button" onClick={runCartographerInspection} disabled={cartographerBusy || !supabase}>{cartographerBusy ? "Inspection…" : "Lancer l’inspection OWNER"}</button></div>
                  {!supabase && <p>Connexion Supabase indisponible dans cette session.</p>}
                  {cartographerError && <p role="alert">{cartographerError}</p>}
                  {cartographerReport && <div className="ai-cartographer-result"><p><strong>Inspection confirmée</strong> · ID {cartographerReport.snapshot_id}</p><p>Spécialistes serveur actifs : {cartographerReport.specialist_count} · Preuves GitHub : {cartographerReport.git_evidence_available ? "disponibles" : "indisponibles"}</p><pre>{cartographerReport.report}</pre></div>}
                </section>}
                <div className="ai-field-label">Outils autorisés</div><div className="ai-chip-list">{["Recherche web","Analyse","Fichiers","Mémoire structurée","Workflows","Notifications","API externes","Code"].map(tool=><label className="ai-check-chip" key={tool}><input type="checkbox" checked={selected.tools.includes(tool)} onChange={e=>updateSelected({tools:e.target.checked?[...selected.tools,tool]:selected.tools.filter(t=>t!==tool)})}/>{tool}</label>)}</div>
                <button className="ai-danger-button" onClick={()=>{if(window.confirm("Supprimer cet agent de la configuration locale ?")){setBots(current=>current.filter(bot=>bot.id!==selected.id));setSelectedBot(bots.find(bot=>bot.id!==selected.id)?.id||"");record("Agent supprimé de la configuration locale.")}}}><Trash2 size={15}/> Supprimer cet agent</button>
              </div>}
            </div>
          </>}

          {tab === "studio" && <>
            <div className="ai-section-heading"><div><span className="ai-eyebrow">MODEL STUDIO</span><h2>Laboratoire IA</h2><p>Réglages globaux de génération et d'orchestration.</p></div><SlidersHorizontal/></div>
            <div className="ai-panel ai-settings-grid"><label>Modèle principal<select value={settings.model} onChange={e=>updateSetting("model",e.target.value)}><option>IA principale</option><option>IA rapide</option><option>IA raisonnement</option><option>IA locale</option><option>Multi-modèles</option></select></label>
              <label>Créativité <b>{settings.creativity}%</b><input type="range" min="0" max="100" value={settings.creativity} onChange={e=>updateSetting("creativity",Number(e.target.value))}/></label>
              <label>Vitesse / concision <b>{settings.responseSpeed}%</b><input type="range" min="0" max="100" value={settings.responseSpeed} onChange={e=>updateSetting("responseSpeed",Number(e.target.value))}/></label>
              <label>Profondeur mémoire<select value={settings.memoryMode} onChange={e=>updateSetting("memoryMode",e.target.value)}><option>Courte</option><option>Normale</option><option>Étendue</option><option>Maximale selon ressources</option></select></label>
              <label>Plafond serveur par demande <b>{Math.min(2, Math.max(1, Number(settings.maxParallel) || 2))}</b><input type="range" min="1" max="2" value={Math.min(2, Math.max(1, Number(settings.maxParallel) || 2))} onChange={e=>updateSetting("maxParallel",Number(e.target.value))}/></label>
              <label>Budget indicatif journalier (€) <input type="number" min="0" max="1000" value={settings.dailyBudget} onChange={e=>updateSetting("dailyBudget",Number(e.target.value))}/></label>
            </div>
            <div className="ai-panel">
              <div className="ai-panel-title"><div><h3>Capacité d'exécution serveur</h3><p>Le plafond est contrôlé par Supabase et ne peut pas être augmenté depuis le navigateur sans validation OWNER AAL2.</p></div><span className="ai-status-pill">{serverLimit === null ? "NON VÉRIFIÉ" : serverLimit + " MAX"}</span></div>
              <p>{serverLimitMessage || "Lecture du plafond serveur…"}</p>
              <button className="ai-save-button" onClick={saveServerLimit} disabled={serverLimitBusy || serverLimit === null}>
                <Save size={15}/>{serverLimitBusy ? "Enregistrement…" : "Appliquer le plafond serveur"}
              </button>
            </div>
            <div className="ai-panel"><h3>Fonctions avancées</h3><div className="ai-toggle-list">{[["multiAgent","Orchestration multi-agents"],["approval","Validation OWNER avant actions sensibles"],["autoBackup","Sauvegardes automatiques (à connecter)"],["encryption","Chiffrement applicatif (à connecter)"]].map(([key,label])=><label key={key}><span>{label}</span><input type="checkbox" checked={settings[key]} onChange={e=>updateSetting(key,e.target.checked)}/></label>)}</div></div>
          </>}

          {tab === "workflows" && <>
            <div className="ai-section-heading"><div><span className="ai-eyebrow">AUTOMATION ENGINE</span><h2>Automatisations</h2><p>Scénarios, déclencheurs, validations et tâches récurrentes.</p></div><Workflow/></div>
            <div className="ai-panel ai-workflow-list">{workflows.map(flow=><div className="ai-workflow-row" key={flow.id}><div className="ai-workflow-icon"><GitBranch size={19}/></div><div className="ai-agent-copy"><strong>{flow.name}</strong><small>{flow.trigger} · {flow.approval?"Validation OWNER":"Sans validation configurée"}</small></div><label className="ai-switch"><input type="checkbox" checked={flow.enabled} onChange={e=>setWorkflows(current=>current.map(item=>item.id===flow.id?{...item,enabled:e.target.checked}:item))}/><span/></label></div>)}</div>
            <div className="ai-callout"><Zap size={18}/><p>Ces interrupteurs enregistrent la configuration. Les tâches ne s'exécutent pas tant que les déclencheurs et fonctions serveur correspondants ne sont pas déployés.</p></div>
          </>}

          {tab === "architecture" && <><div className="ai-section-heading"><div><span className="ai-eyebrow">ENVIRONNEMENT GLOBAL</span><h2>Architecture IA</h2><p>Cartographie interactive des agents, mémoires, services, outils et automatisations.</p></div><Network/></div><AIArchitecture bots={bots} onNotice={record}/></>}

          {tab === "ai-memory" && <><div className="ai-section-heading"><div><span className="ai-eyebrow">PERSISTENT AGENT MEMORY</span><h2>Mémoire IA</h2><p>Souvenirs privés et persistants des agents, stockés dans le service de mémoire externe.</p></div><BrainCircuit/></div><AIMemory onNotice={record}/></>}

          {tab === "memory" && <><div className="ai-section-heading"><div><span className="ai-eyebrow">PERSISTENT MEMORY</span><h2>Mémoire Cloud</h2><p>Gestionnaire central des comptes Blomp, des six espaces logiques et des sauvegardes. Les écritures restent verrouillées jusqu’à validation des tests aller-retour.</p></div></div><Suspense fallback={<div className="ai-panel" role="status">Chargement de la mémoire…</div>}><MemoryCloud onNotice={record}/></Suspense></>}
          {tab === "integrations" && <>
            <div className="ai-section-heading"><div><span className="ai-eyebrow">CONNECTIVITY HUB</span><h2>Connexions et services</h2><p>État des briques techniques et des fournisseurs.</p></div><RefreshCw/></div>
            <div className="ai-integration-grid">{[
              ["Supabase","Comptes, authentification, index et métadonnées","Configuré dans le projet",Database],
              ["Mémoire projet GitHub","Documents versionnés non sensibles dans docs/knowledge","Index ajouté · lecture agents à connecter",GitBranch],
              ["GitHub","Code source, CI et déploiement","Dépôt CASH ZONE partagé",GitBranch],
              ["Bolt.new","Outil de développement complémentaire · accès au même dépôt GitHub","À autoriser dans les Connectors Bolt",Zap],
              ["Fournisseurs IA","Modèles externes et clés API","À connecter côté serveur",BrainCircuit],
              ["Telegram","Bot et interface Mini App","Selon configuration existante",MessageSquare],
              ["Outils / plugins","Services externes et capacités additionnelles","À connecter individuellement",Cable]
            ].map(([name,desc,state,Icon])=><article className="ai-integration-card" key={name}><Icon size={21}/><strong>{name}</strong><p>{desc}</p><small>{state}</small></article>)}</div>
            <div className="ai-panel">
              <div className="ai-panel-title"><div><span className="ai-eyebrow">OUTIL DE DÉVELOPPEMENT EXTERNE</span><h3>Connexion Bolt.new</h3><p>Bolt reste l'environnement principal de développement et de publication. ChatGPT et Bolt peuvent travailler sur le même dépôt via leurs connexions GitHub respectives ; leurs conversations et mémoires ne sont pas fusionnées.</p></div><Cable/></div>
              <ol>
                <li>Dans Bolt, ouvre le projet CASH ZONE puis le menu <strong>+</strong> du chat.</li>
                <li>Ouvre <strong>Connectors → Manage connectors</strong>, puis active le connecteur GitHub et authentifie le compte qui possède l'accès à <strong>lekmask/Cash-zone</strong>.</li>
                <li>Autorise uniquement les actions nécessaires au travail sur le dépôt. Garde les suppressions et les opérations sensibles désactivées si elles ne sont pas nécessaires.</li>
                <li>Conserve la synchronisation GitHub du projet Bolt : le connecteur GitHub est un accès complémentaire, pas un remplacement de Bolt ni de sa publication.</li>
              </ol>
              <p><a href="https://bolt.new/blog/introducing-connectors" target="_blank" rel="noreferrer">Présentation officielle des connecteurs Bolt</a> · <a href="https://github.com/lekmask/Cash-zone" target="_blank" rel="noreferrer">Dépôt partagé CASH ZONE</a></p>
              <small>État : configuration dans le compte Bolt à confirmer. Cette carte n'indique pas une connexion active tant que Bolt n'affiche pas « Connected ».</small>
            </div>
            <div className="ai-callout"><LockKeyhole size={18}/><p>Les clés API et identifiants restent exclusivement dans les secrets serveur Supabase. Ne les colle jamais dans le code navigateur ni dans cette console. Une passerelle MCP dédiée n'est pas déployée : l'accès partagé au dépôt GitHub est la voie compatible immédiatement.</p></div>
          </>}

          {tab === "security" && <>
            <div className="ai-section-heading"><div><span className="ai-eyebrow">OWNER SECURITY</span><h2>Sécurité et permissions</h2><p>Définis les limites et les validations de ton environnement.</p></div><ShieldCheck/></div>
            <div className="ai-panel">
              <div className="ai-panel-title"><div><h3>Authentification forte OWNER (AAL2)</h3><p>Un facteur TOTP vérifié est nécessaire pour synchroniser les agents et gérer les permissions.</p></div><span className="ai-status-pill">{mfaCurrentLevel.toUpperCase()}</span></div>
              <p>{mfaMessage || "État MFA en attente de vérification."}</p>
              {mfaFactors.length > 0 && <p><strong>{mfaFactors.length} facteur(s) TOTP vérifié(s).</strong></p>}
              {!mfaFactors.length && !mfaFactorId && <button className="ai-save-button" onClick={startMfaEnrollment} disabled={mfaBusy || !session?.access_token}><ShieldCheck size={15}/>{mfaBusy ? "Préparation…" : "Configurer l'authentification TOTP"}</button>}
              {mfaQrCode && <div className="ai-mfa-enrollment">
                <p>Scanne le QR code avec une application d'authentification. Si tu utilises le même iPhone, tu peux saisir la clé manuelle dans ton application.</p>
                <img src={mfaQrCode} alt="QR code privé pour l'authentification TOTP" />
                <p>Clé manuelle privée : <code>{mfaSecret}</code></p>
                <label>Code de vérification à 6 chiffres<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={mfaCode} onChange={e=>setMfaCode(e.target.value.replace(/\D/g,"").slice(0,6))} /></label>
                <button className="ai-save-button" onClick={verifyMfaEnrollment} disabled={mfaBusy || mfaCode.length!==6}>{mfaBusy ? "Vérification…" : "Vérifier et activer AAL2"}</button>
              </div>}
              {!supabase && <p role="alert">Connexion Supabase indisponible.</p>}
            </div>
            <div className="ai-panel ai-toggle-list">{[["approval","Validation explicite des actions sensibles"],["encryption","Chiffrement applicatif des mémoires"],["autoBackup","Sauvegardes récurrentes"],["multiAgent","Communication entre agents"]].map(([key,label])=><label key={key}><span>{label}</span><input type="checkbox" checked={settings[key]} onChange={e=>updateSetting(key,e.target.checked)}/></label>)}</div>
            <div className="ai-panel"><h3>Règles de sécurité recommandées</h3><ul><li>Chaque bot reçoit uniquement les outils dont il a besoin.</li><li>Les suppressions et opérations financières demandent une validation OWNER.</li><li>Les clés restent côté serveur et ne sont jamais affichées.</li><li>Les actions importantes doivent être inscrites dans un journal d'audit.</li></ul></div>
          </>}

          {tab === "settings" && <>
            <div className="ai-section-heading"><div><span className="ai-eyebrow">PERSONAL CONTROL</span><h2>Réglages avancés</h2><p>Personnalise l'apparence, les limites et l'expérience.</p></div><Settings2/></div>
            <div className="ai-panel ai-settings-grid"><label>Thème<select value={settings.theme} onChange={e=>updateSetting("theme",e.target.value)}><option>Sombre</option><option>Clair</option><option>Automatique</option></select></label><label>Nombre maximum d'agents simultanés<input type="number" min="1" max="2" value={Math.min(2, Math.max(1, Number(settings.maxParallel) || 2))} onChange={e=>updateSetting("maxParallel",Math.min(2, Math.max(1, Number(e.target.value) || 2)))}/></label><label>Budget indicatif par jour (€)<input type="number" min="0" max="1000" value={settings.dailyBudget} onChange={e=>updateSetting("dailyBudget",Number(e.target.value))}/></label></div>
            <div className="ai-panel"><div className="ai-panel-title"><h3>Import / export</h3><div><button className="ai-icon-button" onClick={copyConfig}><Copy size={15}/> Copier JSON</button> <button className="ai-save-button" onClick={exportConfig}><Download size={15}/> Exporter JSON</button></div></div><p>Exporte tes bots, workflows et réglages pour les copier ou les sauvegarder.</p><button className="ai-danger-button" onClick={()=>{if(window.confirm("Réinitialiser les paramètres locaux de la console ?")){clearConfig();setBots(DEFAULT_BOTS);setWorkflows([]);record("Configuration locale réinitialisée.")}}}><RefreshCw size={15}/> Réinitialiser la console</button></div>
          </>}

          {tab === "logs" && <>
            <div className="ai-section-heading"><div><span className="ai-eyebrow">SYSTEM OBSERVABILITY</span><h2>Journaux système</h2><p>Historique local des changements effectués dans la console.</p></div><FileClock/></div>
            <div className="ai-panel ai-log-list">{logs.map((entry,index)=><div key={index}><Radio size={13}/><span>{entry}</span></div>)}{!logs.length&&<p>Aucun événement enregistré.</p>}</div>
          </>}
          {notice && <div className="ai-toast" role="status">{notice}<button onClick={()=>setNotice("")}>Fermer</button></div>}
          {savedAt && <small className="ai-saved-label"><Check size={13}/> Dernière sauvegarde locale : {savedAt}</small>}
        </section>
      </div>
      <footer className="ai-console-footer"><span>CASH ZONE · AI COMMAND CENTER</span><span>Les profils et workflows restent des configurations. Le plafond de concurrence, lui, est lu et appliqué côté serveur.</span></footer>
    </main>
  );
}
