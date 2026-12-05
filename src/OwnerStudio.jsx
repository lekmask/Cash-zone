import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowRight, Bot, CheckCircle2, ChevronRight, CircleAlert,
  Cloud, Code2, Crown, Database, GitBranch, GitPullRequest, LayoutDashboard,
  LockKeyhole, LogOut, MessageSquare, Plus, RefreshCw, Send, ShieldCheck,
  Search, Sparkles, Terminal, Workflow, X
} from "lucide-react";
import { supabase, supabaseConfigured } from "./supabase";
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
  ["Équipes IA", Bot],
  ["Contremaître", Crown],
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

const extractChatGPTPairs = payload => {
  const conversations = Array.isArray(payload) ? payload : Array.isArray(payload?.conversations) ? payload.conversations : [payload];
  const pairs = [];
  for (const conversation of conversations) {
    const mapping = conversation?.mapping;
    if (!mapping || typeof mapping !== "object") continue;
    const messages = Object.values(mapping).map(node => node?.message).filter(Boolean).map(message => {
      const role = message?.author?.role;
      const parts = message?.content?.parts;
      const content = Array.isArray(parts) ? parts.map(part => typeof part === "string" ? part : part?.text || "").join("\n").trim()
        : typeof message?.content?.text === "string" ? message.content.text.trim() : "";
      return { role, content, createdAt: Number(message.create_time || 0) };
    }).filter(message => ["user", "assistant"].includes(message.role) && message.content)
      .sort((a, b) => a.createdAt - b.createdAt);
    let pendingUser = "";
    for (const message of messages) {
      if (message.role === "user") pendingUser = pendingUser ? `${pendingUser}\n\n${message.content}` : message.content;
      else if (pendingUser) { pairs.push({ user: pendingUser.slice(0, 5000), assistant: message.content.slice(0, 12000) }); pendingUser = ""; }
    }
  }
  return pairs;
};

