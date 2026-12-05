import React, { useCallback, useEffect, useState } from "react";
import { BrainCircuit, Plus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { supabase } from "./supabase";

const AGENTS = [
  ["orchestrator","Cerveau central"],["assistant","Assistant personnel"],["research","Agent Recherche"],
  ["memory","Agent Mémoire"],["automation","Agent Automatisation"],["security","Agent Sécurité"]
];

export default function AIMemory({ onNotice }) {
  const [agent,setAgent]=useState("assistant");
  const [memories,setMemories]=useState([]);
  const [status,setStatus]=useState(null);
  const [loading,setLoading]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [title,setTitle]=useState("");
  const [content,setContent]=useState("");
  const [type,setType]=useState("fact");

  const invoke=useCallback(async(action,payload={})=>{
    const {data,error:invokeError}=await supabase.functions.invoke("ai-memory",{body:{action,agent_key:agent,...payload}});
    if(invokeError) throw invokeError;
    if(data?.error) throw new Error(data.error);
    return data;
  },[agent]);

  const refresh=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const health=await invoke("status");
      setStatus(health);
      if(!health?.configured){setMemories([]);return;}
      const index=await invoke("list",{limit:20});
      setMemories(Array.isArray(index.memories)?index.memories:[]);
    }catch(err){setStatus(null);setError(err?.message||"Mémoire IA indisponible.");}
    finally{setLoading(false);}
  },[invoke]);

  useEffect(()=>{refresh();},[refresh]);

  const save=async event=>{
    event.preventDefault();
    if(!title.trim()||!content.trim()||busy)return;
    setBusy(true);setError("");
    try{
      await invoke("remember",{title,content,memory_type:type,summary:content.slice(0,240),scope:"PRIVATE"});
      setTitle("");setContent("");await refresh();onNotice?.("Souvenir enregistré dans Blomp pour cet agent.");
    }catch(err){setError(err?.message||"Enregistrement impossible.");}
    finally{setBusy(false);}
  };

  const remove=async item=>{
    if(!window.confirm(`Supprimer définitivement « ${item.title} » de la mémoire de cet agent ?`))return;
    setBusy(true);setError("");
    try{await invoke("delete",{id:item.id,owner_approved:true});await refresh();onNotice?.("Souvenir supprimé de Blomp.");}
    catch(err){setError(err?.message||"Suppression impossible.");}
    finally{setBusy(false);}
  };

  return <section className="ai-memory-workspace">
    <div className="ai-panel">
      <div className="ai-panel-title"><div><h3><BrainCircuit size={18}/> Mémoire persistante Blomp</h3><p>Souvenirs privés par agent. Les contenus sont stockés dans Blomp ; Supabase conserve uniquement l’index.</p></div><button className="ai-icon-button" onClick={refresh} disabled={loading}><RefreshCw size={16}/></button></div>
      <label>Agent concerné<select value={agent} onChange={e=>setAgent(e.target.value)}>{AGENTS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <div className="ai-memory-status"><span className={status?.configured?"ai-state-on":"ai-state-off"}>{status?.configured?"Blomp configuré":"Connexion non vérifiée"}</span><span>{status?.writes_enabled?"Écritures autorisées":"Écritures verrouillées côté serveur"}</span><span>MFA AAL2 requise</span></div>
      {error&&<p className="ai-memory-error" role="alert">{error}</p>}
      <form className="ai-memory-form" onSubmit={save}>
        <h4>Ajouter un souvenir</h4>
        <label>Type<select value={type} onChange={e=>setType(e.target.value)}><option value="fact">Fait</option><option value="preference">Préférence</option><option value="decision">Décision</option><option value="knowledge">Connaissance</option><option value="instruction">Instruction</option></select></label>
        <label>Titre<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={180} placeholder="Ex. Préférence de réponse"/></label>
        <label>Contenu<textarea value={content} onChange={e=>setContent(e.target.value)} maxLength={8000} rows={4} placeholder="Écris ici le souvenir à conserver…"/></label>
        <button className="ai-save-button" type="submit" disabled={busy||!title.trim()||!content.trim()||!status?.writes_enabled}><Plus size={15}/>{busy?"Enregistrement…":"Enregistrer dans Blomp"}</button>
        {!status?.writes_enabled&&<small>La mémoire reste en lecture seule tant que Blomp et le test aller-retour n’ont pas été validés par l’administrateur.</small>}
      </form>
    </div>
    <div className="ai-panel">
      <div className="ai-panel-title"><div><h3>Souvenirs de {AGENTS.find(x=>x[0]===agent)?.[1]}</h3><p>{memories.length} élément(s) indexé(s) · affichage limité aux espaces autorisés</p></div><ShieldCheck size={19}/></div>
      {loading?<p>Chargement de la mémoire…</p>:memories.length?memories.map(item=><article className="ai-memory-item" key={item.id}><div><strong>{item.title}</strong><small>{item.memory_type} · {item.scope} · {new Date(item.updated_at||item.created_at).toLocaleString("fr-FR")}</small><p>{item.content||item.summary}</p></div><button className="ai-icon-button" onClick={()=>remove(item)} disabled={busy||!status?.writes_enabled} aria-label="Supprimer le souvenir"><Trash2 size={16}/></button></article>):<p className="ai-memory-empty">Aucun souvenir retrouvé pour cet agent.</p>}
    </div>
  </section>;
}
