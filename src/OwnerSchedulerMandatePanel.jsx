import React, { useCallback, useEffect, useState } from "react";

function createIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  if (!globalThis.crypto?.getRandomValues) throw new Error("Générateur cryptographique indisponible.");
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}

export default function OwnerSchedulerMandatePanel({ supabase, session }) {
  const [mandates, setMandates] = useState([]);
  const [hours, setHours] = useState(24);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Lecture du mandat OWNER…");
  const [aal2, setAal2] = useState(false);

  const readAal2 = useCallback(async () => {
    const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) throw error;
    const valid = data?.currentLevel === "aal2";
    setAal2(valid);
    return valid;
  }, [supabase]);

  const refresh = useCallback(async () => {
    if (!supabase || !session?.access_token) {
      setMandates([]);
      setAal2(false);
      setMessage("Connexion OWNER requise.");
      return;
    }
    setBusy(true);
    try {
      await readAal2();
      const { data, error } = await supabase.functions.invoke("owner-scheduler-mandate", {
        body: { action: "status" }
      });
      if (error) throw error;
      if (!Array.isArray(data?.mandates)) throw new Error(data?.error || "Réponse du service de mandat invalide.");
      setMandates(data.mandates);
      setMessage("État lu depuis Supabase. Aucun workflow n'est lancé par cette consultation.");
    } catch (error) {
      setMessage(error?.message || "Service de mandat indisponible. Vérifie le déploiement et les droits OWNER.");
    } finally {
      setBusy(false);
    }
  }, [supabase, session?.access_token, readAal2]);

  useEffect(() => { refresh(); }, [refresh]);

  const createMandate = async () => {
    const duration = Number(hours);
    if (!Number.isInteger(duration) || duration < 1 || duration > 720) {
      setMessage("La durée doit être comprise entre 1 et 720 heures.");
      return;
    }
    if (!globalThis.confirm("Confirmer le mandat OWNER+AAL2 ? Il autorise uniquement automation.workflow.run, pour une durée limitée. Aucun paiement, retrait, modification de droits ou déploiement n'est autorisé.")) return;
    setBusy(true);
    try {
      if (!(await readAal2())) throw new Error("Une session OWNER AAL2 récente est obligatoire.");
      const { data, error } = await supabase.functions.invoke("owner-scheduler-mandate", {
        body: { action: "create", expires_in_hours: duration, idempotency_key: createIdempotencyKey() }
      });
      if (error) throw error;
      if (!data?.mandate?.id) throw new Error(data?.error || "Le serveur n'a pas confirmé la création du mandat.");
      setMessage("Mandat créé et confirmé par le serveur. Il expire le " + new Date(data.mandate.expires_at).toLocaleString() + ".");
      await refresh();
    } catch (error) {
      setMessage(error?.message || "Création du mandat refusée.");
    } finally {
      setBusy(false);
    }
  };

  const revokeMandate = async id => {
    if (!globalThis.confirm("Révoquer ce mandat ? Le scheduler refusera les prochaines invocations.")) return;
    setBusy(true);
    try {
      if (!(await readAal2())) throw new Error("Une session OWNER AAL2 récente est obligatoire.");
      const { data, error } = await supabase.functions.invoke("owner-scheduler-mandate", {
        body: { action: "revoke", mandate_id: id }
      });
      if (error) throw error;
      if (data?.mandate?.status !== "REVOKED") throw new Error(data?.error || "La révocation n'a pas été confirmée.");
      setMessage("Mandat révoqué côté serveur.");
      await refresh();
    } catch (error) {
      setMessage(error?.message || "Révocation refusée.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="ai-panel" aria-labelledby="owner-scheduler-mandate-title">
      <div className="ai-panel-title">
        <div>
          <span className="ai-eyebrow">AUTORISATION OWNER EXPLICITE</span>
          <h3 id="owner-scheduler-mandate-title">Mandat du scheduler · AAL2</h3>
          <p>Mandat séparé, limité et révocable. HMAC authentifie l'appel machine, mais ne remplace jamais ton consentement OWNER.</p>
        </div>
        <span className="ai-status-pill">{aal2 ? "SESSION AAL2" : "AAL2 REQUIS"}</span>
      </div>
      <div className="ai-callout"><p>Scope unique : <strong>automation.workflow.run</strong>. Aucun paiement, retrait, portefeuille, changement de rôle, migration ou déploiement.</p></div>
      <div className="ai-workflow-row">
        <label htmlFor="owner-scheduler-mandate-hours">Durée du mandat (heures, maximum 720)</label>
        <input id="owner-scheduler-mandate-hours" type="number" min="1" max="720" step="1" value={hours} onChange={event => setHours(event.target.value)} disabled={busy}/>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button className="ai-save-button" type="button" onClick={createMandate} disabled={busy || !supabase || !session?.access_token}>
          {busy ? "Traitement…" : "Créer le mandat AAL2"}
        </button>
        <button className="ai-icon-button" type="button" onClick={refresh} disabled={busy || !supabase || !session?.access_token}>
          Actualiser
        </button>
      </div>
      <p role="status" aria-live="polite">{message}</p>
      <div className="ai-workflow-list">
        {mandates.length ? mandates.map(mandate => (
          <div className="ai-workflow-row" key={mandate.id}>
            <div className="ai-agent-copy">
              <strong>{mandate.status} · {mandate.scopes?.join(", ") || "Aucun scope"}</strong>
              <small>Expire : {mandate.expires_at ? new Date(mandate.expires_at).toLocaleString() : "Non définie"}</small>
            </div>
            {mandate.status === "ACTIVE" && (
              <button className="ai-danger-button" type="button" onClick={() => revokeMandate(mandate.id)} disabled={busy}>Révoquer</button>
            )}
          </div>
        )) : <p>Aucun mandat enregistré ou service indisponible.</p>}
      </div>
    </section>
  );
}
