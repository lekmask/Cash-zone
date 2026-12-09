import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, ArrowUpRight, Bot, CheckCircle2, Clock3,
  MessageSquareText, RefreshCw, Send, ShieldCheck, Siren, Workflow
} from "lucide-react";
import "./owner-governor-dashboard.css";

const formatDate = value => value ? new Date(value).toLocaleString("fr-FR") : "Date inconnue";
const statusLabel = value => ({
  REQUESTED: "DEMANDÉE", PROCESSING: "EN COURS", COMPLETED: "TERMINÉE",
  CANCELLED: "ANNULÉE", FAILED: "ÉCHEC", SENT: "ENVOYÉ",
  QUEUED: "EN FILE", DELIVERED: "LIVRÉ"
}[value] || value || "NON RENSEIGNÉ");

const DEVICE_STORAGE_KEY = "cash-zone-owner-device-label";
const DEVICE_LABELS = new Set(["iphone-se", "iphone-13", "unknown"]);
const readSourceDevice = () => {
  try {
    const saved = window.localStorage.getItem(DEVICE_STORAGE_KEY);
    return DEVICE_LABELS.has(saved) ? saved : "unknown";
  } catch {
    return "unknown";
  }
};

export default function OwnerGovernorDashboard({ supabase, session, serverAgents, onNavigate }) {
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);
  const [draft, setDraft] = useState("");
  const [sourceDeviceLabel, setSourceDeviceLabel] = useState(readSourceDevice);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [bridging, setBridging] = useState(false);
  const [bridgeCandidates, setBridgeCandidates] = useState([]);
  const [previewingBridge, setPreviewingBridge] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [checkedAt, setCheckedAt] = useState("");

  const invokeGateway = useCallback(async body => {
    if (!supabase || !session?.access_token) throw new Error("Session OWNER requise.");
    const { data, error: invokeError } = await supabase.functions.invoke("owner-agent-command", { body });
    if (invokeError) throw invokeError;
    if (data?.error) throw new Error(data.error);
    return data;
  }, [supabase, session?.access_token]);

  const refresh = useCallback(async () => {
    if (!supabase || !session?.access_token) {
      setError("Connecte-toi avec le compte OWNER. Une session AAL2 est requise.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [taskData, eventData] = await Promise.all([
        invokeGateway({ action: "status", limit: 12 }),
        invokeGateway({ action: "events", limit: 16 })
      ]);
      if (!Array.isArray(taskData?.items) || !Array.isArray(eventData?.items)) {
        throw new Error("Réponse du journal OWNER invalide.");
      }
      setTasks(taskData.items);
      setEvents(eventData.items);
      setCheckedAt(new Date().toLocaleString("fr-FR"));
    } catch (readError) {
      setError(readError?.message || "Lecture du journal sécurisé impossible.");
    } finally {
      setLoading(false);
    }
  }, [supabase, session?.access_token, invokeGateway]);

  useEffect(() => { refresh(); }, [refresh]);

  const metrics = useMemo(() => ({
    configured: Array.isArray(serverAgents) ? serverAgents.length : null,
    active: Array.isArray(serverAgents)
      ? serverAgents.filter(agent => agent.enabled && agent.runtime_status === "ACTIVE").length : null,
    pending: tasks.filter(task => ["REQUESTED", "PROCESSING"].includes(task.status)).length,
    failed: tasks.filter(task => task.status === "FAILED").length
  }), [serverAgents, tasks]);

  const previewQueuedMessages = async () => {
    if (previewingBridge || bridging) return;
    setPreviewingBridge(true);
    setError("");
    setNotice("");
    try {
      const result = await invokeGateway({ action: "preview_bridge_messages" });
      if (result?.ok !== true || !Array.isArray(result.candidates)) {
        throw new Error("La prévisualisation des anciens messages est invalide.");
      }
      setBridgeCandidates(result.candidates);
      setNotice(result.candidate_count
        ? String(result.candidate_count) + " ancien(s) message(s) réconciliable(s). Aucun changement n'a encore été effectué."
        : "Aucun ancien message réconciliable n'est actuellement en attente.");
    } catch (previewError) {
      setError(previewError?.message || "La prévisualisation des anciens messages a échoué.");
    } finally {
      setPreviewingBridge(false);
    }
  };

  const bridgeQueuedMessages = async () => {
    if (bridging || bridgeCandidates.length === 0) return;
    const messageIds = bridgeCandidates.map(candidate => candidate.id);
    const approved = window.confirm(
      "Confirmer la réconciliation de " + messageIds.length +
      " ancien(s) message(s) ? Seuls les identifiants prévisualisés seront traités. Leur statut passera à DELIVERED ; les tâches resteront en attente et aucun agent ne sera lancé."
    );
    if (!approved) return;
    setBridging(true);
    setError("");
    setNotice("");
    try {
      const result = await invokeGateway({ action: "bridge_messages", message_ids: messageIds });
      if (result?.ok !== true) throw new Error("Le pont messages-vers-tâches n'a pas confirmé son résultat.");
      setBridgeCandidates([]);
      setNotice(String(result.bridged_count || 0) + " ancien(s) message(s) relié(s) à une tâche. " +
        String(result.failed_count || 0) + " élément(s) à vérifier. Aucune tâche n'est déclarée terminée.");
      await refresh();
    } catch (bridgeError) {
      setError(bridgeError?.message || "La réconciliation des anciens messages a échoué.");
    } finally {
      setBridging(false);
    }
  };

  const sendCommand = async event => {
    event.preventDefault();
    const prompt = draft.trim();
    if (prompt.length < 5 || sending) return;
    setSending(true);
    setError("");
    setNotice("");
    try {
      const requestId = crypto.randomUUID();
      const result = await invokeGateway({
        action: "submit",
        request_id: requestId,
        title: prompt.slice(0, 160),
        prompt,
        category: "GENERAL",
        agent_key: "owner-control-agent",
        source_device: sourceDeviceLabel
      });
      if (result?.accepted !== true || !result?.task?.id) {
        throw new Error("La passerelle n'a pas confirmé la mise en file.");
      }
      setNotice(result.deduplicated
        ? "Cette demande existait déjà. Son identifiant a été reconnu sans créer de doublon."
        : "Mission acceptée et enregistrée. Elle attend maintenant un worker ; aucune exécution n'est présumée.");
      setDraft("");
      await refresh();
    } catch (sendError) {
      setError(sendError?.message || "La passerelle OWNER a refusé la demande.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="owner-governor" aria-labelledby="owner-governor-title">
      <header className="owner-governor-hero">
        <div className="owner-governor-orbit" aria-hidden="true"><span/><span/><span/></div>
        <div className="owner-governor-hero-copy">
          <span className="owner-governor-kicker"><ShieldCheck size={14}/> OWNER ROOT · GOUVERNANCE CENTRALE</span>
          <h2 id="owner-governor-title">Agent IA <em>Gouverneur</em></h2>
          <p>Canal partagé iPhone SE / iPhone 13 : les deux appareils transmettent leurs ordres au même Contremaître via la passerelle serveur sécurisée.</p>
        </div>
        <button type="button" className="owner-governor-refresh" onClick={refresh} disabled={loading}>
          <RefreshCw size={15} className={loading ? "is-spinning" : ""}/> {loading ? "Lecture…" : "Actualiser"}
        </button>
      </header>

      <div className="owner-governor-metrics">
        <article><span>AGENTS AU REGISTRE</span><strong>{metrics.configured ?? "—"}</strong><small>Profils retournés par le registre serveur</small></article>
        <article><span>RUNTIMES ACTIFS</span><strong>{metrics.active ?? "—"}</strong><small>Statut runtime déclaré côté serveur</small></article>
        <article><span>MISSIONS EN ATTENTE</span><strong>{metrics.pending}</strong><small>Demandées ou en cours</small></article>
        <article className={metrics.failed ? "has-alert" : ""}><span>ÉCHECS RÉCENTS</span><strong>{metrics.failed}</strong><small>Sur les tâches chargées</small></article>
      </div>

      <div className="owner-governor-grid">
        <section className="owner-governor-panel owner-governor-board">
          <div className="owner-governor-panel-head">
            <div><span className="owner-governor-kicker">JOURNAL SÉCURISÉ</span><h3>Événements du Contremaître</h3></div>
            <MessageSquareText size={19}/>
          </div>
          <p className="owner-governor-muted">Événements renvoyés par la passerelle OWNER, pas de lecture directe des tables depuis le navigateur.</p>
          <button type="button" className="owner-governor-link" onClick={previewQueuedMessages} disabled={bridging || previewingBridge}>
            <Workflow size={14}/>{previewingBridge ? "Prévisualisation…" : "Prévisualiser les anciens messages"}
          </button>
          <button type="button" className="owner-governor-link" onClick={bridgeQueuedMessages} disabled={bridging || bridgeCandidates.length === 0}>
            <Workflow size={14}/>{bridging ? "Réconciliation…" : "Relier les anciens messages en attente"}
          </button>
          {bridgeCandidates.length > 0 && <div className="owner-governor-message-list" aria-live="polite">
            <strong>{bridgeCandidates.length} message(s) prévisualisé(s), sans écriture</strong>
            {bridgeCandidates.map(candidate => <article className="owner-governor-message" key={candidate.id}>
              <div className="owner-governor-message-top"><strong>{candidate.message_type}</strong><span>{candidate.already_linked ? "Déjà lié" : "À rattacher"}</span></div>
              <small>Message {candidate.id.slice(0, 8)} · Tâche {candidate.task_id ? candidate.task_id.slice(0, 8) : "à créer"}</small>
            </article>)}
          </div>}
          <div className="owner-governor-message-list" aria-live="polite">
            {events.map(item => (
              <article className="owner-governor-message" key={item.id}>
                <div className="owner-governor-message-top"><strong>{item.actor_key || item.actor_type}</strong><span>{statusLabel(item.event_type)}</span></div>
                <p>{item.details ? JSON.stringify(item.details) : item.event_type}</p>
                <small>{item.source_device || "unknown"} · {formatDate(item.created_at)}</small>
              </article>
            ))}
            {!events.length && <div className="owner-governor-empty"><MessageSquareText size={20}/><span>Aucun événement enregistré.</span></div>}
          </div>
          {checkedAt && <small className="owner-governor-footnote">Dernière lecture : {checkedAt}</small>}
        </section>

        <section className="owner-governor-panel owner-governor-command">
          <div className="owner-governor-panel-head">
            <div><span className="owner-governor-kicker">LIGNE DE COMMANDE</span><h3>Parler au Contremaître</h3></div>
            <Bot size={20}/>
          </div>
          <p className="owner-governor-muted">Soumission via <code>owner-agent-command</code>. Le serveur vérifie l'identité OWNER, AAL2, les permissions et l'idempotence. L'exécution reste asynchrone.</p>
          <form onSubmit={sendCommand}>
            <label htmlFor="owner-governor-device">Appareil source</label>
            <select id="owner-governor-device" value={sourceDeviceLabel} onChange={event => {
              const next = DEVICE_LABELS.has(event.target.value) ? event.target.value : "unknown";
              setSourceDeviceLabel(next);
              try { window.localStorage.setItem(DEVICE_STORAGE_KEY, next); } catch { /* Device label is optional metadata. */ }
            }}>
              <option value="iphone-se">iPhone SE</option>
              <option value="iphone-13">iPhone 13</option>
              <option value="unknown">Non identifié</option>
            </select>
            <label htmlFor="owner-governor-prompt">Instruction ou mission</label>
            <textarea id="owner-governor-prompt" value={draft} onChange={event => setDraft(event.target.value)} maxLength={5000} minLength={5} rows={5} placeholder="Ex. : audite les boutons et remonte les anomalies, sans modifier la production."/>
            <div className="owner-governor-form-foot"><small>{draft.length}/5000</small><button type="submit" disabled={draft.trim().length < 5 || sending}><Send size={15}/>{sending ? "Transmission…" : "Mettre en file"}</button></div>
          </form>
          {notice && <p className="owner-governor-notice" role="status"><CheckCircle2 size={15}/>{notice}</p>}
          {error && <p className="owner-governor-error" role="alert"><AlertTriangle size={15}/>{error}</p>}
        </section>

        <section className="owner-governor-panel owner-governor-tasks">
          <div className="owner-governor-panel-head"><div><span className="owner-governor-kicker">FILE DE TRAVAIL</span><h3>Dernières missions</h3></div><Workflow size={19}/></div>
          <div className="owner-governor-task-list">
            {tasks.map(task => <article key={task.id} className="owner-governor-task">
              <div><strong>{task.title}</strong><small>{task.category} · {task.source_device || "unknown"} · {formatDate(task.created_at)}</small></div>
              <span className={"owner-governor-task-state state-" + String(task.status).toLowerCase()}>{statusLabel(task.status)}</span>
              {task.result && <p>{task.result}</p>}
              {task.error_code && <small>Code : {task.error_code}</small>}
            </article>)}
            {!tasks.length && <div className="owner-governor-empty"><Clock3 size={20}/><span>Aucune mission enregistrée.</span></div>}
          </div>
          <button type="button" className="owner-governor-link" onClick={() => onNavigate?.("logs")}>Ouvrir les journaux complets <ArrowUpRight size={14}/></button>
        </section>

        <section className="owner-governor-panel owner-governor-governance">
          <div className="owner-governor-panel-head"><div><span className="owner-governor-kicker">GARDE-FOUS</span><h3>Règles de gouvernance</h3></div><Siren size={19}/></div>
          <ul>
            <li><CheckCircle2 size={15}/> OWNER conserve l'autorité finale.</li>
            <li><CheckCircle2 size={15}/> Soumission réservée à une session OWNER AAL2.</li>
            <li><CheckCircle2 size={15}/> Lecture et écriture des tâches exclusivement côté serveur.</li>
            <li><AlertTriangle size={15}/> Une tâche n'est terminée qu'après confirmation du worker.</li>
          </ul>
          <div className="owner-governor-shortcuts">
            <button type="button" onClick={() => onNavigate?.("bots")}><Bot size={15}/> Agents & métiers</button>
            <button type="button" onClick={() => onNavigate?.("architecture")}><Activity size={15}/> Architecture</button>
            <button type="button" onClick={() => onNavigate?.("security")}><ShieldCheck size={15}/> Sécurité AAL2</button>
          </div>
        </section>
      </div>
    </section>
  );
}
