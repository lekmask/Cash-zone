import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock3, LockKeyhole, RefreshCw, Send, Smartphone, XCircle } from "lucide-react";
import {
  completeOwnerDeviceEnrollment,
  getOwnerDeviceEnrollment,
  prepareOwnerDeviceEnrollment,
  signOwnerDeviceRequest
} from "./owner-device-crypto.js";

const LABELS = [
  { value: "iphone-se", label: "iPhone SE" },
  { value: "iphone-13", label: "iPhone 13" }
];

export default function OwnerDeviceGatewayPanel({ supabase, session }) {
  const [label, setLabel] = useState("iphone-se");
  const [enrollment, setEnrollment] = useState(null);
  const [commands, setCommands] = useState([]);
  const [events, setEvents] = useState([]);
  const [devices, setDevices] = useState([]);
  const [commandText, setCommandText] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refreshLocalEnrollment = useCallback(async () => {
    try {
      const current = await getOwnerDeviceEnrollment(label);
      setEnrollment(current);
    } catch (failure) {
      setEnrollment(null);
      setError(failure?.message || "Stockage sécurisé de la clé indisponible.");
    }
  }, [label]);

  const invokeSigned = useCallback(async (action, values = {}) => {
    const signed = await signOwnerDeviceRequest(label, action, values);
    const { data, error: invokeError } = await supabase.functions.invoke("owner-device-command", { body: signed });
    if (invokeError) {
      let detail = invokeError.message || "Passerelle appareil indisponible.";
      if (invokeError.context instanceof Response) {
        try {
          const payload = await invokeError.context.json();
          if (typeof payload?.error === "string") detail = payload.error;
        } catch { /* retain host error */ }
      }
      throw new Error(detail);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }, [label, supabase]);

  const loadCommands = useCallback(async () => {
    if (!enrollment || !supabase || !session?.access_token) return;
    setLoading(true);
    setError("");
    try {
      const data = await invokeSigned("list");
      setCommands(Array.isArray(data.commands) ? data.commands : []);
      setEvents(Array.isArray(data.events) ? data.events.slice(0, 40) : []);
      setDevices(Array.isArray(data.devices) ? data.devices : []);
    } catch (failure) {
      setError(failure?.message || "Journal partagé indisponible.");
    } finally {
      setLoading(false);
    }
  }, [enrollment, invokeSigned, session?.access_token, supabase]);

  useEffect(() => { refreshLocalEnrollment(); }, [refreshLocalEnrollment]);
  useEffect(() => { setCommands([]); setEvents([]); setDevices([]); }, [label]);

  const enroll = async () => {
    if (busy || enrollment) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const request = await prepareOwnerDeviceEnrollment(label);
      const { data, error: invokeError } = await supabase.functions.invoke("owner-device-command", { body: { action: "enroll", ...request } });
      if (invokeError) throw invokeError;
      if (!data?.ok || !data.device_id) throw new Error(data?.error || "Le serveur n'a pas confirmé l'enrôlement.");
      await completeOwnerDeviceEnrollment(label, data.device_id);
      await refreshLocalEnrollment();
      setMessage("Appareil enrôlé. La clé privée reste dans le stockage local du navigateur.");
    } catch (failure) {
      setError(failure?.message || "Enrôlement impossible.");
    } finally { setBusy(false); }
  };

  const submit = async event => {
    event.preventDefault();
    const text = commandText.trim();
    if (busy || text.length < 5 || !enrollment) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const data = await invokeSigned("submit", { request_id: crypto.randomUUID(), command_text: text });
      setCommandText("");
      setMessage(data?.result?.deduplicated
        ? "Ordre déjà reçu : aucun doublon de mission n'a été créé."
        : "Ordre enregistré. Il attend l'approbation indépendante du Centre de pilotage.");
      await loadCommands();
    } catch (failure) {
      setError(failure?.message || "Transmission impossible.");
    } finally { setBusy(false); }
  };

  const revokeDevice = async targetDeviceId => {
    if (busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await invokeSigned("revoke", { target_device_id: targetDeviceId });
      setMessage("Appareil révoqué côté serveur ; sa prochaine requête sera refusée.");
      await loadCommands();
    } catch (failure) {
      setError(failure?.message || "Révocation impossible.");
    } finally { setBusy(false); }
  };

  const decide = async (command, decision) => {
    if (busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await invokeSigned("approve", { command_id: command.id, decision });
      setMessage(decision === "APPROVED" ? "Approbation pilotage enregistrée ; la mission peut entrer dans la file." : "Ordre rejeté et journalisé.");
      await loadCommands();
    } catch (failure) {
      setError(failure?.message || "Décision pilotage impossible.");
    } finally { setBusy(false); }
  };

  const pending = commands.filter(command =>
    command.status === "PILOTAGE_REVIEW" &&
    command.device_id !== enrollment?.device_id
  );

  return <div className="om-device-gateway">
    <section className="om-panel">
      <header><div><small>PASSERELLE APPAREILS SIGNÉS</small><h3>Appairage indépendant des deux iPhone</h3></div><Smartphone size={19}/></header>
      <p className="om-muted">Chaque navigateur crée sa propre clé ECDSA P-256. La clé privée non extractible reste dans IndexedDB ; le serveur vérifie chaque signature et peut révoquer l'appareil.</p>
      <label className="om-setting-label">Appareil à utiliser
        <select value={label} onChange={event => setLabel(event.target.value)}>
          {LABELS.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      {enrollment
        ? <p className="om-device-state"><CheckCircle2 size={16}/> Enrôlé · ID {enrollment.device_id.slice(0, 12)}</p>
        : <button className="om-button" type="button" onClick={enroll} disabled={busy}>
            <LockKeyhole size={15}/>{busy ? "Enrôlement…" : "Enrôler cet appareil"}
          </button>}
      {!enrollment && <small className="om-form-help">Connexion OWNER AAL2 requise. Chaque iPhone doit faire son propre enrôlement depuis son navigateur et son compte membre OWNER.</small>}
    </section>

    <section className="om-panel">
      <header><div><small>ORDRES CENTRALISÉS</small><h3>Transmettre au Centre OWNER</h3></div><Send size={18}/></header>
      <form onSubmit={submit}>
        <label className="om-setting-label">Consigne<textarea value={commandText} onChange={event => setCommandText(event.target.value)} minLength={5} maxLength={5000} rows={4} placeholder="Décris la mission, ses limites et le résultat attendu…" required/></label>
        <button className="om-button" type="submit" disabled={!enrollment || busy || commandText.trim().length < 5}>
          {busy ? "Transmission…" : "Envoyer pour revue pilotage"} <Send size={15}/>
        </button>
      </form>
    </section>

    {message && <p className="om-device-success" role="status">{message}</p>}
    {error && <p className="om-error" role="alert">{error}</p>}

    <section className="om-panel">
      <header><div><small>JOURNAL DES COMMANDES</small><h3>Historique partagé</h3></div><Clock3 size={18}/></header>
      {commands.map(command => <article className="om-task" key={command.id}>
        <div className="om-task-head"><b>Ordre {command.request_id.slice(0, 8)}</b><span className="om-status">{command.task_status || command.status}</span></div>
        <p>{command.command_text}</p>
        <small>{new Date(command.created_at).toLocaleString("fr-FR")} · appareil {command.device_id.slice(0, 12)}</small>
        {command.task_result && <details><summary>Résultat du worker</summary><p>{command.task_result}</p></details>}
        {command.task_error_code && <small className="om-error">Code : {command.task_error_code}</small>}
      </article>)}
      {enrollment && commands.length === 0 && <p className="om-muted">Aucun ordre transmis depuis les deux appareils.</p>}
    </section>

    <section className="om-panel">
      <header><div><small>VALIDATION SÉPARÉE</small><h3>Ordres en attente du pilotage</h3></div>
        <button className="om-button secondary" type="button" onClick={loadCommands} disabled={!enrollment || loading}><RefreshCw size={14}/>{loading ? "Actualisation…" : "Actualiser"}</button>
      </header>
      <p className="om-muted">Une approbation doit provenir de l'autre appareil enrôlé, avec sa propre clé cryptographique. Le même compte OWNER peut être utilisé sur les deux appareils ; sans validation du second appareil, le worker ne peut pas réclamer la mission.</p>
      {pending.map(command => <article className="om-task" key={command.id}>
        <div className="om-task-head"><b>Ordre {command.request_id.slice(0, 8)}</b><span className="om-status pending">Revue pilotage</span></div>
        <p>{command.command_text}</p>
        <small>Appareil demandeur {command.device_id.slice(0, 12)} · {new Date(command.created_at).toLocaleString("fr-FR")}</small>
        <div className="om-task-actions">
          <button type="button" onClick={() => decide(command, "APPROVED")} disabled={busy}><CheckCircle2 size={14}/> Approuver</button>
          <button type="button" onClick={() => decide(command, "REJECTED")} disabled={busy}><XCircle size={14}/> Rejeter</button>
        </div>
      </article>)}
      {enrollment && !loading && pending.length === 0 && <p className="om-muted">Aucun ordre en attente de validation depuis cet appareil.</p>}
      {!enrollment && <p className="om-muted">Enrôle cet appareil pour consulter et approuver les ordres partagés.</p>}
    </section>

    <section className="om-panel">
      <header><div><small>REGISTRE SERVEUR</small><h3>Appareils enrôlés</h3></div><Smartphone size={18}/></header>
      {devices.map(device => <div className="om-device-event" key={device.device_id}>
        <span><b>{LABELS.find(item => item.value === device.canonical_label)?.label || device.canonical_label}</b><small>{device.device_id.slice(0, 12)} · enrôlé le {new Date(device.enrolled_at).toLocaleString("fr-FR")}</small></span>
        {device.revoked_at
          ? <span className="om-status danger">Révoqué</span>
          : <span className="om-task-actions">{device.device_id !== enrollment?.device_id
              ? <button type="button" onClick={() => revokeDevice(device.device_id)} disabled={busy}>Révoquer</button>
              : <span className="om-status active">Cet appareil</span>}</span>}
      </div>)}
      {enrollment && devices.length === 0 && <p className="om-muted">Le registre des appareils est vide ou indisponible.</p>}
    </section>

    <section className="om-panel">
      <header><div><small>JOURNAL APPEND-ONLY</small><h3>Événements récents</h3></div><Clock3 size={18}/></header>
      {events.map(event => <div className="om-device-event" key={event.id}>
        <b>{event.event_type}</b><small>{new Date(event.created_at).toLocaleString("fr-FR")} · {event.actor_device_id ? event.actor_device_id.slice(0, 12) : "serveur"}</small>
      </div>)}
      {enrollment && events.length === 0 && <p className="om-muted">Aucun événement à afficher.</p>}
    </section>
  </div>;
}
