import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowRight, Bot, Cable, CheckCircle2, ChevronRight, CircleAlert, Grid2X2,
  Cloud, Code2, Crown, Database, GitBranch, GitPullRequest, LayoutDashboard,
  LockKeyhole, LogOut, MessageSquare, Plus, RefreshCw, Send, ShieldCheck,
  Search, Sparkles, Terminal, Workflow, X
} from "lucide-react";
import { supabase, supabaseConfigured } from "./supabase";
import extractChatGPTPairs from "./chat-import.js";
import "./owner-studio.css";
import "./cash-zone-experience-refresh.css";

const REPO = "https://github.com/lekmask/Cash-zone";
const SUPABASE_DASHBOARD = "https://supabase.com/dashboard/project/gsybqmxspsuvtypmhtwr";
const VERCEL_PROJECT = "https://vercel.com/krs93bangbang-8237/cash-zone";
const GCP_PROJECT = "https://console.cloud.google.com/home/dashboard?project=scenic-edition-516510-v4";
const APP_HOME = window.location.pathname.replace(/owner-studio\/?$/, "") || "/";
const OWNER_STUDIO_URL = `${APP_HOME.endsWith("/") ? APP_HOME : `${APP_HOME}/`}?owner=1`;

const NAV = [
  ["Vue générale", LayoutDashboard],
  ["Tableaux de bord", Grid2X2],
  ["Équipes IA", Bot],
  ["Contremaître", Crown],
  ["Tâches", Workflow],
  ["Services", Cloud],
  ["Sécurité", ShieldCheck],
  ["Assistant OWNER", MessageSquare]
];

const OWNER_SECTIONS = new Set(["Vue générale", "Tableaux de bord", "Équipes IA", "Contremaître", "Tâches", "Services", "Sécurité", "Assistant OWNER"]);
const OWNER_DASHBOARDS = [
  { id: "business", label: "Console métier", description: "Missions, membres, portefeuilles, retraits et bonus OWNER", page: "Espace OWNER", icon: LayoutDashboard },
  { id: "manager", label: "Manager avancé", description: "Vue générale du poste de pilotage et des équipes", section: "Vue générale", icon: Crown },
  { id: "teams", label: "Équipes IA", description: "Hiérarchie, spécialistes et capacités", section: "Équipes IA", icon: Bot },
  { id: "foreman", label: "Contremaître", description: "Coordination, arbitrage et supervision", section: "Contremaître", icon: Crown },
  { id: "tasks", label: "File de tâches OWNER", description: "Créer, suivre et contrôler les missions", section: "Tâches", icon: Workflow },
  { id: "services", label: "Services & environnements", description: "GitHub, Supabase, Cloudflare et hébergement", section: "Services", icon: Cloud },
  { id: "manager-security", label: "Sécurité du Manager", description: "MFA, accès et garde-fous", section: "Sécurité", icon: ShieldCheck },
  { id: "foreman-chat", label: "Assistant OWNER", description: "Interroger le contremaître", section: "Assistant OWNER", icon: MessageSquare },
  { id: "ai-overview", label: "Vue générale IA", description: "Vue générale de l'écosystème IA", page: "Vue générale IA", tab: "overview", icon: Sparkles },
  { id: "ai-live", label: "Diagnostic live", description: "État vérifié des services et de la mémoire", page: "Diagnostic live", tab: "operations", icon: Activity },
  { id: "ai-agents", label: "Agents & métiers", description: "Registre, profils et outils autorisés", page: "Agents & métiers", tab: "bots", icon: Bot },
  { id: "ai-lab", label: "Laboratoire IA", description: "Paramètres et configuration de l'IA", page: "Laboratoire IA", tab: "studio", icon: Sparkles },
  { id: "ai-workflows", label: "Automatisations", description: "Workflows et règles de validation", page: "Automatisations IA", tab: "workflows", icon: Workflow },
  { id: "ai-architecture", label: "Architecture IA", description: "Cartographie des agents, systèmes et permissions", page: "Architecture IA", tab: "architecture", icon: GitBranch },
  { id: "ai-memory", label: "Mémoire IA", description: "Mémoire des agents et espaces de travail", page: "Mémoire IA", tab: "ai-memory", icon: Database },
  { id: "memory-cloud", label: "Mémoire Cloud", description: "Gestionnaire de stockage et d'archives · état et configuration", page: "Memory Cloud", icon: Cloud },
  { id: "ai-integrations", label: "Connexions IA", description: "Fournisseurs, API et intégrations", page: "Connexions IA", tab: "integrations", icon: Cable },
  { id: "ai-security", label: "Sécurité IA", description: "Permissions et authentification OWNER", page: "Sécurité IA", tab: "security", icon: ShieldCheck },
  { id: "ai-settings", label: "Réglages IA", description: "Paramètres généraux du centre IA", page: "Réglages IA", tab: "settings", icon: LockKeyhole },
  { id: "ai-logs", label: "Journaux système", description: "Événements et traces du centre IA", page: "Journaux système", tab: "logs", icon: Activity },
  { id: "keys", label: "Clés & accès", description: "État des intégrations et opérations protégées", page: "Clés & accès", icon: LockKeyhole },
  { id: "mail", label: "CASH ZONE MAIL", description: "Messagerie et passerelles", page: "Cash Zone Mail", icon: MessageSquare },
  { id: "predictions", label: "Pronostics IA", description: "Analyses sourcées et historique", page: "Pronos", icon: Sparkles }
];

function ownerDashboardHref(item) {
  const url = new URL(APP_HOME || "/", window.location.origin);
  url.searchParams.delete("owner");
  url.searchParams.delete("ownerSection");
  url.searchParams.delete("ownerPage");
  url.searchParams.delete("ownerTab");
  if (item.section) {
    url.searchParams.set("owner", "1");
    url.searchParams.set("ownerSection", item.section);
  } else {
    url.searchParams.set("ownerPage", item.page);
    if (item.tab) url.searchParams.set("ownerTab", item.tab);
  }
  return url.toString();
}

