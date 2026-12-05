import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Archive, Cloud, Download, File, LockKeyhole, RefreshCw, ShieldCheck, Trash2, Upload } from "lucide-react";
import { supabase } from "./supabase";
import "./memory-cloud.css";

const formatBytes = value => {
  const bytes = Number(value || 0);
  if (!bytes) return "0 o";
  const units = ["o", "Ko", "Mo", "Go", "To"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / (1024 ** index)).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ${units[index]}`;
};
const formatDate = value => value ? new Date(value).toLocaleString("fr-FR") : "—";

export default function MemoryCloud({ onNotice }) {
  const [status, setStatus] = useState(null);
  const [objects, setObjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [file, setFile] = useState(null);
  const [space, setSpace] = useState("SHARED");
  const [search, setSearch] = useState("");
  const [online, setOnline] = useState(typeof navigator !== "undefined" && navigator.onLine);
  const [cloudReachable, setCloudReachable] = useState(false);
  const [blompAccounts, setBlompAccounts] = useState([]);
  const [blompRoutes, setBlompRoutes] = useState([]);
  const [blompNamespaces, setBlompNamespaces] = useState([]);
  const [routeNamespace, setRouteNamespace] = useState("DATA_ARCHIVES");
  const [routeAccountId, setRouteAccountId] = useState("");
  const [writesEnabled, setWritesEnabled] = useState(false);
  const [aiMemoryWritesEnabled, setAiMemoryWritesEnabled] = useState(false);
  const [conversationArchiveBusy, setConversationArchiveBusy] = useState(false);
  const [blompRoutes, setBlompRoutes] = useState([]);
  const [blompNamespaces, setBlompNamespaces] = useState([]);
  const [blompSettings, setBlompSettings] = useState({ writes_enabled: false, ai_memory_writes_enabled: false });
  const [routeForm, setRouteForm] = useState({ namespace: "", accountId: "" });
  const [writesEnabled, setWritesEnabled] = useState(false);
  const [aiWritesEnabled, setAiWritesEnabled] = useState(false);
  const [accountForm, setAccountForm] = useState({ label: "", bucket: "", accessKeyId: "", secretAccessKey: "" });

  const invoke = useCallback(async (action, payload = {}) => {
    const { data, error: invokeError } = await supabase.functions.invoke("memory-cloud", { body: { action, ...payload } });
    if (invokeError) throw invokeError;
    if (data?.error) throw new Error(data.error);
    return data;
  }, []);

  const manageBlomp = useCallback(async (action, payload = {}) => {
    const { data, error: invokeError } = await supabase.functions.invoke("blomp-account-manager", { body: { action, ...payload } });
    if (invokeError) throw invokeError;
    if (data?.error) throw new Error(data.error);
    return data;
  }, []);

  const refresh = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setOnline(false);
      setCloudReachable(false);
      setLoading(false);
      setError("Téléphone hors ligne : la clé USB cloud est inaccessible jusqu’à la reconnexion.");
      return;
    }
    setOnline(true);
    setLoading(true);
    setError("");
    try {
      const [health, inventory, manager] = await Promise.all([invoke("status"), invoke("list"), manageBlomp("list")]);
      setStatus(health);
      setObjects(Array.isArray(inventory.objects) ? inventory.objects : []);
      setBlompAccounts(Array.isArray(manager.accounts) ? manager.accounts : []);
      setBlompRoutes(Array.isArray(manager.routes) ? manager.routes : []);
      setBlompNamespaces(Array.isArray(manager.namespaces) ? manager.namespaces : []);
      setWritesEnabled(manager.settings?.writes_enabled === true);
      setAiMemoryWritesEnabled(manager.settings?.ai_memory_writes_enabled === true);
      setBlompRoutes(Array.isArray(manager.routes) ? manager.routes : []);
      setBlompNamespaces(Array.isArray(manager.namespaces) ? manager.namespaces : []);
      setBlompSettings(manager.settings || { writes_enabled: false, ai_memory_writes_enabled: false });
      setWritesEnabled(manager.settings?.writes_enabled === true);
      setAiWritesEnabled(manager.settings?.ai_memory_writes_enabled === true);
      setRouteForm(current => ({ namespace: current.namespace || manager.namespaces?.[0] || "", accountId: current.accountId || manager.accounts?.find(account => account.status === "ACTIVE" && account.roundtrip_verified_at)?.id || "" }));
      setCloudReachable(true);
    } catch (err) {
      setCloudReachable(false);
      setError(err?.message || "Le service Memory Cloud est indisponible.");
    } finally {
      setLoading(false);
    }
  }, [invoke, manageBlomp]);

  useEffect(() => {
    const handleOnline = () => { setOnline(true); refresh(); };
    const handleOffline = () => { setOnline(false); setCloudReachable(false); setError("Téléphone hors ligne : aucune copie locale n’est utilisée. Reconnecte-toi pour retrouver la mémoire partagée."); };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    refresh();
    const syncTimer = window.setInterval(() => {
      if (navigator.onLine) refresh();
    }, 20000);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.clearInterval(syncTimer);
    };
  }, [refresh]);

  const uploadFile = async event => {
    event.preventDefault();
    if (!file || busy) return;
    if (!navigator.onLine) { setOnline(false); setError("Connexion Internet requise pour écrire sur la clé USB cloud."); return; }
    if (file.size > 4 * 1024 * 1024) {
      setError("Le fichier dépasse la limite provisoire de 4 Mio.");
      return;
    }
    setBusy(true); setError("");
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user?.id) throw new Error("Session OWNER introuvable. Reconnecte-toi.");
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "archive";
      const key = `${space.toLowerCase()}/${user.id}/${crypto.randomUUID()}-${safeName}`;
      const namespaceBySpace = { OWNER: "OWNER", IA_ASSISTANT: "IA_MEMORY", IA_AGENT: "AGENTS_IA", SHARED: "DATA_ARCHIVES" };
      const namespace = namespaceBySpace[space];
      if (!namespace) throw new Error("Espace mémoire non pris en charge.");
      const form = new FormData();
      form.append("action", "upload");
      form.append("key", key);
      form.append("space", space);
      form.append("namespace", namespace);
      form.append("label", file.name);
      form.append("file", file, safeName);
      const { error: uploadError } = await supabase.functions.invoke("memory-cloud", { body: form });
      if (uploadError) throw uploadError;
      setFile(null);
      event.currentTarget.reset();
      onNotice?.("Fichier transféré vers le stockage Blomp.");
      await refresh();
    } catch (err) {
      setError(err?.message || "Le transfert a échoué.");
    } finally { setBusy(false); }
  };

  const downloadObject = async object => {
    if (!navigator.onLine) { setOnline(false); setError("Connexion Internet requise pour lire la clé USB cloud."); return; }
    try {
      const { data, error: downloadError } = await supabase.functions.invoke("memory-cloud", { body: { action: "download", key: object.object_key } });
      if (downloadError) throw downloadError;
      if (!(data instanceof Blob)) throw new Error("Le serveur n'a pas renvoyé un fichier lisible.");
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = String(object.label || "archive").replace(/[^A-Za-z0-9._-]/g, "_");
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) { setError(err?.message || "Téléchargement impossible."); }
  };

  const deleteObject = async object => {
    if (!navigator.onLine) { setOnline(false); setError("Connexion Internet requise pour modifier la clé USB cloud."); return; }
    if (!window.confirm(`Supprimer définitivement « ${object.label || object.object_key} » du stockage Blomp ?`)) return;
    setBusy(true); setError("");
    try {
      await invoke("delete", { key: object.object_key });
      await refresh();
      onNotice?.("Fichier supprimé du stockage Blomp.");
    } catch (err) { setError(err?.message || "Suppression impossible."); }
    finally { setBusy(false); }
  };

  const visibleObjects = useMemo(() => objects.filter(item => {
    const matchesSpace = filter === "all" || item.space === filter;
    const matchesSearch = !search || `${item.label} ${item.object_key}`.toLowerCase().includes(search.toLowerCase());
    return matchesSpace && matchesSearch;
  }), [objects, filter, search]);

  return <section className="page-section memory-cloud-page">
    <div className="page-heading">
      <p className="eyebrow">ESPACE OWNER · INFRASTRUCTURE IA</p>
      <h1>Memory Cloud</h1>
      <p>Une seule mémoire cloud commune aux deux téléphones. Les fichiers restent sur Blomp : aucun miroir local indépendant n’est créé.</p>
    </div>

    <div className={`mc-sync-status ${online && cloudReachable ? "is-connected" : "is-disconnected"}`} role="status">
      <span className="mc-sync-dot" />
      <div><strong>{online && cloudReachable ? "CLÉ USB CLOUD CONNECTÉE" : online ? "CLOUD NON JOIGNABLE" : "TÉLÉPHONE HORS LIGNE"}</strong>
      <small>iPhone SE ↔ iPhone 13 · synchronisation automatique toutes les 20 secondes quand le cloud est joignable</small></div>
      <button className="secondary-button" type="button" onClick={refresh} disabled={loading || !online}><RefreshCw size={15}/> Synchroniser</button>
    </div>

    <div className="mc-provider-grid">
      <article className="mc-provider-card">
        <div className="mc-provider-icon"><Cloud size={22}/></div>
        <div><small>MÊME ESPACE SUR LES DEUX TÉLÉPHONES</small><h2>Blomp · clé USB cloud</h2><p>{status?.blomp?.configured ? status.blomp.bucket : "Identifiants serveur requis"}</p></div>
        <span className={status?.blomp?.configured && status?.uploads_enabled ? "mc-status good" : "mc-status pending"}>{status?.uploads_enabled ? "ACTIF" : "DÉSACTIVÉ"}</span>
      </article>
      <article className="mc-provider-card">
        <div className="mc-provider-icon"><ShieldCheck size={22}/></div>
        <div><small>COMPTES & INDEX</small><h2>Supabase</h2><p>Compte OWNER commun, droits et index</p></div>
        <span className="mc-status good">ACTIF</span>
      </article>
    </div>

    <article className="mc-panel">
      <div className="mc-panel-heading"><div><span className="eyebrow">01 · CONNEXION S3</span><h2>Paramètres Blomp</h2></div><button className="secondary-button" type="button" onClick={refresh} disabled={loading}><RefreshCw size={15}/> Actualiser</button></div>
      <div className="mc-config-grid">
        <div><small>ENDPOINT</small><code>https://storage.blomp.com</code></div>
        <div><small>RÉGION</small><code>us-east-1</code></div>
        <div><small>BUCKET</small><code>{status?.blomp?.bucket || "Non configuré"}</code></div>
        <div><small>ADRESSAGE</small><code>Path-style</code></div>
      </div>
      <p className="mc-security-note"><LockKeyhole size={16}/> Ajoute AI_BLOMP_ACCESS_KEY_ID et AI_BLOMP_SECRET_ACCESS_KEY dans les secrets Supabase Edge Functions. Ne les colle jamais dans cette page, le chat ou GitHub.</p>
    </article>

    <article className="mc-panel">
      <div className="mc-panel-heading"><div><span className="eyebrow">01 BIS · STOCKAGE EXTENSIBLE</span><h2>Comptes Blomp</h2></div><span className="mc-count">{blompAccounts.length} compte(s)</span></div>
      <p>Identifiants transmis à la fonction sécurisée OWNER+AAL2, jamais réaffichés.</p>
      <form className="mc-upload-form" onSubmit={async event => {
        event.preventDefault(); if (busy) return; setBusy(true); setError("");
        try {
          await manageBlomp("add", accountForm);
          setAccountForm({ label: "", bucket: "", accessKeyId: "", secretAccessKey: "" });
          onNotice?.("Compte ajouté au coffre chiffré. Lance les tests avant toute écriture.");
          await refresh();
        } catch (err) { setError(err?.message || "Ajout du compte impossible."); }
        finally { setBusy(false); }
      }}>
        <label>Nom du compte</label><input required maxLength={60} value={accountForm.label} onChange={e=>setAccountForm(v=>({...v,label:e.target.value}))} placeholder="Blomp principal"/>
        <label>Bucket</label><input required maxLength={63} value={accountForm.bucket} onChange={e=>setAccountForm(v=>({...v,bucket:e.target.value}))}/>
        <label>Access Key ID</label><input required autoComplete="off" value={accountForm.accessKeyId} onChange={e=>setAccountForm(v=>({...v,accessKeyId:e.target.value}))}/>
        <label>Secret Access Key</label><input required type="password" autoComplete="new-password" value={accountForm.secretAccessKey} onChange={e=>setAccountForm(v=>({...v,secretAccessKey:e.target.value}))}/>
        <small>Ne colle jamais ces identifiants dans le chat. Utilise uniquement cette interface sécurisée lorsque tu seras connecté OWNER avec AAL2.</small>
        <button type="submit" className="primary-button" disabled={busy || !online || !cloudReachable}>Ajouter le compte Blomp</button>
      </form>
      <div className="mc-object-list">
        {blompAccounts.map(account=><article className="mc-object" key={account.id}>
          <div className="mc-object-info"><strong>{account.label} · {account.bucket}</strong><small>{account.status} · connexion {formatDate(account.last_verified_at)} · aller-retour {formatDate(account.roundtrip_verified_at)}</small></div>
          <button type="button" className="secondary-button" disabled={busy || !online} onClick={async()=>{setBusy(true);setError("");try{await manageBlomp("test",{accountId:account.id});await refresh();}catch(e){setError(e?.message||"Test de connexion impossible.");}finally{setBusy(false);}}}>Tester</button>
          <button type="button" className="secondary-button" disabled={busy || !online} onClick={async()=>{setBusy(true);setError("");try{await manageBlomp("verify-roundtrip",{accountId:account.id});await refresh();}catch(e){setError(e?.message||"Test aller-retour impossible.");}finally{setBusy(false);}}}>Test complet</button>
          <button type="button" className="secondary-button" disabled={busy || !online || account.status==="DISABLED"} onClick={async()=>{if(!window.confirm("Désactiver ce compte sans supprimer ses fichiers ?"))return;setBusy(true);try{await manageBlomp("disable",{accountId:account.id});await refresh();}catch(e){setError(e?.message||"Désactivation impossible.");}finally{setBusy(false);}}}>Désactiver</button>
        </article>)}
        {!blompAccounts.length && <p className="mc-empty">Aucun compte Blomp enregistré.</p>}
      </div>
      <div className="mc-panel-heading"><div><span className="eyebrow">RÉPARTITION DES ESPACES</span><h3>Routage multi-comptes</h3></div></div>
      <div className="mc-config-grid">
        <label><small>ESPACE MÉMOIRE</small><select value={routeNamespace} onChange={event=>setRouteNamespace(event.target.value)}>{blompNamespaces.map(namespace=><option key={namespace} value={namespace}>{namespace}</option>)}</select></label>
        <label><small>COMPTE BLOMP ACTIF ET TESTÉ</small><select value={routeAccountId} onChange={event=>setRouteAccountId(event.target.value)}><option value="">Choisir un compte</option>{blompAccounts.filter(account=>account.status==="ACTIVE"&&account.roundtrip_verified_at).map(account=><option key={account.id} value={account.id}>{account.label} · {account.bucket}</option>)}</select></label>
      </div>
      <button type="button" className="secondary-button" disabled={busy||!online||!routeAccountId||!routeNamespace} onClick={async()=>{setBusy(true);setError("");try{await manageBlomp("set-route",{namespace:routeNamespace,accountId:routeAccountId});onNotice?.("Routage enregistré. Les écritures restent désactivées jusqu’à revalidation.");await refresh();}catch(err){setError(err?.message||"Impossible d’affecter cet espace.");}finally{setBusy(false);}}}>Affecter le compte à cet espace</button>
      <div className="mc-object-list">
        {blompRoutes.map(route=><div className="mc-object" key={route.namespace}><div className="mc-object-info"><strong>{route.namespace}</strong><small>{blompAccounts.find(account=>account.id===route.storage_account_id)?.label||"Compte indisponible"} · {route.is_primary?"Principal":"Secondaire"}</small></div></div>)}
        {!blompRoutes.length&&<p className="mc-empty">Aucun routage configuré.</p>}
      </div>
      <div className="mc-panel-heading"><div><span className="eyebrow">POLITIQUE DE STOCKAGE</span><h3>Autorisation des écritures</h3></div></div>
      <label><input type="checkbox" checked={writesEnabled} onChange={event=>setWritesEnabled(event.target.checked)}/> Autoriser les écritures Blomp</label>
      <label><input type="checkbox" checked={aiMemoryWritesEnabled} onChange={event=>setAiMemoryWritesEnabled(event.target.checked)}/> Autoriser les archives mémoire IA</label>
      <button type="button" className="primary-button" disabled={busy||!online} onClick={async()=>{if(!window.confirm("Enregistrer cette politique ? Le serveur vérifiera tous les routages et tests chiffrés obligatoires."))return;setBusy(true);setError("");try{await manageBlomp("set-writes",{writesEnabled,aiMemoryWritesEnabled});onNotice?.("Politique de stockage enregistrée.");await refresh();}catch(err){setError(err?.message||"Politique refusée par les contrôles de sécurité.");await refresh();}finally{setBusy(false);}}}>Enregistrer la politique</button>
      <small>Le serveur refuse l’activation si un espace obligatoire n’a pas de compte actif avec test chiffré aller-retour réussi. Désactiver un compte supprime ses routages et coupe les écritures sans supprimer ses fichiers.</small>
    </article>
    <article className="mc-panel">
      <div className="mc-panel-heading"><div><span className="eyebrow">02 · JOURNAL PARTAGÉ</span><h2>Conversation du contremaître</h2></div><Archive size={20}/></div>
      <p>L’historique actif reste dans Supabase et se synchronise entre les appareils connectés au même compte OWNER. Une copie chiffrée peut être archivée dans Blomp via l’espace DATA_ARCHIVES.</p>
      <button type="button" className="primary-button" disabled={conversationArchiveBusy||!online||!cloudReachable} onClick={async()=>{setConversationArchiveBusy(true);setError("");try{const {data:conversationId,error:conversationError}=await supabase.rpc("get_or_create_assistant_conversation",{p_scope:"foreman"});if(conversationError||!conversationId)throw conversationError||new Error("Conversation OWNER indisponible.");const {data,error:archiveError}=await supabase.functions.invoke("conversation-archive-guarded",{body:{conversation_id:conversationId}});if(archiveError)throw archiveError;if(data?.error)throw new Error(data.error);onNotice?.("Conversation archivée et chiffrée sur Blomp ("+data.message_count+" messages).");await refresh();}catch(err){setError(err?.message||"Archivage impossible. Vérifie le routage DATA_ARCHIVES et la session OWNER AAL2.");}finally{setConversationArchiveBusy(false);}}}>{conversationArchiveBusy?"Archivage en cours…":"Archiver la conversation OWNER sur Blomp"}</button>
      <small>Cette action crée une copie chiffrée append-only. Elle ne supprime ni ne remplace l’historique Supabase.</small>
    </article>
    <article className="mc-panel">
      <div className="mc-panel-heading"><div><span className="eyebrow">02 · ARCHIVES</span><h2>Transférer un fichier</h2></div><Upload size={20}/></div>
      <form className="mc-upload-form" onSubmit={uploadFile}>
        <label htmlFor="mc-space">Espace mémoire partagé entre les deux téléphones</label>
        <select id="mc-space" value={space} onChange={event => setSpace(event.target.value)}><option value="OWNER">OWNER</option><option value="IA_ASSISTANT">IA Assistant</option><option value="IA_AGENT">IA Agent</option><option value="SHARED">Partagé</option></select>
        <label htmlFor="mc-file">Fichier à archiver</label>
        <input id="mc-file" type="file" onChange={event => { setFile(event.target.files?.[0] || null); setError(""); }} />
        <small>Par défaut : PARTAGÉ. Les deux iPhone doivent être connectés au même compte CASH ZONE OWNER avec authentification AAL2. Les données restent dans le cloud et ne sont pas accessibles hors connexion.</small>
        <button type="submit" className="primary-button" disabled={!file || busy || !online || !cloudReachable || !status?.blomp?.configured || !status?.uploads_enabled}>{busy ? "Transfert en cours…" : "Envoyer vers Blomp"}</button>
        {!status?.uploads_enabled && <small>Transferts désactivés : validation des quotas gratuits, de la taille réellement imposée par S3 et de la restauration encore requise.</small>}
      </form>

      <div className="mc-panel-heading"><div><span className="eyebrow">01 TER · ROUTAGE & AUTORISATIONS</span><h2>Répartition des espaces</h2></div></div>
      <p>Chaque espace est affecté à un compte Blomp vérifié. Toute modification désactive automatiquement les écritures jusqu'à revalidation côté serveur.</p>
      <div className="mc-config-grid">
        <div><small>ESPACE MÉMOIRE</small><select value={routeForm.namespace} onChange={event=>setRouteForm(v=>({...v,namespace:event.target.value}))}><option value="">Choisir un espace</option>{blompNamespaces.map(namespace=><option key={namespace} value={namespace}>{namespace}</option>)}</select></div>
        <div><small>COMPTE BL0MP VÉRIFIÉ</small><select value={routeForm.accountId} onChange={event=>setRouteForm(v=>({...v,accountId:event.target.value}))}><option value="">Choisir un compte</option>{blompAccounts.filter(account=>account.status==="ACTIVE" && account.roundtrip_verified_at).map(account=><option key={account.id} value={account.id}>{account.label} · {account.bucket}</option>)}</select></div>
      </div>
      <button type="button" className="secondary-button" disabled={busy || !online || !routeForm.namespace || !routeForm.accountId} onClick={async()=>{setBusy(true);setError("");try{await manageBlomp("set-route",{namespace:routeForm.namespace,accountId:routeForm.accountId});onNotice?.("Routage enregistré. Les écritures restent désactivées jusqu'à revalidation.");await refresh();}catch(e){setError(e?.message||"Routage impossible.");}finally{setBusy(false);}}}>Affecter l'espace au compte</button>
      <div className="mc-object-list">{blompRoutes.map(route=><div className="mc-object" key={route.namespace}><div className="mc-object-info"><strong>{route.namespace}</strong><small>{blompAccounts.find(account=>account.id===route.storage_account_id)?.label || route.storage_account_id}</small></div></div>)}{!blompRoutes.length && <p className="mc-empty">Aucun routage configuré.</p>}</div>
      <div className="mc-config-grid">
        <label><input type="checkbox" checked={writesEnabled} onChange={event=>setWritesEnabled(event.target.checked)}/> Autoriser les écritures de fichiers</label>
        <label><input type="checkbox" checked={aiWritesEnabled} onChange={event=>setAiWritesEnabled(event.target.checked)}/> Autoriser les archives mémoire IA</label>
      </div>
      <small>Le serveur refuse l'activation si chaque espace requis ne pointe pas vers un compte actif ayant réussi le test chiffré aller-retour.</small>
      <button type="button" className="primary-button" disabled={busy || !online} onClick={async()=>{if(!window.confirm("Confirmer cette politique ? Le serveur vérifiera tous les routages et tests de stockage."))return;setBusy(true);setError("");try{const result=await manageBlomp("set-writes",{writesEnabled,aiMemoryWritesEnabled:aiWritesEnabled});setBlompSettings(result);onNotice?.("Politique d'écriture enregistrée par le serveur.");await refresh();}catch(e){setError(e?.message||"Activation refusée par les contrôles du serveur.");await refresh();}finally{setBusy(false);}}}>Enregistrer la politique d'écriture</button>
      <p><strong>État actuel :</strong> fichiers {blompSettings.writes_enabled ? "autorisés" : "bloqués"} · mémoire IA {blompSettings.ai_memory_writes_enabled ? "autorisée" : "bloquée"}</p>
    </article>

    <article className="mc-panel">
      <div className="mc-panel-heading"><div><span className="eyebrow">03 · EXPLORATEUR</span><h2>Fichiers archivés</h2></div><span className="mc-count">{objects.length} fichier(s)</span></div>
      <input className="mc-search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Rechercher un fichier…" aria-label="Rechercher un fichier"/>
      <div className="mc-filters">
        {[["all","Tous"],["OWNER","OWNER"],["IA_ASSISTANT","Assistant"],["IA_AGENT","Agent"],["SHARED","Partagés"]].map(([value,label])=><button type="button" key={value} className={filter===value?"active":""} onClick={()=>setFilter(value)}>{label}</button>)}
      </div>
      {loading ? <p className="mc-empty">Chargement de l’inventaire…</p> : visibleObjects.length ? <div className="mc-object-list">{visibleObjects.map(object=><article className="mc-object" key={object.id}><span className="mc-file-icon"><File size={18}/></span><div className="mc-object-info"><strong>{object.label || object.object_key}</strong><small>{object.space} · {formatBytes(object.size_bytes)} · {formatDate(object.created_at)}</small></div><button type="button" className="mc-icon-button" aria-label="Télécharger" onClick={()=>downloadObject(object)} disabled={!online || !cloudReachable}><Download size={17}/></button><button type="button" className="mc-icon-button danger" aria-label="Supprimer" onClick={()=>deleteObject(object)} disabled={busy || !online || !cloudReachable}><Trash2 size={17}/></button></article>)}</div> : <p className="mc-empty">Aucun fichier archivé dans cet espace.</p>}
    </article>

    <div className="mc-feature-grid">
      <article className="mc-feature"><Archive size={20}/><h3>Sauvegardes & versions</h3><p>Prévoir les snapshots, la rotation et la restauration des archives.</p><span>Module à relier au planificateur serveur</span></article>
      <article className="mc-feature"><RefreshCw size={20}/><h3>Stockage expérimental Blomp</h3><p>Le dossier partagé synchronise les fichiers des deux téléphones. La mémoire conversationnelle des assistants sera reliée séparément après validation de ses migrations.</p><span>Non activé en production</span></article>
      <article className="mc-feature"><Activity size={20}/><h3>Quotas & surveillance</h3><p>Suivi des volumes, erreurs, transferts et consommation par IA.</p><span>Mesures disponibles après connexion</span></article>
      <article className="mc-feature"><LockKeyhole size={20}/><h3>Chiffrement</h3><p>Chiffrement serveur côté stockage S3. Chiffrement applicatif des mémoires à ajouter avant d’y placer des données sensibles.</p><span>Ne pas archiver de secrets en clair</span></article>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}
