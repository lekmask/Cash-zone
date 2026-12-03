import React, { useCallback, useEffect, useState } from "react";
import { Activity, CheckCircle2, CircleAlert, RefreshCw, ShieldCheck, Database, Cloud } from "lucide-react";
import { supabase, supabaseConfigured } from "./supabase";

const initial = { loading: true, session: false, memory: null, checkedAt: null, error: "" };

export default function AIOperations() {
  const [health, setHealth] = useState(initial);

  const refresh = useCallback(async () => {
    setHealth(current => ({ ...current, loading: true, error: "" }));
    const checkedAt = new Date().toLocaleString("fr-FR");
    try {
      if (!supabaseConfigured || !supabase) {
        setHealth({ loading: false, session: false, memory: null, checkedAt, error: "Supabase n'est pas configuré dans cette version publiée." });
        return;
      }
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const session = Boolean(sessionData?.session?.access_token);
      if (!session) {
        setHealth({ loading: false, session: false, memory: null, checkedAt, error: "Aucune session active. Connecte-toi avec ton compte OWNER." });
        return;
      }
      const { data, error } = await supabase.functions.invoke("ai-memory", {
        body: { action: "status", agent_key: "assistant" }
      });
      if (error) {
        setHealth({ loading: false, session: true, memory: null, checkedAt, error: error.message || "Le service mémoire n'a pas répondu." });
        return;
      }
      if (data?.error) {
        setHealth({ loading: false, session: true, memory: null, checkedAt, error: data.error });
        return;
      }
      setHealth({ loading: false, session: true, memory: data, checkedAt, error: "" });
    } catch (error) {
      setHealth({ loading: false, session: false, memory: null, checkedAt, error: error?.message || "Diagnostic impossible." });
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const items = [
    { title: "Configuration Supabase", ok: Boolean(supabaseConfigured), detail: supabaseConfigured ? "URL et clé publique détectées dans l'application" : "Variables VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY absentes", icon: Database },
    { title: "Session utilisateur", ok: health.session, detail: health.session ? "Session active dans cette application" : "Connexion OWNER requise", icon: ShieldCheck },
    { title: "Stockage Blomp", ok: Boolean(health.memory?.configured), detail: health.memory?.configured ? "Identifiants serveur détectés" : health.memory ? "Non configuré : ajoute les secrets Blomp côté serveur" : "En attente de réponse du service mémoire", icon: Cloud },
    { title: "Écritures mémoire", ok: Boolean(health.memory?.writes_enabled), detail: health.memory?.writes_enabled ? "Écritures autorisées côté serveur" : "Verrouillées tant que la configuration et les tests ne sont pas validés", icon: CheckCircle2 }
  ];

  return <section className="ai-operations">
    <div className="ai-panel">
      <div className="ai-panel-title">
        <div><h3><Activity size={18}/> Diagnostic réel des services</h3><p>Vérifications en lecture seule. Aucun secret n'est affiché et aucun réglage n'est modifié.</p></div>
        <button className="ai-icon-button" onClick={refresh} disabled={health.loading} aria-label="Actualiser le diagnostic"><RefreshCw size={16}/></button>
      </div>
      <div className="ai-integration-grid">
        {items.map(item => {
          const Icon = item.icon;
          return <article className="ai-integration-card" key={item.title}>
            <Icon size={21}/>
            <strong>{item.title}</strong>
            <p>{item.detail}</p>
            <small>{item.ok ? "ÉTAT CONFIRMÉ" : "À CONFIGURER / VÉRIFIER"}</small>
          </article>;
        })}
      </div>
      {health.error && <div className="ai-callout"><CircleAlert size={18}/><p>{health.error}</p></div>}
      <p className="ai-muted">Dernière vérification : {health.checkedAt || "en cours"} · {health.loading ? "Diagnostic en cours…" : "Diagnostic terminé"}</p>
    </div>
    <div className="ai-panel">
      <h3>Ce que ce diagnostic ne prétend pas faire</h3>
      <ul>
        <li>Il ne confirme pas que les agents IA exécutent des tâches en arrière-plan.</li>
        <li>Il ne teste pas un upload ou une restauration Blomp ; ces tests nécessitent une configuration active et des écritures autorisées.</li>
        <li>Il ne déverrouille aucun fournisseur payant et ne modifie aucun secret.</li>
      </ul>
    </div>
  </section>;
}