const TEAMS = [
  { id: "github", name: "GitHub & ingénierie", icon: Code2, lead: "Responsable code", agents: ["Audit fichiers et dépendances", "CI, tests et qualité"] },
  { id: "data", name: "Supabase & données", icon: Database, lead: "Responsable données", agents: ["Schéma, index et RLS", "RPC, Edge Functions et migrations"] },
  { id: "cloud", name: "Cloud & DevOps", icon: Cloud, lead: "Responsable infrastructure", agents: ["Cloudflare et hébergement", "Vercel, Google Cloud et IAM"] },
  { id: "security", name: "Sécurité & conformité", icon: ShieldCheck, lead: "Responsable sécurité", agents: ["Identité, sessions et secrets", "Fraude, KYC/AML et conformité"] },
  { id: "qa", name: "Architecture & QA", icon: CheckCircle2, lead: "Responsable qualité", agents: ["Architecture et contrats API", "Tests, performance et régressions"] },
  { id: "research", name: "Veille web & vérification", icon: Search, lead: "Agent éclaireur commercial", agents: ["Recherche web des solutions de rémunération 2026 et vérification des sources"] }
];

const STATUS_LABELS = {
  REQUESTED: "En attente",
  PROCESSING: "En cours",
  COMPLETED: "Terminée",
  CANCELLED: "Annulée",
  FAILED: "Échec"
};

