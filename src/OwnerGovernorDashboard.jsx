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
  QUEUED: "EN FILE", DELIVERED: "LIVRÉ", FAILED: "ÉCHEC"
}[value] || value || "NON RENSEIGNÉ");

export default function OwnerGovernorDashboard({ supabase, session, serverAgents, onNavigate }) {
  const [tasks, setTasks] = useState([]);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [checkedAt, setCheckedAt] = useState("");

  const refresh = useCallback(async () => {
    if (!supabase || !session?.user?.id) {
      setError("Session OWNER requise pour lire le tableau de bord.");
      return;
    }
    setLoading(true);
    setError("");
    const [taskResult, messageResult] = await Promise.all([
      supabase.from("owner_agent_tasks")
        .select("id,title,category,status,result,created_at,updated_at")
        .eq("owner_id", session.user.id)
        .order("created_at", { ascending: false })
        .limit(12),
      supabase.from("owner_agent_messages")
        .select("id,sender_key,recipient_key,message_type,body,status,task_id,created_at")
        .eq("owner_id", session.user.id)
        .eq("channel_key", "foreman")
        .order("created_at", { ascending: false })
        .limit(12)
    ]);
    if (taskResult.error || messageResult.error) {
      setError(taskResult.error?.message || messageResult.error?.message || "Lecture du tableau de bord impossible.");
    } else {
      setTasks(taskResult.data || []);
      setMessages(messageResult.data || []);
      setCheckedAt(new Date().toLocaleString("fr-FR"));
    }
    setLoading(false);
  }, [supabase, session?.user?.id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!supabase || !session?.user?.id) return undefined;
    const ownerId = session.user.id;
    const channel = supabase.channel("owner-governor-dashboard-" + ownerId)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "owner_agent_tasks",
        filter: "owner_id=eq." + ownerId
      }, refresh)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "owner_agent_messages",
        filter: "owner_id=eq." + ownerId
      }, refresh)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [supabase, session?.user?.id, refresh]);

  const metrics = useMemo(() => ({
    configured: Array.isArray(serverAgents) ? serverAgents.length : null,
    active: Array.isArray(serverAgents)
      ? serverAgents.filter(agent => agent.enabled && agent.runtime_status === "ACTIVE").length : null,
    pending: tasks.filter(task => ["REQUESTED", "PROCESSING"].includes(task.status)).length,
    failed: tasks.filter(task => task.status === "FAILED").length
  }), [serverAgents, tasks]);

  const sendCommand = async event => {
    event.preventDefault();
    const prompt = draft.trim();
    if (!prompt || sending || !supabase || !session?.user?.id) return;
    setSending(true);
    setError("");
    setNotice("");
    let taskId = null;
    let messageId = null;
    try {
      const { data: task, error: taskError } = await supabase.from("owner_agent_tasks")
        .insert({
          owner_id: session.user.id,
          title: prompt.slice(0, 100),
          prompt,
          category: "GENERAL",
          status: "REQUESTED"
        })
        .select("id")
        .single();
      if (taskError) throw taskError;
      taskId = task.id;

      const { data: message, error: messageError } = await supabase.from("owner_agent_messages")
        .insert({
          owner_id: session.user.id,
          channel_key: "foreman",
          sender_key: "owner",
          recipient_key: "owner-control-agent",
          message_type: "TASK",
          body: prompt,
          status: "SENT",
          task_id: taskId
        })
        .select("id")
        .single();
      if (messageError) throw messageError;
      messageId = message.id;

      const { data, error: invokeError } = await supabase.functions.invoke("owner-control-agent", {
        body: { message: "[Catégorie: GENERAL] " + prompt }
      });
      if (invokeError) throw invokeError;
      if (!data?.text) throw new Error("Le service n'a pas renvoyé de réponse exploitable.");

      const completedAt = new Date().toISOString();
      const { error: updateTaskError } = await supabase.from("owner_agent_tasks")
        .update({ status: "COMPLETED", result: data.text, updated_at: completedAt })
        .eq("id", taskId)
        .eq("owner_id", session.user.id);
      if (updateTaskError) throw updateTaskError;

      await supabase.from("owner_agent_messages")
        .update({ status: "COMPLETED", updated_at: completedAt })
        .eq("id", messageId)
        .eq("owner_id", session.user.id);

      const { error: resultMessageError } = await supabase.from("owner_agent_messages").insert({
        owner_id: session.user.id,
        channel_key: "foreman",
        sender_key: "owner-control-agent",
        recipient_key: "owner",
        message_type: "RESULT",
        body: data.text,
        status: "COMPLETED",
        task_id: taskId
      });
      setNotice(resultMessageError
        ? "Réponse reçue et tâche enregistrée. L'archivage du message de résultat a échoué."
        : "Réponse du Contremaître reçue et enregistrée.");
      setDraft("");
      await refresh();
    } catch (sendError) {
      if (taskId) {
        await supabase.from("owner_agent_tasks")
          .update({ status: "FAILED", result: sendError?.message || "Échec de la demande." })
          .eq("id", taskId)
          .eq("owner_id", session.user.id);
      }
      setError(sendError?.message || "La demande au Contremaître a échoué.");
      await refresh();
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
          <p>Poste de commandement, supervision du Contremaître et affichage des événements confirmés par le serveur.</p>
        </div>
        <button type="button" className="owner-governor-refresh" onClick={refresh} disabled={loading}>
          <RefreshCw size={15} className={loading ? "is-spinning" : ""}/> {loading ? "Lecture…" : "Actualiser"}
        </button>
      </header>

      <div className="owner-governor-metrics">
        <article><span>AGENTS AU REGISTRE</span><strong>{metrics.configured ?? "—"}</strong><small>{metrics.configured === null ? "Registre non vérifié" : "Profils enregistrés côté serveur"}</small></article>
        <article><span>RUNTIMES ACTIFS</span><strong>{metrics.active ?? "—"}</strong><small>{metrics.active === null ? "Connexion au registre requise" : "Statut ACTIVE du registre"}</small></article>
        <article><span>MISSIONS EN ATTENTE</span><strong>{metrics.pending}</strong><small>Demandées ou en cours</small></article>
        <article className={metrics.failed ? "has-alert" : ""}><span>ÉCHECS RÉCENTS</span><strong>{metrics.failed}</strong><small>Sur les 12 dernières tâches chargées</small></article>
      </div>

      <div className="owner-governor-grid">
        <section className="owner-governor-panel owner-governor-board">
          <div className="owner-governor-panel-head">
            <div><span className="owner-governor-kicker">TABLEAU D’AFFICHAGE</span><h3>Messages & annonces système</h3></div>
            <MessageSquareText size={19}/>
          </div>
          <p className="owner-governor-muted">Flux partagé du canal Contremaître, lu depuis Supabase Realtime. Les messages ne prouvent pas qu’un worker externe tourne.</p>
          <div className="owner-governor-message-list" aria-live="polite">
            {messages.map(item => (
              <article className="owner-governor-message" key={item.id}>
                <div className="owner-governor-message-top"><strong>{item.sender_key === "owner" ? "OWNER" : item.sender_key}</strong><span>{statusLabel(item.status)}</span></div>
                <p>{item.body}</p>
                <small>{item.message_type} · {formatDate(item.created_at)}</small>
              </article>
            ))}
            {!messages.length && <div className="owner-governor-empty"><MessageSquareText size={20}/><span>Aucun message dans le canal pour le moment.</span></div>}
          </div>
          {checkedAt && <small className="owner-governor-footnote">Dernière lecture : {checkedAt}</small>}
        </section>

        <section className="owner-governor-panel owner-governor-command">
          <div className="owner-governor-panel-head">
            <div><span className="owner-governor-kicker">LIGNE DE COMMANDE</span><h3>Parler au Contremaître</h3></div>
            <Bot size={20}/>
          </div>
          <p className="owner-governor-muted">Envoi au service sécurisé <code>owner-control-agent</code>. La réponse est archivée comme tâche et message. Les actions de production restent soumises aux contrôles OWNER/AAL2.</p>
          <form onSubmit={sendCommand}>
            <label htmlFor="owner-governor-prompt">Instruction ou mission</label>
            <textarea id="owner-governor-prompt" value={draft} onChange={event => setDraft(event.target.value)} maxLength={4000} rows={5} placeholder="Ex. : audite les boutons et remonte les anomalies, sans modifier la production."/>
            <div className="owner-governor-form-foot"><small>{draft.length}/4000</small><button type="submit" disabled={!draft.trim() || sending}><Send size={15}/>{sending ? "Transmission…" : "Envoyer la mission"}</button></div>
          </form>
          {notice && <p className="owner-governor-notice" role="status"><CheckCircle2 size={15}/>{notice}</p>}
          {error && <p className="owner-governor-error" role="alert"><AlertTriangle size={15}/>{error}</p>}
        </section>

        <section className="owner-governor-panel owner-governor-tasks">
          <div className="owner-governor-panel-head"><div><span className="owner-governor-kicker">FILE DE TRAVAIL</span><h3>Dernières missions</h3></div><Workflow size={19}/></div>
          <div className="owner-governor-task-list">
            {tasks.map(task => <article key={task.id} className="owner-governor-task">
              <div><strong>{task.title}</strong><small>{task.category} · {formatDate(task.created_at)}</small></div>
              <span className={"owner-governor-task-state state-" + String(task.status).toLowerCase()}>{statusLabel(task.status)}</span>
              {task.result && <p>{task.result}</p>}
            </article>)}
            {!tasks.length && <div className="owner-governor-empty"><Clock3 size={20}/><span>Aucune mission enregistrée.</span></div>}
          </div>
          <button type="button" className="owner-governor-link" onClick={() => onNavigate?.("logs")}>Ouvrir les journaux complets <ArrowUpRight size={14}/></button>
        </section>

        <section className="owner-governor-panel owner-governor-governance">
          <div className="owner-governor-panel-head"><div><span className="owner-governor-kicker">GARDE-FOUS</span><h3>Règles de gouvernance</h3></div><Siren size={19}/></div>
          <ul>
            <li><CheckCircle2 size={15}/> OWNER conserve l’autorité finale.</li>
            <li><CheckCircle2 size={15}/> Registre serveur séparé des profils locaux.</li>
            <li><CheckCircle2 size={15}/> Les opérations sensibles exigent validation et AAL2.</li>
            <li><AlertTriangle size={15}/> Aucun worker n’est déclaré actif sans preuve runtime.</li>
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
