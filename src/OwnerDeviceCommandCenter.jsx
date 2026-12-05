import React, { useCallback, useEffect, useState } from "react";
import { Activity, ArrowDownToLine, ArrowUpRight, CircleAlert, Clock3, Copy, RefreshCw, Send, Smartphone } from "lucide-react";
import "./owner-device-command-center.css";

const DEVICE_ID_KEY = "cash-zone-owner-device-id-v1";
const DEVICE_LABEL_KEY = "cash-zone-owner-device-label-v1";
const DEVICE_LABELS = ["iPhone SE", "iPhone 13"];

function getDeviceId() {
  try {
    let value = window.localStorage.getItem(DEVICE_ID_KEY);
    if (!value) {
      value = window.crypto.randomUUID();
      window.localStorage.setItem(DEVICE_ID_KEY, value);
    }
    return value;
  } catch {
    return "";
  }
}

function statusLabel(status) {
  return ({
    RECEIVED: "Reçue", QUEUED: "En attente", REQUESTED: "En attente",
    PROCESSING: "En cours", COMPLETED: "Terminée", FAILED: "Échec",
    CANCELLED: "Annulée"
  })[status] || status || "Inconnu";
}

export default function OwnerDeviceCommandCenter({ supabase, session }) {
  const [deviceId] = useState(getDeviceId);
  const [deviceLabel, setDeviceLabel] = useState(() => {
    try {
      const saved = window.localStorage.getItem(DEVICE_LABEL_KEY);
      return DEVICE_LABELS.includes(saved) ? saved : "iPhone SE";
    } catch { return "iPhone SE"; }
  });
  const [commandText, setCommandText] = useState("");
  const [commands, setCommands] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadCommands = useCallback(async () => {
    if (!supabase || !session?.access_token) return;
    setLoading(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("owner-device-command", {
        body: { action: "list" }
      });
      if (invokeError) throw invokeError;
      if (!data?.ok || !Array.isArray(data.commands)) throw new Error(data?.error || "Réponse de la passerelle invalide.");
      setCommands(data.commands);
      setError("");
    } catch (loadError) {
      setError(loadError?.message || "Impossible de charger le journal partagé.");
    } finally {
      setLoading(false);
    }
  }, [supabase, session?.access_token]);

  useEffect(() => {
    loadCommands();
    const interval = window.setInterval(loadCommands, 7000);
    return () => window.clearInterval(interval);
  }, [loadCommands]);

  const changeDevice = value => {
    setDeviceLabel(value);
    try { window.localStorage.setItem(DEVICE_LABEL_KEY, value); } catch { /* local label remains in memory */ }
  };

  const submitCommand = async event => {
    event.preventDefault();
    const text = commandText.trim();
    if (text.length < 5 || sending || !deviceId || !session?.access_token) return;
    setSending(true);
    setError("");
    setNotice("");
    const requestId = window.crypto.randomUUID();
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("owner-device-command", {
        body: {
          action: "submit",
          device_id: deviceId,
          device_label: deviceLabel,
          request_id: requestId,
          command_text: text
        }
      });
      if (invokeError) throw invokeError;
      if (!data?.ok) throw new Error(data?.error || "La commande n'a pas été acceptée.");
      setCommandText("");
      setNotice(data.duplicate
        ? "Cette commande existait déjà : aucun doublon n'a été créé."
        : "Ordre transmis au centre partagé. Il attend maintenant un worker autorisé.");
      await loadCommands();
    } catch (submitError) {
      setError(submitError?.message || "Impossible de transmettre l'ordre.");
    } finally {
      setSending(false);
    }
  };

  return <div className="om-device-command-center">
    <section className="om-dcc-hero">
      <div><span className="om-dcc-eyebrow"><Smartphone size={14}/> CANAL OWNER PARTAGÉ</span>
        <h2>Centre de commande des deux téléphones</h2>
        <p>Les iPhone SE et iPhone 13 donnent des ordres au même contremaître. Les agents traitent les missions ; les téléphones ne lisent ni n'écrivent directement dans les tables de la base.</p>
      </div>
      <span className="om-dcc-lock">Passerelle serveur · AAL2</span>
    </section>

    <section className="om-dcc-panel">
      <div className="om-dcc-device">
        <label htmlFor="om-dcc-device">Cet appareil</label>
        <select id="om-dcc-device" value={deviceLabel} onChange={event => changeDevice(event.target.value)}>
          {DEVICE_LABELS.map(label => <option key={label} value={label}>{label}</option>)}
        </select>
        <small>Identifiant technique stable sur cet appareil : {deviceId ? deviceId.slice(0, 8) : "indisponible"}</small>
      </div>
      <form onSubmit={submitCommand}>
        <label htmlFor="om-dcc-command">Ordre à transmettre au contremaître</label>
        <textarea id="om-dcc-command" value={commandText} onChange={event => setCommandText(event.target.value)} minLength={5} maxLength={5000} rows={5} placeholder="Décris l'objectif, les limites et le résultat attendu…" required/>
        <div className="om-dcc-actions">
          <small>{commandText.trim().length}/5000 caractères · transmission protégée AAL2</small>
          <button type="submit" disabled={sending || !deviceId || !session?.access_token || commandText.trim().length < 5}>
            <Send size={15}/>{sending ? "Transmission…" : "Envoyer l'ordre"}
          </button>
        </div>
      </form>
    </section>

    {notice && <p className="om-dcc-notice">{notice}</p>}
    {error && <p className="om-dcc-error"><CircleAlert size={15}/>{error}</p>}

    <section className="om-dcc-panel">
      <header><div><span className="om-dcc-eyebrow"><Activity size={13}/> JOURNAL SYNCHRONISÉ</span><h3>Historique commun des ordres</h3></div>
        <button type="button" className="om-dcc-refresh" onClick={loadCommands} disabled={loading}><RefreshCw size={15}/>{loading ? "Actualisation…" : "Actualiser"}</button>
      </header>
      <p className="om-dcc-caption">Actualisation automatique toutes les 7 secondes sur les deux appareils. Les résultats sont remontés depuis les missions serveur associées.</p>
      <div className="om-dcc-list">
        {commands.map(command => {
          const status = command.task_status || command.status;
          return <article className="om-dcc-command" key={command.id}>
            <div className="om-dcc-command-top"><b>{command.device_label}</b><span className={`om-dcc-status ${String(status).toLowerCase()}`}>{statusLabel(status)}</span></div>
            <p>{command.command_text}</p>
            <small><Clock3 size={12}/> {new Date(command.created_at).toLocaleString("fr-FR")} · ID {command.request_id?.slice(0, 8)}</small>
            {command.task_result && <details><summary>Voir le résultat du worker</summary><pre>{command.task_result}</pre></details>}
            {command.error_code && <small className="om-dcc-error">Code de suivi : {command.error_code}</small>}
          </article>;
        })}
        {!loading && commands.length === 0 && <p className="om-dcc-empty">Aucun ordre transmis depuis les deux appareils.</p>}
        {loading && commands.length === 0 && <p className="om-dcc-empty">Chargement du journal sécurisé…</p>}
      </div>
    </section>
    <p className="om-dcc-footnote">Le journal est accessible uniquement via la fonction serveur. Le client ne possède aucune clé service_role et n'appelle aucune table Supabase pour ce canal.</p>
  </div>;
}
