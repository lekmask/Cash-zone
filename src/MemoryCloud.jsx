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
  const [space, setSpace] = useState("OWNER");
  const [search, setSearch] = useState("");

  const invoke = useCallback(async (action, payload = {}) => {
    const { data, error: invokeError } = await supabase.functions.invoke("memory-cloud", { body: { action, ...payload } });
    if (invokeError) throw invokeError;
    if (data?.error) throw new Error(data.error);
    return data;
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [health, inventory] = await Promise.all([invoke("status"), invoke("list")]);
      setStatus(health);
      setObjects(Array.isArray(inventory.objects) ? inventory.objects : []);
    } catch (err) {
      setError(err?.message || "Le service Memory Cloud est indisponible.");
    } finally {
      setLoading(false);
    }
  }, [invoke]);

  useEffect(() => { refresh(); }, [refresh]);

  const uploadFile = async event => {
    event.preventDefault();
    if (!file || busy) return;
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
      const signed = await invoke("create-upload", { key, contentType: file.type || "application/octet-stream", size: file.size, label: file.name, space });
      const response = await fetch(signed.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream", "x-amz-server-side-encryption": "AES256" }, body: file });
      if (!response.ok) throw new Error(`Échec du transfert Blomp (HTTP ${response.status}).`);
      await invoke("complete-upload", { key, label: file.name, contentType: file.type || "application/octet-stream", size: file.size, space });
      setFile(null);
      event.currentTarget.reset();
      onNotice?.("Fichier transféré vers le stockage Blomp.");
      await refresh();
    } catch (err) {
      setError(err?.message || "Le transfert a échoué.");
    } finally { setBusy(false); }
  };

  const downloadObject = async object => {
    try {
      const result = await invoke("download", { key: object.object_key });
      window.open(result.downloadUrl, "_blank", "noopener,noreferrer");
    } catch (err) { setError(err?.message || "Téléchargement impossible."); }
  };

  const deleteObject = async object => {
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
      <p>Module expérimental de stockage OWNER. Aucun flux métier ni mémoire IA n’y est connecté tant que les quotas, la restauration et la sécurité ne sont pas validés.</p>
    </div>

    <div className="mc-provider-grid">
      <article className="mc-provider-card">
        <div className="mc-provider-icon"><Cloud size={22}/></div>
        <div><small>STOCKAGE UNIQUE DES FICHIERS & MÉMOIRES</small><h2>Blomp · S3</h2><p>{status?.blomp?.configured ? status.blomp.bucket : "Identifiants serveur requis"}</p></div>
        <span className={status?.blomp?.configured && status?.uploads_enabled ? "mc-status good" : "mc-status pending"}>{status?.uploads_enabled ? "ACTIF" : "DÉSACTIVÉ"}</span>
      </article>
      <article className="mc-provider-card">
        <div className="mc-provider-icon"><ShieldCheck size={22}/></div>
        <div><small>COMPTES & INDEX</small><h2>Supabase</h2><p>Authentification, droits et métadonnées</p></div>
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
      <div className="mc-panel-heading"><div><span className="eyebrow">02 · ARCHIVES</span><h2>Transférer un fichier</h2></div><Upload size={20}/></div>
      <form className="mc-upload-form" onSubmit={uploadFile}>
        <label htmlFor="mc-space">Espace mémoire</label>
        <select id="mc-space" value={space} onChange={event => setSpace(event.target.value)}><option value="OWNER">OWNER</option><option value="IA_ASSISTANT">IA Assistant</option><option value="IA_AGENT">IA Agent</option><option value="SHARED">Partagé</option></select>
        <label htmlFor="mc-file">Fichier à archiver</label>
        <input id="mc-file" type="file" onChange={event => { setFile(event.target.files?.[0] || null); setError(""); }} />
        <small>Limite provisoire par fichier : 4 Mio. Ne transfère aucun document sensible pendant la phase de test.</small>
        <button type="submit" className="primary-button" disabled={!file || busy || !status?.blomp?.configured || !status?.uploads_enabled}>{busy ? "Transfert en cours…" : "Envoyer vers Blomp"}</button>
        {!status?.uploads_enabled && <small>Transferts désactivés : validation des quotas gratuits, de la taille réellement imposée par S3 et de la restauration encore requise.</small>}
      </form>
    </article>

    <article className="mc-panel">
      <div className="mc-panel-heading"><div><span className="eyebrow">03 · EXPLORATEUR</span><h2>Fichiers archivés</h2></div><span className="mc-count">{objects.length} fichier(s)</span></div>
      <input className="mc-search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Rechercher un fichier…" aria-label="Rechercher un fichier"/>
      <div className="mc-filters">
        {[["all","Tous"],["OWNER","OWNER"],["IA_ASSISTANT","Assistant"],["IA_AGENT","Agent"],["SHARED","Partagés"]].map(([value,label])=><button type="button" key={value} className={filter===value?"active":""} onClick={()=>setFilter(value)}>{label}</button>)}
      </div>
      {loading ? <p className="mc-empty">Chargement de l’inventaire…</p> : visibleObjects.length ? <div className="mc-object-list">{visibleObjects.map(object=><article className="mc-object" key={object.id}><span className="mc-file-icon"><File size={18}/></span><div className="mc-object-info"><strong>{object.label || object.object_key}</strong><small>{object.space} · {formatBytes(object.size_bytes)} · {formatDate(object.created_at)}</small></div><button type="button" className="mc-icon-button" aria-label="Télécharger" onClick={()=>downloadObject(object)}><Download size={17}/></button><button type="button" className="mc-icon-button danger" aria-label="Supprimer" onClick={()=>deleteObject(object)} disabled={busy}><Trash2 size={17}/></button></article>)}</div> : <p className="mc-empty">Aucun fichier archivé dans cet espace.</p>}
    </article>

    <div className="mc-feature-grid">
      <article className="mc-feature"><Archive size={20}/><h3>Sauvegardes & versions</h3><p>Prévoir les snapshots, la rotation et la restauration des archives.</p><span>Module à relier au planificateur serveur</span></article>
      <article className="mc-feature"><RefreshCw size={20}/><h3>Stockage expérimental Blomp</h3><p>Le raccordement des mémoires, conversations et pièces jointes reste à réaliser après validation du fournisseur et de la restauration.</p><span>Non activé en production</span></article>
      <article className="mc-feature"><Activity size={20}/><h3>Quotas & surveillance</h3><p>Suivi des volumes, erreurs, transferts et consommation par IA.</p><span>Mesures disponibles après connexion</span></article>
      <article className="mc-feature"><LockKeyhole size={20}/><h3>Chiffrement</h3><p>Chiffrement serveur côté stockage S3. Chiffrement applicatif des mémoires à ajouter avant d’y placer des données sensibles.</p><span>Ne pas archiver de secrets en clair</span></article>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}