export default function OwnerStudio() {
  const [section, setSection] = useState("Vue générale");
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
  const [chatConversationId, setChatConversationId] = useState("");
  const [chatHistoryLoading, setChatHistoryLoading] = useState(false);
  const [chatImportBusy, setChatImportBusy] = useState(false);
  const [chatArchiveBusy, setChatArchiveBusy] = useState(false);
  const [chatPrompt, setChatPrompt] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState("");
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
    if (authState === "owner") loadTasks();
  }, [authState, loadTasks]);

  useEffect(() => {
    if (authState !== "owner" || !supabase) return undefined;
    let alive = true;
    let channel = null;
    const loadSharedConversation = async () => {
      setChatHistoryLoading(true); setChatError("");
      try {
        const { data: conversationId, error: conversationError } = await supabase.rpc("get_or_create_assistant_conversation", { p_scope: "foreman" });
        if (conversationError) throw conversationError;
        if (!conversationId) throw new Error("La conversation partagée n'a pas pu être ouverte.");
        const { data: rows, error: historyError } = await supabase.from("assistant_messages")
          .select("id,role,content,created_at").eq("conversation_id", conversationId)
          .order("created_at", { ascending: true }).limit(2000);
        if (historyError) throw historyError;
        if (!alive) return;
        setChatConversationId(conversationId);
        setChat((rows || []).map(row => ({ id: row.id, role: row.role, text: row.content, created_at: row.created_at })));
        channel = supabase.channel(`cash-zone-foreman-${conversationId}`)
          .on("postgres_changes", { event: "INSERT", schema: "public", table: "assistant_messages", filter: `conversation_id=eq.${conversationId}` }, payload => {
            const row = payload.new;
            if (!row?.id || !alive) return;
            setChat(current => current.some(item => item.id === row.id) ? current : [...current, { id: row.id, role: row.role, text: row.content, created_at: row.created_at }]);
          }).subscribe();
      } catch (error) {
        if (alive) setChatError(error?.message || "Impossible de charger l'historique partagé OWNER.");
      } finally { if (alive) setChatHistoryLoading(false); }
    };
    loadSharedConversation();
    return () => { alive = false; if (channel) supabase.removeChannel(channel); };
  }, [authState]);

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

  const sendToAgent = async event => {
    event.preventDefault();
    const message = chatPrompt.trim();
    if (!message || chatBusy || !supabase || !chatConversationId) return;
    setChatPrompt(""); setChatBusy(true); setChatError("");
    try {
      const { data, error } = await supabase.functions.invoke("owner-control-agent", { body: { message, trigger_source: "owner_action" } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const assistantText = data?.text || "Le contremaître n’a pas renvoyé de synthèse.";
      const { error: persistError } = await supabase.rpc("append_assistant_messages", {
        p_conversation_id: chatConversationId, p_request_id: crypto.randomUUID(),
        p_user_content: message, p_assistant_content: assistantText.slice(0, 12000)
      });
      if (persistError) throw persistError;
      setChat(current => [...current, { role: "assistant", text: assistantText, hierarchy: data?.hierarchy }]);
    } catch (error) {
      setChatError(error?.message || "Agent OWNER indisponible ou enregistrement partagé impossible.");
    } finally { setChatBusy(false); }
  };

  const exportSharedConversation = async () => {
    if (!chatConversationId || !supabase || chatArchiveBusy) return;
    setChatArchiveBusy(true); setChatError("");
    try {
      const { data, error } = await supabase.from("assistant_messages").select("id,role,content,created_at,request_id")
        .eq("conversation_id", chatConversationId).order("created_at", { ascending: true }).limit(2000);
      if (error) throw error;
      const blob = new Blob([JSON.stringify({ format: "cash-zone-conversation-v1", exported_at: new Date().toISOString(), conversation_id: chatConversationId, messages: data || [] }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob); const link = document.createElement("a");
      link.href = url; link.download = `cash-zone-conversation-${new Date().toISOString().slice(0,10)}.json`;
      link.click(); URL.revokeObjectURL(url);
    } catch (error) { setChatError(error?.message || "Export de l'historique impossible."); }
    finally { setChatArchiveBusy(false); }
  };

  const importChatGPTExport = async event => {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!file || !supabase || !chatConversationId || chatImportBusy) return;
    if (file.size > 25 * 1024 * 1024) { setChatError("Le fichier d'export dépasse la limite de 25 Mio."); return; }
    setChatImportBusy(true); setChatError("");
    try {
      const pairs = extractChatGPTPairs(JSON.parse(await file.text()));
      if (!pairs.length) throw new Error("Aucun échange exploitable. Sélectionne conversations.json extrait de ton export ChatGPT.");
      if (pairs.length > 200) throw new Error("Import limité à 200 échanges par opération. Sépare ton export en plusieurs fichiers.");
      for (const pair of pairs) {
        const { error } = await supabase.rpc("append_assistant_messages", {
          p_conversation_id: chatConversationId, p_request_id: crypto.randomUUID(),
          p_user_content: pair.user, p_assistant_content: pair.assistant
        });
        if (error) throw error;
      }
      setNotice(`${pairs.length} échanges importés dans l'historique partagé CASH ZONE.`);
    } catch (error) { setChatError(error?.message || "Import ChatGPT impossible. Vérifie le format JSON."); }
    finally {
      setChatImportBusy(false);
      const { data } = await supabase.from("assistant_messages").select("id,role,content,created_at")
        .eq("conversation_id", chatConversationId).order("created_at", { ascending: true }).limit(2000);
      if (data) setChat(data.map(row => ({ id: row.id, role: row.role, text: row.content, created_at: row.created_at })));
    }
  };

  const archiveConversationToBlomp = async () => {
    if (!chatConversationId || !supabase || chatArchiveBusy) return;
    setChatArchiveBusy(true); setChatError("");
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user?.id) throw new Error("Session OWNER introuvable.");
      const { data: rows, error: rowsError } = await supabase.from("assistant_messages").select("id,role,content,created_at,request_id")
        .eq("conversation_id", chatConversationId).order("created_at", { ascending: true }).limit(2000);
      if (rowsError) throw rowsError;
      const payload = JSON.stringify({ format: "cash-zone-conversation-v1", archived_at: new Date().toISOString(), conversation_id: chatConversationId, messages: rows || [] });
      const size = new Blob([payload]).size;
      if (size > 4 * 1024 * 1024) throw new Error("Archive supérieure à 4 Mio : exporte-la puis découpe-la avant archivage.");
      const key = `owner/${user.id}/conversation-${chatConversationId}-${Date.now()}.json`;
      const { data: signed, error: signError } = await supabase.functions.invoke("memory-cloud", { body: { action: "create-upload", key, contentType: "application/json", size, label: "Historique conversation CASH ZONE", space: "OWNER" } });
      if (signError) throw signError;
      if (signed?.error) throw new Error(signed.error);
      const upload = await fetch(signed.uploadUrl, { method: "PUT", headers: { "Content-Type": "application/json", "x-amz-server-side-encryption": "AES256" }, body: payload });
      if (!upload.ok) throw new Error(`Blomp a refusé l'archive (HTTP ${upload.status}).`);
      const { error: completeError } = await supabase.functions.invoke("memory-cloud", { body: { action: "complete-upload", key, label: "Historique conversation CASH ZONE", contentType: "application/json", size, space: "OWNER" } });
      if (completeError) throw completeError;
      setNotice("Archive de conversation transférée vers Blomp.");
    } catch (error) { setChatError(error?.message || "Archivage Blomp indisponible. Vérifie la configuration et l'activation sécurisée du stockage."); }
    finally { setChatArchiveBusy(false); }
  };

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
      <div className="om-cross-console-links">
        <b>TOUS LES ESPACES OWNER</b>
        {[
          ["Console métier", "Espace OWNER"],
          ["Centre de commande IA", "AI Command Center"],
          ["Clés & accès", "Clés & accès"],
          ["Pronostics IA", "Pronos"],
          ["Messagerie", "Cash Zone Mail"]
        ].map(([label, page]) => {
          const url = new URL(APP_HOME || "/", window.location.origin);
          url.searchParams.set("ownerPage", page);
          return <a key={page} href={url.toString()}>{label}<ArrowRight size={13}/></a>;
        })}
      </div>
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
          <div className="om-chat-head"><span><Bot size={20}/></span><div><b>Contremaître OWNER</b><small>5 équipes · 10 sous-agents · consultation parallèle</small></div><span className="om-pill pending">Lecture seule</span></div>
          <div className="om-chat-tools">
            <small>{chatHistoryLoading ? "Chargement de l'historique partagé…" : chatConversationId ? "Historique synchronisé via Supabase Realtime entre appareils connectés" : "Conversation partagée indisponible"}</small>
            <div className="om-chat-actions">
              <button type="button" className="secondary-button" onClick={exportSharedConversation} disabled={!chatConversationId || chatArchiveBusy}>Exporter JSON</button>
              <button type="button" className="secondary-button" onClick={archiveConversationToBlomp} disabled={!chatConversationId || chatArchiveBusy}>Archiver sur Blomp</button>
              <label className="secondary-button">Importer export ChatGPT<input type="file" accept=".json,application/json" onChange={importChatGPTExport} disabled={!chatConversationId || chatImportBusy} hidden/></label>
            </div>
            <small>Importe conversations.json extrait de ton export ChatGPT. L'application ChatGPT n'est pas lue automatiquement.</small>
          </div>
          <div className="om-chat-body">{chat.length===0&&!chatHistoryLoading&&<div className="om-chat-empty"><Sparkles size={25}/><b>Quelle mission doit-on organiser ?</b><p>Cette conversation est partagée entre les appareils connectés au même compte OWNER.</p></div>}
            {chat.map((item,index)=><article className={item.role} key={item.id || index}><small>{item.role==="user"?"OWNER":"CONTREMAÎTRE"}</small><p>{item.text}</p>{item.hierarchy&&<small>{item.hierarchy.completedSubagents}/{item.hierarchy.totalSubagents} sous-agents ont répondu</small>}</article>)}
            {chatBusy&&<p className="om-muted">Les équipes analysent en parallèle et consolident leurs rapports…</p>}
          </div>
          {chatError&&<p className="om-error" role="alert">{chatError}</p>}
          <form className="om-chat-form" onSubmit={sendToAgent}><textarea value={chatPrompt} onChange={event=>setChatPrompt(event.target.value)} maxLength={5000} rows={3} placeholder="Décris le travail à répartir…" disabled={chatBusy || !chatConversationId}/><button type="submit" disabled={chatBusy||!chatPrompt.trim()||!chatConversationId}><Send size={17}/></button></form>
          <small className="om-form-help">Aucun agent ne peut modifier la production, les secrets ou les soldes. Les résultats restent consultatifs.</small>
        </section>
      </div>}

      {taskError && section !== "Tâches" && <p className="om-error">{taskError}</p>}
      <footer className="om-footer"><span>CASH ZONE OWNER MANAGER</span><span>Session et rôle vérifiés par Supabase</span></footer>
    </section>
  </main>;
}