const CATEGORIES = ["GENERAL", "ERREUR", "FONCTIONNALITE", "APPARENCE", "CONTENU"];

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
  const [section, setSection] = useState(() => { const requested = new URLSearchParams(window.location.search).get("ownerSection"); return OWNER_SECTIONS.has(requested) ? requested : "Tableaux de bord"; });
  const [session, setSession] = useState(null);
  const [canonicalOwnerId, setCanonicalOwnerId] = useState("");
  const [profile, setProfile] = useState(null);
  const [authState, setAuthState] = useState("checking");
  const [authError, setAuthError] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);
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
  const [chatConversationId, setChatConversationId] = useState(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatPrompt, setChatPrompt] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState("");
  const [chatArchiveBusy, setChatArchiveBusy] = useState(false);
  const [chatExportBusy, setChatExportBusy] = useState(false);
  const [chatImportBusy, setChatImportBusy] = useState(false);
  const [chatImportPreview, setChatImportPreview] = useState(null);
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [orchestrationMode, setOrchestrationMode] = useState("supervised");
  const [capabilityFlags, setCapabilityFlags] = useState({ collective: true, debate: true, simulation: false, recovery: true, memory: true, predictive: false });
  const [agentQuery, setAgentQuery] = useState("");
  const [mfaFactorId, setMfaFactorId] = useState("");
  const [mfaChallengeId, setMfaChallengeId] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaStatus, setMfaStatus] = useState("");
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaQrCode, setMfaQrCode] = useState("");
  const [mfaSecret, setMfaSecret] = useState("");

  const loadTasks = useCallback(async () => {
    if (!supabase || !canonicalOwnerId) return;
    setTasksLoading(true);
    setTaskError("");
    try {
      const { data, error } = await supabase
        .from("owner_agent_tasks")
        .select("id,title,prompt,category,status,result,created_at,updated_at")
        .eq("owner_id", canonicalOwnerId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      setTasks(data || []);
    } catch (error) {
      setTaskError(error?.message || "Impossible de charger la file de tâches.");
    } finally {
      setTasksLoading(false);
    }
  }, [canonicalOwnerId]);

  const resolveCanonicalOwner = async (fallbackUserId) => {
    const { data, error } = await supabase.rpc("current_owner_account_id");
    if (error?.code === "PGRST202" && fallbackUserId) {
      setCanonicalOwnerId(fallbackUserId);
      return fallbackUserId;
    }
    if (error) throw error;
    if (typeof data !== "string" || !data) throw new Error("Espace OWNER partagé indisponible : vérifie la MFA AAL2.");
    setCanonicalOwnerId(data);
    return data;
  };

  const prepareOwnerSession = async (currentSession, currentProfile) => {
    const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assuranceError) throw assuranceError;
    if (assurance?.currentLevel === "aal2") {
      await resolveCanonicalOwner(currentSession.user.id);
      setSession(currentSession);
      setProfile(currentProfile);
      setAuthState("owner");
      return;
    }

    const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
    if (factorsError) throw factorsError;
    const verifiedTotp = (factors?.totp || []).find(factor => factor.status === "verified");
    if (verifiedTotp) {
      setMfaFactorId(verifiedTotp.id);
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: verifiedTotp.id });
      if (challengeError) throw challengeError;
      setMfaChallengeId(challenge.id);
      setMfaStatus("Saisis le code à six chiffres de ton application d'authentification.");
    } else {
      const unverified = (factors?.totp || []).filter(factor => factor.status === "unverified");
      for (const factor of unverified) {
        const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (removeError) throw removeError;
      }
      const { data: enrollment, error: enrollmentError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "CASH ZONE OWNER"
      });
      if (enrollmentError) throw enrollmentError;
      if (!enrollment?.id || !enrollment?.totp?.qr_code || !enrollment?.totp?.secret) {
        throw new Error("Supabase n'a pas renvoyé les données TOTP attendues.");
      }
      setMfaFactorId(enrollment.id);
      setMfaQrCode(enrollment.totp.qr_code);
      setMfaSecret(enrollment.totp.secret);
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: enrollment.id });
      if (challengeError) throw challengeError;
      setMfaChallengeId(challenge.id);
      setMfaStatus("Scanne le QR code avec une application d'authentification, puis valide le code à six chiffres.");
    }
    setSession(currentSession);
    setProfile(currentProfile);
    setAuthState("mfa-required");
  };

  const verifyOwnerMfa = async event => {
    event.preventDefault();
    if (!mfaFactorId || !mfaChallengeId || !/^\d{6}$/.test(mfaCode.trim()) || mfaBusy) return;
    setMfaBusy(true);
    setAuthError("");
    try {
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: mfaChallengeId,
        code: mfaCode.trim()
      });
      if (verifyError) throw verifyError;
      const [{ data: sessionData, error: sessionError }, { data: assurance, error: assuranceError }] = await Promise.all([
        supabase.auth.getSession(),
        supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      ]);
      if (sessionError) throw sessionError;
      if (assuranceError) throw assuranceError;
      if (assurance?.currentLevel !== "aal2" || !sessionData?.session) {
        throw new Error("La session n'a pas atteint le niveau AAL2. Vérifie le code MFA puis réessaie.");
      }
      await resolveCanonicalOwner(sessionData.session.user.id);
      setSession(sessionData.session);
      setMfaCode("");
      setMfaQrCode("");
      setMfaSecret("");
      setMfaStatus("Authentification renforcée validée.");
      setAuthState("owner");
    } catch (error) {
      setAuthError(error?.message || "La vérification MFA a échoué.");
    } finally {
      setMfaBusy(false);
    }
  };

  const refreshOwnerMfaChallenge = async () => {
    if (!mfaFactorId || mfaBusy) return;
    setMfaBusy(true);
    setAuthError("");
    try {
      const { data, error } = await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
      if (error) throw error;
      setMfaChallengeId(data.id);
      setMfaCode("");
      setMfaStatus("Un nouveau code de vérification a été demandé.");
    } catch (error) {
      setAuthError(error?.message || "Impossible de renouveler le défi MFA.");
    } finally {
      setMfaBusy(false);
    }
  };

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
        await prepareOwnerSession(currentSession, data);
      } else {
        setAuthState("forbidden");
      }
    };
    verify().catch(error => {
      if (!alive) return;
      setAuthError(error?.message || "La vérification de la session OWNER a échoué. Réessaie ou reconnecte-toi.");
      setAuthState("error");
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    let channel = null;
    setChat([]);
    setChatConversationId(null);
    if (authState !== "owner" || !session?.user?.id || !supabase) return undefined;

    const loadChat = async conversationId => {
      const { data, error } = await supabase
        .from("assistant_messages")
        .select("id, request_id, role, content, created_at")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(100);
      if (error) throw error;
      if (alive) setChat((data || []).map(row => ({
        id: row.id, request_id: row.request_id, role: row.role,
        text: row.content, created_at: row.created_at
      })));
    };

    const initializeChat = async () => {
      setChatLoading(true);
      try {
        const { data: conversationId, error } = await supabase.rpc(
          "get_or_create_assistant_conversation",
          { p_scope: "foreman" }
        );
        if (error) throw error;
        if (!conversationId || !alive) return;
        setChatConversationId(conversationId);
        await loadChat(conversationId);
        if (!alive) return;
        channel = supabase
          .channel(`owner-foreman-chat-${conversationId}`)
          .on("postgres_changes", {
            event: "INSERT", schema: "public", table: "assistant_messages",
            filter: `conversation_id=eq.${conversationId}`
          }, payload => {
            const row = payload.new;
            if (!row?.id) return;
            setChat(current => current.some(item => item.id === row.id) ? current : [
              ...current,
              { id: row.id, request_id: row.request_id, role: row.role, text: row.content, created_at: row.created_at }
            ]);
          })
          .subscribe(status => {
            if (status === "SUBSCRIBED") loadChat(conversationId).catch(error => {
              if (alive) setChatError(error?.message || "Historique du contremaître indisponible.");
            });
          });
      } catch (error) {
        if (alive) setChatError(error?.message || "Impossible de charger la discussion du contremaître.");
      } finally {
        if (alive) setChatLoading(false);
      }
    };
    initializeChat();
    return () => {
      alive = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, [authState, session?.user?.id]);

  useEffect(() => {
    if (authState === "owner") loadTasks();
  }, [authState, loadTasks]);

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
        owner_id: canonicalOwnerId,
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
        .eq("owner_id", canonicalOwnerId)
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

  const sendToAgent = async (event, suggestedText = null) => {
    event?.preventDefault?.();
    const message = String(suggestedText ?? chatPrompt).trim();
    if (!message || chatBusy || chatLoading || !supabase || !chatConversationId) return;
    const requestId = window.crypto?.randomUUID?.();
    if (!requestId) {
      setChatError("Ce navigateur ne permet pas de sécuriser la demande. Mets-le à jour.");
      return;
    }
    const previous = chat;
    setChat([...previous, { role: "user", text: message, pending: true }]);
    setChatPrompt("");
    setChatBusy(true);
    setChatError("");
    try {
      const { data, error } = await supabase.functions.invoke("owner-control-agent", {
        body: {
          message,
          trigger_source: "owner_action",
          conversation_id: chatConversationId,
          request_id: requestId
        }
      });
      if (error) {
        let detail = error.message || "Agent OWNER indisponible.";
        if (error.context instanceof Response) {
          const body = await error.context.json();
          if (typeof body?.error === "string") detail = body.error;
        }
        throw new Error(detail);
      }
      if (data?.error) throw new Error(data.error);
      const { data: rows, error: historyError } = await supabase
        .from("assistant_messages")
        .select("id, request_id, role, content, created_at")
        .eq("conversation_id", chatConversationId)
        .order("created_at", { ascending: true })
        .limit(100);
      if (historyError) throw historyError;
      setChat((rows || []).map(row => ({
        id: row.id,
        request_id: row.request_id,
        role: row.role,
        text: row.content,
        created_at: row.created_at,
        ...(row.role === "assistant" && row.request_id === requestId ? { hierarchy: data?.hierarchy } : {})
      })));
    } catch (error) {
      setChat(previous);
      setChatPrompt(message);
      setChatError(error?.message || "Agent OWNER indisponible. Vérifie les secrets serveur et OWNER_AGENT_ENABLED.");
    } finally {
      setChatBusy(false);
    }
  };

  const archiveOwnerConversation = async () => {
    if (!supabase || !session?.user?.id || !chatConversationId || chatArchiveBusy) return;
    setChatArchiveBusy(true);
    setChatError("");
    try {
      const { data: messages, error: historyError } = await supabase
        .from("assistant_messages")
        .select("id,request_id,role,content,created_at")
        .eq("conversation_id", chatConversationId)
        .order("created_at", { ascending: true })
        .limit(1000);
      if (historyError) throw historyError;
      if (!messages?.length) throw new Error("La conversation ne contient encore aucun message à archiver.");
      const archive = {
        format: "cash-zone-owner-conversation",
        version: 1,
        source: "cash-zone-owner-foreman",
        conversation_id: chatConversationId,
        exported_at: new Date().toISOString(),
        message_count: messages.length,
        messages
      };
      const exportedAt = new Date().toISOString().replace(/[:.]/g, "-");
      const filename = `cash-zone-owner-conversation-${exportedAt}.json`;
      const file = new File([JSON.stringify(archive, null, 2)], filename, { type: "application/json" });
      if (file.size > 4 * 1024 * 1024) throw new Error("Cette archive dépasse la limite de 4 Mio. Réduis la période avant de réessayer.");
      const key = `owner/${session.user.id}/${crypto.randomUUID()}-foreman-chat.json`;
      const form = new FormData();
      form.append("action", "upload");
      form.append("key", key);
      form.append("space", "OWNER");
      form.append("namespace", "OWNER");
      form.append("label", filename);
      form.append("file", file, filename);
      const { data, error: uploadError } = await supabase.functions.invoke("memory-cloud", { body: form });
      if (uploadError) throw uploadError;
      if (data?.error) throw new Error(data.error);
      setNotice("Copie chiffrée de la conversation enregistrée dans Blomp.");
    } catch (error) {
      setChatError(error?.message || "Archivage Blomp de la conversation impossible.");
    } finally {
      setChatArchiveBusy(false);
    }
  };

  const exportSharedConversation = async () => {
    if (!chatConversationId || !supabase || chatExportBusy) return;
    setChatExportBusy(true); setChatError("");
    try {
      const { data, error } = await supabase.from("assistant_messages")
        .select("id,request_id,role,content,created_at").eq("conversation_id", chatConversationId)
        .order("created_at", { ascending: true }).limit(2000);
      if (error) throw error;
      const blob = new Blob([JSON.stringify({ format: "cash-zone-owner-conversation-v1", exported_at: new Date().toISOString(), conversation_id: chatConversationId, messages: data || [] }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob); const link = document.createElement("a");
      link.href = url; link.download = "cash-zone-owner-conversation-" + new Date().toISOString().slice(0,10) + ".json";
      link.click(); URL.revokeObjectURL(url);
    } catch (error) { setChatError(error?.message || "Export de l’historique impossible."); }
    finally { setChatExportBusy(false); }
  };

  const prepareChatGPTImport = async event => {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!file || !supabase || !chatConversationId || chatImportBusy || chatLoading) return;
    if (file.size > 25 * 1024 * 1024) { setChatError("Le fichier d’export dépasse la limite de 25 Mio."); return; }
    setChatImportBusy(true); setChatError("");
    try {
      const raw = await file.text();
      const pairs = extractChatGPTPairs(JSON.parse(raw));
      if (!pairs.length) throw new Error("Aucun échange exploitable. Sélectionne conversations.json extrait de ton export ChatGPT.");
      if (pairs.length > 200) throw new Error("Import limité à 200 échanges par opération. Sépare ton export en plusieurs fichiers.");
      const { data: existingMessages, error: existingError } = await supabase.from("assistant_messages")
        .select("role,content").eq("conversation_id", chatConversationId)
        .order("created_at", { ascending: true }).limit(2000);
      if (existingError) throw existingError;
      const seen = new Set();
      for (let index = 0; index + 1 < (existingMessages || []).length; index += 1) {
        if (existingMessages[index].role === "user" && existingMessages[index + 1].role === "assistant") {
          seen.add(JSON.stringify([existingMessages[index].content, existingMessages[index + 1].content]));
        }
      }
      const uniquePairs = [];
      for (const pair of pairs) {
        const key = JSON.stringify([pair.user, pair.assistant]);
        if (!seen.has(key)) { seen.add(key); uniquePairs.push(pair); }
      }
      const fingerprintBytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)));
      const fingerprint = [...fingerprintBytes].map(value => value.toString(16).padStart(2, "0")).join("");
      setChatImportPreview({ fileName: file.name, pairs: uniquePairs, duplicateCount: pairs.length - uniquePairs.length, fingerprint });
      if (!uniquePairs.length) setNotice("Tous les échanges de cet export sont déjà présents dans la conversation.");
    } catch (error) { setChatError(error?.message || "Import ChatGPT impossible. Vérifie le format JSON."); }
    finally { setChatImportBusy(false); }
  };

  const confirmChatGPTImport = async () => {
    if (!chatImportPreview?.pairs?.length || !chatConversationId || !supabase || chatImportBusy) return;
    setChatImportBusy(true); setChatError("");
    try {
      const stableRequestId = async seed => {
        const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(seed)));
        const bytes = Array.from(digest.slice(0, 16));
        bytes[6] = (bytes[6] & 15) | 80; bytes[8] = (bytes[8] & 63) | 128;
        const hex = bytes.map(value => value.toString(16).padStart(2, "0")).join("");
        return hex.slice(0,8)+"-"+hex.slice(8,12)+"-"+hex.slice(12,16)+"-"+hex.slice(16,20)+"-"+hex.slice(20);
      };
      for (let index = 0; index < chatImportPreview.pairs.length; index += 1) {
        const pair = chatImportPreview.pairs[index];
        const requestId = await stableRequestId(chatImportPreview.fingerprint + ":" + index + ":" + pair.user + ":" + pair.assistant);
        const { error } = await supabase.rpc("append_assistant_messages", {
          p_conversation_id: chatConversationId, p_request_id: requestId,
          p_user_content: pair.user, p_assistant_content: pair.assistant
        });
        if (error) throw error;
      }
      const { data, error } = await supabase.from("assistant_messages")
        .select("id,request_id,role,content,created_at").eq("conversation_id", chatConversationId)
        .order("created_at", { ascending: true }).limit(2000);
      if (error) throw error;
      setChat((data || []).map(row => ({ id: row.id, request_id: row.request_id, role: row.role, text: row.content, created_at: row.created_at })));
      setNotice(chatImportPreview.pairs.length + " échanges importés dans l’historique partagé CASH ZONE.");
      setChatImportPreview(null);
    } catch (error) { setChatError(error?.message || "Import partiel ou impossible. Tu peux réessayer sans créer de doublons."); }
    finally { setChatImportBusy(false); }
  };

  const cancelChatGPTImport = () => setChatImportPreview(null);

  const signInOwner = async event => {
    event.preventDefault();
    if (!supabase || loginBusy) return;
    setLoginBusy(true);
    setAuthError("");
    try {
      const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword
      });
      if (signInError) throw signInError;
      if (!authData?.session?.user) throw new Error("La session OWNER n’a pas été créée.");
      const { data, error } = await supabase
        .from("profiles")
        .select("role,display_name")
        .eq("id", authData.session.user.id)
        .maybeSingle();
      if (error) throw error;
      if (data?.role !== "OWNER") {
        await supabase.auth.signOut();
        throw new Error("Ce compte n’a pas le rôle OWNER. Aucun accès de gestion n’a été accordé.");
      }
      setLoginPassword("");
      await prepareOwnerSession(authData.session, data);
    } catch (error) {
      setAuthError(error?.message || "Connexion impossible. Vérifie les identifiants.");
    } finally {
      setLoginBusy(false);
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
      authState === "mfa-required" ? "Vérification MFA AAL2 requise" :
      authState === "forbidden" ? "Accès réservé au OWNER" : "Vérification impossible";
    return <main className="owner-manager om-gate">
      <section><span className="om-brand">CASH ZONE <i>/</i> MANAGER</span><LockKeyhole size={28}/><h1>{title}</h1>
        <p>{authState === "unauthenticated" ? "Dans Telegram, connecte-toi ici avec les identifiants de ton compte OWNER existant. Le compte Telegram automatique peut être différent : il ne reçoit jamais les droits OWNER tout seul." :
          authState === "mfa-required" ? mfaStatus :
          authState === "forbidden" ? "La session actuelle n’a pas le rôle OWNER. Déconnecte-toi de ce compte Telegram puis utilise les identifiants de ton compte OWNER existant." :
          authError || "La session et le rôle sont vérifiés côté Supabase."}</p>
        {authState === "mfa-required" && authError && <p role="alert" className="om-error">{authError}</p>}
        {authState === "mfa-required" && <form className="om-owner-login" onSubmit={verifyOwnerMfa}>
          {mfaQrCode && <div style={{ display: "grid", gap: 8, justifyItems: "center" }}>
            <img src={mfaQrCode} alt="QR code d'authentification CASH ZONE OWNER" style={{ width: 190, height: 190, background: "#fff", padding: 8, borderRadius: 10 }} />
            <small>Clé de secours TOTP : {mfaSecret}</small>
          </div>}
          <label htmlFor="owner-mfa-code">Code MFA à 6 chiffres</label>
          <input id="owner-mfa-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={mfaCode} onChange={event => setMfaCode(event.target.value.replace(/\D/g, "").slice(0, 6))} required />
          <button className="om-button" type="submit" disabled={mfaBusy || mfaCode.length !== 6}>{mfaBusy ? "Vérification…" : "Valider MFA et ouvrir OWNER"}</button>
          <button className="om-button" type="button" onClick={refreshOwnerMfaChallenge} disabled={mfaBusy}>Renvoyer un code</button>
        </form>}
        {authState === "unauthenticated" && <form className="om-owner-login" onSubmit={signInOwner}>
          <label htmlFor="owner-login-email">E-mail du compte OWNER</label>
          <input id="owner-login-email" type="email" autoComplete="username" value={loginEmail} onChange={event => setLoginEmail(event.target.value)} required />
          <label htmlFor="owner-login-password">Mot de passe</label>
          <input id="owner-login-password" type="password" autoComplete="current-password" value={loginPassword} onChange={event => setLoginPassword(event.target.value)} required />
          <button className="om-button" type="submit" disabled={loginBusy}>{loginBusy ? "Vérification…" : "Se connecter comme OWNER"}</button>
        </form>}
        {authState === "forbidden" && <button className="om-button" type="button" onClick={async () => { await supabase?.auth.signOut(); setSession(null); setProfile(null); setAuthState("unauthenticated"); }}>Changer de compte</button>}
        <a className="om-button" href={APP_HOME}>Retour à CASH ZONE</a>
      </section>
    </main>;
  }

  return <main className="owner-manager">
    <aside className="om-sidebar">
      <a className="om-brand" href={OWNER_STUDIO_URL}>CASH ZONE <i>/</i> MANAGER</a>
      <div className="om-user"><span>{(profile?.display_name || "OWNER").slice(0,1).toUpperCase()}</span><div><b>{profile?.display_name || "OWNER"}</b><small>Accès propriétaire vérifié</small></div></div>      <nav>{NAV.map(([label, Icon]) => <button key={label} className={section === label ? "selected" : ""} onClick={() => setSection(label)}><Icon size={17}/>{label}<ChevronRight size={14}/></button>)}</nav>
      <div className="om-sidebar-bottom"><span className="om-live-dot"/> Session sécurisée <button onClick={signOut}><LogOut size={14}/> Déconnexion</button></div>
    </aside>

    <section className="om-main">
      <header className="om-header">
        <div><small>ESPACE OWNER / CASH ZONE</small><h1>{section}</h1></div>
        <div className="om-header-actions"><span className="om-owner-pill"><ShieldCheck size={14}/> OWNER</span><button onClick={loadTasks} title="Actualiser les tâches"><RefreshCw size={16}/></button><a href={REPO} target="_blank" rel="noreferrer" title="Dépôt GitHub"><GitBranch size={16}/></a></div>
      </header>

      {notice && <div className="om-notice"><CheckCircle2 size={16}/>{notice}<button onClick={() => setNotice("")}><X size={15}/></button></div>}

      <section className="om-panel" aria-label="Comptes du propriétaire">
        <header><div><small>IDENTITÉ DU PROPRIÉTAIRE</small><h3>Comptes reconnus comme les tiens</h3></div><ShieldCheck size={18}/></header>
        <div className="om-team-grid">
          <article className="om-team"><header><b>Lek</b><span className="om-pill">Compte associé</span></header><p className="om-muted">Connexion e-mail</p></article>
          <article className="om-team"><header><b>Jenny Wap</b><span className="om-pill">Compte associé</span></header><p className="om-muted">Compte OWNER</p></article>
        </div>
        <p className="om-muted">Ces deux profils sont présentés comme appartenant au même propriétaire. Leurs connexions, rôles techniques, soldes et historiques restent distincts ; cette mention ne modifie aucun droit d’accès.</p>
      </section>

      {section === "Tableaux de bord" && <div className="om-page">
        <section className="om-dashboard-hub">
          <div className="om-dashboard-hub-heading">
            <div><span className="om-eyebrow"><Grid2X2 size={13}/> OWNER DASHBOARD HUB</span><h2>Tous tes tableaux de bord</h2><p>Un onglet central pour ouvrir les consoles déjà créées, sans dupliquer leurs données ni leurs permissions.</p></div>
            <span className="om-pill">{OWNER_DASHBOARDS.length} ESPACES</span>
          </div>
          <div className="om-dashboard-grid">
            {OWNER_DASHBOARDS.map(item => {
              const Icon = item.icon;
              return <a className="om-dashboard-card" href={ownerDashboardHref(item)} key={item.id}>
                <span className="om-dashboard-icon"><Icon size={19}/></span>
                <span className="om-dashboard-copy"><b>{item.label}</b><small>{item.description}</small></span>
                <ArrowRight size={15}/>
              </a>;
            })}
          </div>
          <p className="om-footnote">Les tableaux de bord restent reliés à leurs modules d’origine. Les fonctions qui dépendent d’un partenaire, d’une clé API ou d’un service externe conservent leur état de configuration actuel.</p>
        </section>
      </div>}

      {section === "Vue générale" && <div className="om-page">
        <section className="om-hero"><div><span className="om-eyebrow"><Sparkles size={13}/> OWNER COMMAND CENTER</span><h2>Le poste de pilotage<br/><em>de CASH ZONE.</em></h2><p>Gère les tâches du projet, supervise les équipes IA et accède aux services depuis une console protégée.</p></div><div className="om-hero-mark"><Bot size={42}/><b>OWNER CORE</b><small>6 équipes · rôles métiers dynamiques</small></div></section>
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
        <div className="om-section-intro"><div><span className="om-eyebrow">ORCHESTRATION HIÉRARCHIQUE</span><h2>Contremaître & équipes spécialisées</h2><p>Le contremaître inspecte la base avant chaque action, distribue les missions aux équipes et active les agents métiers pertinents depuis le registre serveur.</p></div><span className="om-pill pending">Worker publié · activation à vérifier</span></div>
        <article className="om-foreman"><span><Bot size={25}/></span><div><b>Contremaître OWNER</b><small>Planification · arbitrage · synthèse finale · validation des dépendances</small></div><span className="om-pill">Coordinateur</span></article>
        <article className="om-panel om-device-panel">
          <header><div><small>FLUX DE TRAVAIL SÉPARÉS</small><h3>Appareils rattachés au pilotage IA</h3></div><Workflow size={18}/></header>
          <div className="om-device-table-wrap">
            <table className="om-device-table">
              <thead><tr><th>Flux</th><th>Règle d'isolation</th><th>État de liaison</th><th>Coordination</th></tr></thead>
              <tbody>
                <tr><td><b>Téléphone 1</b><small>Flux de travail A</small></td><td>Tâches et mémoire privées du flux A</td><td><span className="om-device-state">Non connecté à l'appareil</span></td><td>Contremaître OWNER</td></tr>
                <tr><td><b>Téléphone 2</b><small>Flux de travail B</small></td><td>Tâches et mémoire privées du flux B</td><td><span className="om-device-state">Non connecté à l'appareil</span></td><td>Contremaître OWNER</td></tr>
              </tbody>
            </table>
          </div>
          <p className="om-muted">Les deux flux restent distincts : aucun échange direct entre équipes. Le contremaître partage uniquement les consignes autorisées, dépendances et livrables nécessaires. Cette vue déclare les deux périmètres ; elle ne donne aucun contrôle à distance sur les téléphones.</p>
        </article>
        <article className="om-note"><ShieldCheck size={16}/><span><b>Permissions de l’agent éclaireur — moindre privilège.</b> Recherche et lecture du Web public ; lecture limitée aux post-it explicitement partagés ; dépôt de rapports consultatifs append-only via une fonction serveur dédiée. Aucun accès aux mémoires privées A/B, wallets, transactions, secrets, GitHub, comptes partenaires ou actions payantes. Les droits techniques restent désactivés tant que le worker et les policies dédiées ne sont pas déployés et testés. <a href="https://github.com/lekmask/Cash-zone/blob/feat/owner-workstream-arbiter-2026-12-03/docs/OWNER_WEB_RESEARCH_PERMISSIONS.md" target="_blank" rel="noreferrer">Voir la matrice complète</a>.</span></article>
        <div className="om-team-grid">{TEAMS.map(team=>{const Icon=team.icon;return <article className="om-team" key={team.id}><header><Icon size={19}/><span><b>{team.name}</b><small>{team.lead}</small></span><span className="om-team-count">{team.agents.length}</span></header>{team.agents.map((agent,index)=><div className="om-subagent" key={agent}><span className="om-agent-dot"/><span><b>{agent}</b><small>Sous-agent {index+1} · analyse consultative</small></span></div>)}</article>})}</div>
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

      {section === "Contremaître" && <div className="om-page">
        <div className="om-section-intro"><div><span className="om-eyebrow"><Crown size={13}/> CENTRAL COMMAND / OWNER ROOT</span><h2>Contremaître central</h2><p>Le point de coordination des agents, missions, connaissances et ressources autorisées. Les commandes ci-dessous utilisent les fonctions serveur déjà présentes ; les préférences expérimentales restent locales à cette session.</p></div><span className="om-pill">OWNER supervisé</span></div>
        <article className="om-foreman om-foreman-command"><span><Crown size={25}/></span><div><b>Contremaître OWNER</b><small>Orchestration · répartition · arbitrage · synthèse · surveillance</small></div><span className="om-status active">Interface connectée</span></article>
        <div className="om-metrics om-command-metrics">
          <article><small>MISSIONS EN ATTENTE</small><b>{counts.requested}</b><span>File Supabase OWNER</span></article>
          <article><small>MISSIONS EN COURS</small><b>{counts.processing}</b><span>Réservées par worker</span></article>
          <article><small>MÉTIERS RÉPERTORIÉS</small><b>{specialistRoster.length}</b><span>Dernière inspection serveur</span></article>
          <article><small>ÉCHECS À REVOIR</small><b>{counts.failed}</b><span>Historique de la file</span></article>
        </div>
        <div className="om-command-grid">
          <section className="om-panel">
            <header><div><small>POLITIQUE D'ORCHESTRATION</small><h3>Niveau d'autonomie</h3></div><ShieldCheck size={18}/></header>
            <label className="om-setting-label">Mode de fonctionnement
              <select value={orchestrationMode} onChange={event=>setOrchestrationMode(event.target.value)}>
                <option value="supervised">Supervisé — validation des actions sensibles</option>
                <option value="delegated">Délégation — tâches consultatives autorisées</option>
                <option value="planning">Planification — préparation sans exécution</option>
              </select>
            </label>
            <p className="om-form-help">Ce choix est un réglage d'interface temporaire : il n'est pas encore enregistré dans Supabase et ne modifie pas les droits serveur.</p>
            <div className="om-command-actions">
              <button className="om-button secondary" onClick={()=>setSection("Assistant OWNER")}><MessageSquare size={15}/> Ouvrir le canal du Contremaître</button>
              <button className="om-button" onClick={()=>setSection("Tâches")}><Workflow size={15}/> Distribuer une mission</button>
            </div>
          </section>
          <section className="om-panel">
            <header><div><small>CONTRÔLE DE L'ÉCOSYSTÈME</small><h3>Actions de supervision</h3></div><Activity size={18}/></header>
            <button className="om-action-row" onClick={()=>runArchitectureInspection("foreman_command")} disabled={inspectionBusy}><RefreshCw size={16}/>{inspectionBusy?"Inspection en cours…":"Inspecter et synchroniser le registre"}<ArrowRight size={15}/></button>
            <button className="om-action-row" onClick={loadTasks} disabled={tasksLoading}><Database size={16}/>{tasksLoading?"Actualisation…":"Actualiser la file des missions"}<ArrowRight size={15}/></button>
            <button className="om-action-row" onClick={()=>setSection("Sécurité")}><ShieldCheck size={16}/>Consulter les garde-fous OWNER<ArrowRight size={15}/></button>
            <button className="om-action-row" onClick={()=>setSection("Services")}><Cloud size={16}/>Ouvrir les ressources connectées<ArrowRight size={15}/></button>
          </section>
        </div>
        <section className="om-panel">
          <header><div><small>CAPACITÉS EXPÉRIMENTALES</small><h3>Modules avancés du Contremaître</h3></div><Sparkles size={18}/></header>
          <p className="om-muted">Sélection de conception locale. Ces interrupteurs servent à définir les modules à intégrer ; ils ne prétendent pas activer des services qui ne sont pas encore développés.</p>
          <div className="om-capability-grid">
            {[
              ["collective","Intelligence collective","Consolider les analyses de plusieurs agents."],
              ["debate","Débat contradictoire","Faire challenger un plan par des agents critiques."],
              ["simulation","Jumeau numérique","Simuler les changements avant leur application."],
              ["recovery","Auto-récupération contrôlée","Détecter un blocage et proposer une reprise sûre."],
              ["memory","Mémoire vivante","Retrouver les décisions et connaissances autorisées."],
              ["predictive","Maintenance prédictive","Détecter les risques à partir des événements observés."]
            ].map(([key,title,description])=><label className="om-capability" key={key}>
              <input type="checkbox" checked={Boolean(capabilityFlags[key])} onChange={event=>setCapabilityFlags(current=>({...current,[key]:event.target.checked}))}/>
              <span><b>{title}</b><small>{description}</small></span><Sparkles size={15}/>
            </label>)}
          </div>
          <small className="om-form-help">Préférences non persistées · aucun agent ni service externe n'est activé par ces cases.</small>
        </section>
        <section className="om-panel">
          <header><div><small>INVENTAIRE DU REGISTRE</small><h3>Agents et compétences connus</h3></div><span className="om-team-count">{specialistRoster.length}</span></header>
          <input className="om-agent-search" value={agentQuery} onChange={event=>setAgentQuery(event.target.value)} placeholder="Filtrer par agent, équipe ou compétence…"/>
          {specialistRoster.length>0
            ? <div className="om-specialist-list">{specialistRoster.filter(agent=>[agent.name,agent.slug,agent.team_key].some(value=>String(value||"").toLowerCase().includes(agentQuery.toLowerCase()))).map(agent=><div className="om-specialist-row" key={agent.slug}><span className="om-agent-dot"/><span><b>{agent.name}</b><small>{agent.team_key} · version {agent.version}</small></span><code>{agent.slug}</code></div>)}</div>
            : <p className="om-muted">Aucun registre dynamique chargé. Lance une inspection serveur pour obtenir les métiers réellement publiés.</p>}
        </section>
        <div className="om-note"><LockKeyhole size={16}/> Les ressources visibles dans ce centre sont limitées aux données renvoyées par le backend. Les clés API restent côté serveur ; les changements de permissions, migrations, paiements et déploiements nécessitent une validation OWNER explicite.</div>
      </div>}

      {section === "Tâches" && <div className="om-page">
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
          {[[ "GitHub", "Code, branches, PR et CI", REPO, Code2, "Dépôt connecté" ],[ "Bolt.new", "Ouvrir le dépôt CASH ZONE dans Bolt et utiliser son agent IA", "https://bolt.new/~/github.com/lekmask/Cash-zone", Bot, "Connexion Bolt requise" ],[ "Supabase — Backend", "Backend CASH ZONE : authentification, PostgreSQL, base de données, RLS et fonctions serveur", SUPABASE_DASHBOARD, Database, "Console Supabase" ],[ "Cloudflare — Hébergement", "Hébergement CASH ZONE : Workers, déploiements et supervision", "https://dash.cloudflare.com/", Cloud, "Console Cloudflare" ],[ "Vercel", "Projet de prévisualisation / hébergement secondaire", VERCEL_PROJECT, GitPullRequest, "Projet non-live" ],[ "Google Cloud", "IAM, WIF et monitoring", GCP_PROJECT, Terminal, "Accès utilisateur requis" ]].map(([name,description,url,Icon,status])=><a className="om-service" key={name} href={url} target="_blank" rel="noreferrer"><Icon size={22}/><span><b>{name}</b><small>{description}</small><em>{status}</em></span><ArrowRight size={16}/></a>)}
          <p className="om-muted">Bolt ouvre une session séparée et demande sa propre connexion. L'accès au dépôt passe par GitHub. Pour protéger la branche principale, vérifie la branche de travail et privilégie une pull request avant toute fusion.</p>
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
          <div className="om-chat-head"><span><Bot size={20}/></span><div><b>Contremaître OWNER</b><small>5 équipes · 10 sous-agents · historique partagé</small></div><span className="om-pill pending">Lecture seule</span><div className="om-chat-actions"><button type="button" className="om-button secondary" onClick={exportSharedConversation} disabled={chatExportBusy||chatLoading||!chatConversationId}>{chatExportBusy?"Export…":"Exporter JSON"}</button><label className="om-button secondary">Importer export ChatGPT<input type="file" accept=".json,application/json" onChange={prepareChatGPTImport} disabled={chatImportBusy||chatLoading||!chatConversationId} hidden/></label><button type="button" className="om-button secondary" onClick={archiveOwnerConversation} disabled={chatArchiveBusy||chatLoading||!chatConversationId||chat.length===0}><Archive size={15}/>{chatArchiveBusy?"Archivage…":"Archiver dans Blomp"}</button></div></div>
          {chatImportPreview && <div className="om-chat-import-preview" role="region" aria-label="Prévisualisation de l’import ChatGPT">
            <div><b>Vérifier avant import : {chatImportPreview.fileName}</b><p>{chatImportPreview.pairs.length} nouvel échange(s) · {chatImportPreview.duplicateCount} doublon(s) ignoré(s)</p></div>
            {chatImportPreview.pairs.length > 0 ? <ol>{chatImportPreview.pairs.slice(0,3).map((pair,index)=><li key={index}><strong>OWNER</strong><p>{pair.user}</p><strong>ChatGPT</strong><p>{pair.assistant}</p></li>)}</ol> : <p>Aucun nouvel échange à ajouter.</p>}
            <div className="om-chat-import-actions"><button type="button" className="om-button secondary" onClick={cancelChatGPTImport} disabled={chatImportBusy}>Annuler</button><button type="button" className="om-button" onClick={confirmChatGPTImport} disabled={chatImportBusy||chatImportPreview.pairs.length===0}>{chatImportBusy?"Import…":"Confirmer l’import"}</button></div>
            <small>Seuls les échanges prévisualisés seront ajoutés. Le même fichier peut être réessayé sans réinsérer les requêtes déjà enregistrées.</small>
          </div>}
          <div className="om-chat-body">{chatLoading&&<p className="om-muted">Chargement de la discussion synchronisée…</p>}
            {chat.length===0&&!chatLoading&&<div className="om-chat-empty"><Sparkles size={25}/><b>Quelle mission doit-on organiser ?</b><p>Demande un audit, une correction proposée, un plan de test ou une revue d'architecture.</p>
              <div className="om-chat-quick-actions">
                <button type="button" onClick={()=>sendToAgent(null,"Continuons sur le sujet actuel. Développe la suite de ta réponse.")} disabled={!chatConversationId||chatBusy}>Continuer</button>
                <button type="button" onClick={()=>sendToAgent(null,"Prépare l’application de la solution proposée. Explique les étapes et demande une validation OWNER explicite avant toute action sensible ou irréversible.")} disabled={!chatConversationId||chatBusy}>Appliquer la solution</button>
                <button type="button" onClick={()=>sendToAgent(null,"Propose-moi une autre solution, avec ses avantages et ses limites.")} disabled={!chatConversationId||chatBusy}>Autre solution</button>
              </div>
            </div>}
            {chat.map((item,index)=><article className={item.role} key={item.id||index}><small>{item.role==="user"?"OWNER":"CONTREMAÎTRE"}</small><p>{item.text}</p>{item.hierarchy&&<small>{item.hierarchy.completedSubagents}/{item.hierarchy.totalSubagents} sous-agents ont répondu</small>}
              {item.role==="assistant"&&index===chat.length-1&&!chatBusy&&<div className="om-chat-quick-actions">
                <button type="button" onClick={()=>sendToAgent(null,"Continuons sur le sujet actuel. Développe la suite de ta réponse.")}>Continuer</button>
                <button type="button" onClick={()=>sendToAgent(null,"Prépare l’application de la solution proposée. Explique les étapes et demande une validation OWNER explicite avant toute action sensible ou irréversible.")}>Appliquer la solution</button>
                <button type="button" onClick={()=>sendToAgent(null,"Propose-moi une autre solution, avec ses avantages et ses limites.")}>Autre solution</button>
              </div>}
            </article>)}
            {chatBusy&&<p className="om-muted">Les équipes analysent en parallèle et consolident leurs rapports…</p>}
          </div>
          {chatError&&<p className="om-error" role="alert">{chatError}</p>}
          <form className="om-chat-form" onSubmit={sendToAgent}><textarea value={chatPrompt} onChange={event=>setChatPrompt(event.target.value)} maxLength={5000} rows={3} placeholder="Décris le travail à répartir…" disabled={chatBusy||chatLoading||!chatConversationId}/><button type="submit" disabled={chatBusy||chatLoading||!chatConversationId||!chatPrompt.trim()}><Send size={17}/></button></form>
          <small className="om-form-help">Aucun agent ne peut modifier la production, les secrets ou les soldes. Les résultats restent consultatifs.</small>
        </section>
      </div>}

      {taskError && section !== "Tâches" && <p className="om-error">{taskError}</p>}
      <footer className="om-footer"><span>CASH ZONE OWNER MANAGER</span><span>Session et rôle vérifiés par Supabase</span></footer>
    </section>
    <aside className="om-rightbar" aria-label="Navigation des tableaux de bord">
      <div className="om-rightbar-heading"><Grid2X2 size={15}/><span>TABLEAUX DE BORD</span></div>
      <nav>
        {OWNER_DASHBOARDS.map(item => {
          const Icon = item.icon;
          return <a key={item.id} href={ownerDashboardHref(item)} title={item.description}>
            <Icon size={15}/><span>{item.label}</span><ArrowRight size={12}/>
          </a>;
        })}
      </nav>
      <p>Accès directs aux consoles existantes. Les droits de chaque espace restent appliqués.</p>
    </aside>
  </main>;
}
