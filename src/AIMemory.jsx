import React, { useCallback, useEffect, useState } from "react";
import { BrainCircuit, Plus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { supabase } from "./supabase";

const FALLBACK_AGENTS = [
  ["orchestrator", "Cerveau central"],
  ["assistant", "Assistant personnel"],
  ["research", "Agent Recherche"],
  ["memory", "Agent Mémoire"],
  ["automation", "Agent Automatisation"],
  ["security", "Agent Sécurité"]
];

export default function AIMemory({ onNotice }) {
  const [agent, setAgent] = useState("assistant");
  const [agents, setAgents] = useState(FALLBACK_AGENTS.map(([agent_key, display_name]) => ({ agent_key, display_name })));
  const [agentsLoaded, setAgentsLoaded] = useState(false);
  const [memories, setMemories] = useState([]);
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [type, setType] = useState("fact");
  const [searchQuery, setSearchQuery] = useState("");

  const invoke = useCallback(async (action, payload = {}) => {
    const { data, error: invokeError } = await supabase.functions.invoke("ai-memory", {
      body: { action, agent_key: agent, ...payload }
    });
    if (invokeError) throw invokeError;
    if (data?.error) throw new Error(data.error);
    return data;
  }, [agent]);

  useEffect(() => {
    let active = true;
    const loadAgents = async () => {
      try {
        const { data, error: invokeError } = await supabase.functions.invoke("ai-memory", {
          body: { action: "agents", agent_key: "assistant" }
        });
        if (invokeError) throw invokeError;
        if (data?.error) throw new Error(data.error);
        const roster = Array.isArray(data?.agents) ? data.agents : [];
        if (active && roster.length) {
          setAgents(roster);
          setAgent(current => roster.some(item => item.agent_key === current) ? current : roster[0].agent_key);
        }
      } catch (err) {
        if (active) setError(err?.message || "Liste des agents indisponible.");
      } finally {
        if (active) setAgentsLoaded(true);
      }
    };
    loadAgents();
    return () => { active = false; };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const health = await invoke("status");
      setStatus(health);
      if (!health?.configured) { setMemories([]); return; }
      const index = await invoke("list", { limit: 20 });
      setMemories(Array.isArray(index.memories) ? index.memories : []);
    } catch (err) {
      setStatus(null);
      setError(err?.message || "Mémoire IA indisponible.");
    } finally { setLoading(false); }
  }, [invoke]);

  useEffect(() => { if (agentsLoaded) refresh(); }, [agentsLoaded, refresh]);

  const search = async event => {
    event.preventDefault();
    if (searchQuery.trim().length < 2) { await refresh(); return; }
    setLoading(true); setError("");
    try {
      const result = await invoke("search", { query: searchQuery, limit: 20 });
      setMemories(Array.isArray(result.memories) ? result.memories : []);
    } catch (err) { setError(err?.message || "Recherche mémoire impossible."); }
    finally { setLoading(false); }
  };

  const save = async event => {
    event.preventDefault();
    if (!title.trim() || !content.trim() || busy) return;
    setBusy(true); setError("");
    try {
      await invoke("remember", {
        title, content, memory_type: type,
        summary: "", scope: "PRIVATE"
      });
      setTitle(""); setContent("");
      await refresh();
      onNotice?.("Souvenir enregistré dans Blomp pour cet agent.");
    } catch (err) { setError(err?.message || "Enregistrement impossible."); }
    finally { setBusy(false); }
  };

  const remove = async item => {
    if (!window.confirm(`Supprimer définitivement « ${item.title} » de la mémoire de cet agent ?`)) return;
    setBusy(true); setError("");
    try {
      await invoke("delete", { id: item.id, owner_approved: true });
      await refresh();
      onNotice?.("Souvenir supprimé de Blomp.");
    } catch (err) { setError(err?.message || "Suppression impossible."); }
    finally { setBusy(false); }
  };

  const currentAgent = agents.find(item => item.agent_key === agent);

  return <section className="ai-memory-workspace">
    <div className="ai-panel">
      <div className="ai-panel-title">
        <div><h3><BrainCircuit size={18}/> Mémoire persistante Blomp</h3><p>Souvenirs privés par agent et assistant dédié. Les contenus sont stockés dans Blomp ; Supabase conserve uniquement l’index.</p></div>
        <button className="ai-icon-button" onClick={refresh} disabled={loading}><RefreshCw size={16}/></button>
      </div>
      <label>Agent concerné
        <select value={agent} onChange={event => setAgent(event.target.value)}>
          {agents.map(item => <option key={item.agent_key} value={item.agent_key}>{item.display_name || item.agent_key}</option>)}
        </select>
      </label>
      {currentAgent?.supervisor_key && <small>Supervision : {currentAgent.supervisor_key}{currentAgent.assistant_of ? ` · Assistant de ${currentAgent.assistant_of}` : ""}</small>}
      <div className="ai-memory-status">
        <span className={status?.configured ? "ai-state-on" : "ai-state-off"}>{status?.configured ? "Blomp configuré" : "Compte Blomp à affecter à IA_MEMORY"}</span>
        <span>{status?.writes_enabled ? "Écritures autorisées" : "Écritures verrouillées côté serveur"}</span>
        <span>MFA AAL2 requise</span>
      </div>
      {error && <p className="ai-memory-error" role="alert">{error}</p>}
      <form className="ai-memory-form" onSubmit={save}>
        <h4>Ajouter un souvenir</h4>
        <label>Type
          <select value={type} onChange={event => setType(event.target.value)}>
            <option value="fact">Fait</option>
            <option value="preference">Préférence</option>
            <option value="decision">Décision</option>
            <option value="knowledge">Connaissance</option>
            <option value="instruction">Instruction</option>
          </select>
        </label>
        <label>Titre<input value={title} onChange={event => setTitle(event.target.value)} maxLength={180} placeholder="Ex. Décision d’architecture"/></label>
        <label>Contenu<textarea value={content} onChange={event => setContent(event.target.value)} maxLength={8000} rows={4} placeholder="Écris ici le souvenir à conserver…"/></label>
        <button className="ai-save-button" type="submit" disabled={busy || !title.trim() || !content.trim() || !status?.writes_enabled}>
          <Plus size={15}/>{busy ? "Enregistrement…" : "Enregistrer dans Blomp"}
        </button>
        {!status?.writes_enabled && <small>La mémoire reste en lecture seule tant que les comptes, les six espaces et le test aller-retour ne sont pas validés dans Memory Cloud.</small>}
      </form>
    </div>
    <div className="ai-panel">
      <div className="ai-panel-title">
        <div><h3>Souvenirs de {currentAgent?.display_name || agent}</h3><p>{memories.length} élément(s) indexé(s) · affichage limité aux espaces autorisés</p></div>
        <ShieldCheck size={19}/>
      </div>
      <form className="ai-memory-search" onSubmit={search}>
        <label>Rechercher dans les souvenirs privés
          <input value={searchQuery} onChange={event => setSearchQuery(event.target.value)} maxLength={100} placeholder="Titre ou résumé…" />
        </label>
        <button type="submit" disabled={loading || searchQuery.trim().length < 2}>Rechercher</button>
      </form>
      {loading ? <p>Chargement de la mémoire…</p> : memories.length ? memories.map(item =>
        <article className="ai-memory-item" key={item.id}>
          <div><strong>{item.title}</strong><small>{item.memory_type} · {item.scope} · {new Date(item.updated_at || item.created_at).toLocaleString("fr-FR")}</small><p>{item.content || item.summary}</p></div>
          <button className="ai-icon-button" onClick={() => remove(item)} disabled={busy || !status?.writes_enabled} aria-label="Supprimer le souvenir"><Trash2 size={16}/></button>
        </article>
      ) : <p className="ai-memory-empty">Aucun souvenir retrouvé pour cet agent.</p>}
    </div>
  </section>;
}
