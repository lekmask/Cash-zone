import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, Archive, Cloud, Download, File, LockKeyhole, RefreshCw,
  ShieldCheck, Trash2, Upload, Plus, CheckCircle2, Database, Server
} from "lucide-react";
import { supabase } from "./supabase";
import "./memory-cloud.css";

const NAMESPACES = [
  ["IA_MEMORY", "Mémoire IA"],
  ["BACKUP", "Sauvegardes"],
  ["DEVELOPMENT", "Développement"],
  ["AGENTS_IA", "Agents IA"],
  ["OWNER", "Espace OWNER"],
  ["DATA_ARCHIVES", "Archives"]
];
const FILE_SPACES = [
  ["OWNER", "OWNER"],
  ["IA_ASSISTANT", "Assistant IA"],
  ["IA_AGENT", "Agent IA"],
  ["SHARED", "Partagé"]
];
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
  const [accounts, setAccounts] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [accountBusy, setAccountBusy] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [file, setFile] = useState(null);
  const [space, setSpace] = useState("OWNER");
  const [namespace, setNamespace] = useState("OWNER");
  const [search, setSearch] = useState("");
  const [label, setLabel] = useState("");
  const [bucket, setBucket] = useState("");
  const [accessKeyId, setAccessKeyId] = useState("");
  const [secretAccessKey, setSecretAccessKey] = useState("");

  const invoke = useCallback(async (action, payload = {}) => {
    const { data, error: invokeError } = await supabase.functions.invoke("memory-cloud", { body: { action, ...payload } });
    if (invokeError) throw invokeError;
    if (data?.error) throw new Error(data.error);
    return data;
  }, []);

  const invokeAccount = useCallback(async (action, payload = {}) => {
    const { data, error: invokeError } = await supabase.functions.invoke("blomp-account-manager", { body: { action, ...payload } });
    if (invokeError) throw invokeError;
    if (data?.error) {
      const detail = Array.isArray(data.missing_namespaces) ? ` Espaces manquants : ${data.missing_namespaces.join(", ")}.` : "";
      throw new Error((data.error || "Gestionnaire Blomp indisponible.") + detail);
    }
    return data;
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [health, inventory, manager] = await Promise.all([
        invoke("status"), invoke("list"), invokeAccount("list")
      ]);
      setStatus(health);
      setObjects(Array.isArray(inventory.objects) ? inventory.objects : []);
      setAccounts(Array.isArray(manager.accounts) ? manager.accounts : []);
      setRoutes(Array.isArray(manager.routes) ? manager.routes : []);
      setSettings(manager.settings || {});
    } catch (err) {
      setError(err?.message || "Le service Memory Cloud est indisponible.");
    } finally { setLoading(false); }
  }, [invoke, invokeAccount]);

  useEffect(() => { refresh(); }, [refresh]);

  const addAccount = async event => {
    event.preventDefault();
    if (accountBusy) return;
    setAccountBusy(true); setError("");
    try {
      const result = await invokeAccount("add", { label, bucket, accessKeyId, secretAccessKey });
      setLabel(""); setBucket(""); setAccessKeyId(""); setSecretAccessKey("");
      onNotice?.(result.message || "Compte Blomp ajouté.");
      await refresh();
    } catch (err) { setError(err?.message || "Impossible d'ajouter ce compte Blomp."); }
    finally { setAccountBusy(false); }
  };

  const testAccount = async accountId => {
    setAccountBusy(true); setError("");
    try {
      const result = await invokeAccount("test", { accountId });
      onNotice?.(result.message || "Connexion Blomp vérifiée.");
      await refresh();
    } catch (err) { setError(err?.message || "Test du compte impossible."); }
    finally { setAccountBusy(false); }
  };

  const verifyRestore = async accountId => {
    setAccountBusy(true); setError("");
    try {
      const result = await invokeAccount("verify-roundtrip", { accountId });
      onNotice?.(result.message || "Test de aller-retour terminé.");
      await refresh();
    } catch (err) { setError(err?.message || "Test de aller-retour impossible."); }
    finally { setAccountBusy(false); }
  };

  const disableAccount = async account => {
    if (!window.confirm(`Désactiver « ${account.label} » ? Les fichiers existants ne seront pas supprimés, mais cet espace ne pourra plus utiliser ce compte.`)) return;
    setAccountBusy(true); setError("");
    try {
      const result = await invokeAccount("disable", { accountId: account.id });
      onNotice?.(result.message || "Compte désactivé.");
      await refresh();
    } catch (err) { setError(err?.message || "Désactivation impossible."); }
    finally { setAccountBusy(false); }
  };

  const setRoute = async (targetNamespace, accountId) => {
    if (!accountId) return;
    setAccountBusy(true); setError("");
    try {
      await invokeAccount("set-route", { namespace: targetNamespace, accountId });
      onNotice?.(`Espace ${targetNamespace} affecté au compte sélectionné.`);
      await refresh();
    } catch (err) { setError(err?.message || "Affectation impossible."); }
    finally { setAccountBusy(false); }
  };

  const setWritePolicy = async (writesEnabled, aiMemoryWritesEnabled) => {
    if (writesEnabled && !window.confirm("Activer les écritures uniquement après vérification des six espaces et du test de aller-retour de chaque compte ?")) return;
    setAccountBusy(true); setError("");
    try {
      await invokeAccount("set-writes", { writesEnabled, aiMemoryWritesEnabled });
      onNotice?.(writesEnabled ? "Écritures de stockage activées." : "Écritures de stockage désactivées.");
      await refresh();
    } catch (err) { setError(err?.message || "Modification des autorisations impossible."); }
    finally { setAccountBusy(false); }
  };

  const uploadFile = async event => {
    event.preventDefault();
    const form = event.currentTarget;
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
      const formData = new FormData();
      formData.append("action", "upload");
      formData.append("key", key);
      formData.append("space", space);
      formData.append("namespace", namespace);
      formData.append("label", file.name);
      formData.append("file", file, file.name);
      const { data, error: uploadError } = await supabase.functions.invoke("memory-cloud", { body: formData });
      if (uploadError) throw uploadError;
      if (data?.error) throw new Error(data.error);
      setFile(null);
      form.reset();
      onNotice?.("Fichier transféré vers le compte Blomp affecté à cet espace.");
      await refresh();
    } catch (err) { setError(err?.message || "Le transfert a échoué."); }
    finally { setBusy(false); }
  };

  const downloadObject = async object => {
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData?.session?.access_token) throw new Error("Session OWNER introuvable. Reconnecte-toi.");
      const projectUrl = import.meta.env.VITE_SUPABASE_URL;
      const publicKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
      if (!projectUrl || !publicKey) throw new Error("Configuration Supabase publique indisponible.");
      const response = await fetch(`${projectUrl.replace(/\\/$/, "")}/functions/v1/memory-cloud`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${sessionData.session.access_token}`,
          "apikey": publicKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ action: "download", key: object.object_key })
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload?.error || `Téléchargement impossible (HTTP ${response.status}).`);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = object.label || "archive";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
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

  const routeByNamespace = useMemo(() => new Map(routes.filter(item => item.is_primary).map(item => [item.namespace, item.storage_account_id])), [routes]);
  const accountById = useMemo(() => new Map(accounts.map(item => [item.id, item])), [accounts]);
  const visibleObjects = useMemo(() => objects.filter(item => {
    const matchesSpace = filter === "all" || item.namespace === filter;
    const matchesSearch = !search || `${item.label} ${item.object_key}`.toLowerCase().includes(search.toLowerCase());
    return matchesSpace && matchesSearch;
  }), [objects, filter, search]);

  return <section className="page-section memory-cloud-page">
    <div className="page-heading">
      <p className="eyebrow">ESPACE OWNER · INFRASTRUCTURE IA</p>
      <h1>Memory Cloud</h1>
      <p>Gestionnaire central de comptes Blomp. Les fichiers, sauvegardes et mémoires restent séparés par espace logique. Les identifiants sont chiffrés dans Supabase Vault et ne sont jamais conservés dans le navigateur.</p>
    </div>

    <div className="mc-provider-grid">
      <article className="mc-provider-card">
        <div className="mc-provider-icon"><Cloud size={22}/></div>
        <div><small>STOCKAGE EXTERNE</small><h2>Blomp · S3</h2><p>{accounts.length} compte(s) enregistré(s) · aucune limite logicielle fixe</p></div>
        <span className={status?.blomp?.configured ? "mc-status good" : "mc-status pending"}>{status?.blomp?.configured ? "CONNECTÉ" : "À CONFIGURER"}</span>
      </article>
      <article className="mc-provider-card">
        <div className="mc-provider-icon"><ShieldCheck size={22}/></div>
        <div><small>COMPTES & INDEX</small><h2>Supabase + Vault</h2><p>Authentification, droits, métadonnées et secrets chiffrés</p></div>
        <span className="mc-status good">ACTIF</span>
      </article>
    </div>

    <article className="mc-panel">
      <div className="mc-panel-heading"><div><span className="eyebrow">01 · COMPTES BLOMP</span><h2>Ajouter un compte de stockage</h2></div><Plus size={20}/></div>
      <form className="mc-upload-form" onSubmit={addAccount}>
        <label htmlFor="mc-label">Nom du compte</label>
        <input id="mc-label" value={label} onChange={event => setLabel(event.target.value)} maxLength={100} placeholder="Ex. Blomp principal" required/>
        <label htmlFor="mc-bucket">Nom du bucket Blomp</label>
        <small>Le bucket doit déjà exister dans Blomp et être accessible avec les clés S3 fournies.</small>
        <input id="mc-bucket" value={bucket} onChange={event => setBucket(event.target.value)} maxLength={63} autoCapitalize="none" autoCorrect="off" placeholder="nom-du-bucket" required/>
        <label htmlFor="mc-access-key">Access Key ID</label>
        <input id="mc-access-key" type="password" autoComplete="off" value={accessKeyId} onChange={event => setAccessKeyId(event.target.value)} required/>
        <label htmlFor="mc-secret-key">Secret Access Key</label>
        <input id="mc-secret-key" type="password" autoComplete="new-password" value={secretAccessKey} onChange={event => setSecretAccessKey(event.target.value)} required/>
        <small>Les identifiants sont transmis uniquement au serveur via HTTPS, chiffrés dans Vault et jamais renvoyés à l'interface. N'envoie jamais ces clés dans le chat.</small>
        <button type="submit" className="primary-button" disabled={accountBusy || !label.trim() || !bucket.trim() || !accessKeyId || !secretAccessKey}>
          {accountBusy ? "Vérification et enregistrement…" : "Vérifier et ajouter le compte"}
        </button>
      </form>
    </article>

    <article className="mc-panel">
      <div className="mc-panel-heading"><div><span className="eyebrow">02 · INVENTAIRE</span><h2>Comptes enregistrés</h2></div><span className="mc-count">{accounts.length} compte(s)</span></div>
      {accounts.length ? <div className="mc-object-list">
        {accounts.map(account => <article className="mc-object" key={account.id}>
          <span className="mc-file-icon"><Database size={18}/></span>
          <div className="mc-object-info">
            <strong>{account.label}</strong>
            <small>{account.bucket} · {account.status} · connexion : {formatDate(account.last_verified_at)} · aller-retour : {formatDate(account.roundtrip_verified_at)}</small>
          </div>
          <button type="button" className="secondary-button" disabled={accountBusy} onClick={() => testAccount(account.id)}>Tester</button>
          <button type="button" className="secondary-button" disabled={accountBusy || account.status !== "ACTIVE"} onClick={() => verifyRestore(account.id)}>Tester aller-retour</button>
          <button type="button" className="text-button" disabled={accountBusy} onClick={() => disableAccount(account)}>Désactiver</button>
        </article>)}
      </div> : <p className="mc-empty">Aucun compte Blomp ajouté pour le moment.</p>}
    </article>

    <article className="mc-panel">
      <div className="mc-panel-heading"><div><span className="eyebrow">03 · ESPACES LOGIQUES</span><h2>Affectation des comptes</h2></div><Server size={20}/></div>
      <p>Un compte peut être affecté à plusieurs espaces. Tu peux ajouter autant de comptes que nécessaire, puis choisir un compte principal pour chaque espace.</p>
      <div className="mc-config-grid">
        {NAMESPACES.map(([key, title]) => {
          const selected = routeByNamespace.get(key) || "";
          const account = accountById.get(selected);
          return <div key={key}>
            <small>{title.toUpperCase()}</small>
            <select value={selected} disabled={accountBusy || !accounts.some(item => item.status === "ACTIVE")} onChange={event => setRoute(key, event.target.value)}>
              <option value="">Aucun compte affecté</option>
              {accounts.filter(item => item.status === "ACTIVE").map(item => <option key={item.id} value={item.id}>{item.label} · {item.bucket}</option>)}
            </select>
            <small>{account?.roundtrip_verified_at ? "Aller-retour testée" : "Aller-retour à tester"}</small>
          </div>;
        })}
      </div>
      <div className="mc-security-note"><LockKeyhole size={16}/> Les écritures restent verrouillées jusqu'à ce que chaque espace ait un compte affecté et que chaque compte ait réussi le test d'écriture, de lecture et de suppression d'un fichier témoin.</div>
      <div className="mc-feature-grid">
        <article className="mc-feature"><h3>Écritures de fichiers</h3><p>{settings.writes_enabled ? "Activées" : "Verrouillées"}</p><button className="secondary-button" disabled={accountBusy || settings.writes_enabled} onClick={() => setWritePolicy(true, false)}>Activer les écritures</button></article>
        <article className="mc-feature"><h3>Mémoire IA persistante</h3><p>{settings.ai_memory_writes_enabled ? "Activée" : "Verrouillée"}</p><button className="secondary-button" disabled={accountBusy || settings.ai_memory_writes_enabled || !settings.writes_enabled} onClick={() => setWritePolicy(true, true)}>Activer les écritures IA</button></article>
        <article className="mc-feature"><h3>Mode lecture seule</h3><p>Les données restent conservées</p><button className="text-button" disabled={accountBusy || (!settings.writes_enabled && !settings.ai_memory_writes_enabled)} onClick={() => setWritePolicy(false, false)}>Désactiver les écritures</button></article>
      </div>
      <p className="mc-security-note"><ShieldCheck size={16}/> Les opérations sensibles exigent OWNER + MFA AAL2. Désactiver un compte ne supprime ni les objets ni les identifiants chiffrés.</p>
    </article>

    <article className="mc-panel">
      <div className="mc-panel-heading"><div><span className="eyebrow">04 · TRANSFERTS</span><h2>Archiver un fichier</h2></div><Upload size={20}/></div>
      <form className="mc-upload-form" onSubmit={uploadFile}>
        <label htmlFor="mc-namespace">Espace logique</label>
        <select id="mc-namespace" value={namespace} onChange={event => setNamespace(event.target.value)}>
          {NAMESPACES.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
        </select>
        <label htmlFor="mc-space">Type de fichier</label>
        <select id="mc-space" value={space} onChange={event => setSpace(event.target.value)}>
          {FILE_SPACES.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
        </select>
        <label htmlFor="mc-file">Fichier à archiver</label>
        <input id="mc-file" type="file" onChange={event => { setFile(event.target.files?.[0] || null); setError(""); }}/>
        <small>Limite provisoire par fichier : 4 Mio. Ne transfère aucun document sensible pendant la phase de validation.</small>
        <button type="submit" className="primary-button" disabled={!file || busy || !settings.writes_enabled || !routeByNamespace.get(namespace)}>
          {busy ? "Transfert en cours…" : "Envoyer vers le compte affecté"}
        </button>
        {!settings.writes_enabled && <small>Transferts désactivés : termine les tests de aller-retour et active les écritures ci-dessus.</small>}
      </form>
    </article>

    <article className="mc-panel">
      <div className="mc-panel-heading"><div><span className="eyebrow">05 · EXPLORATEUR</span><h2>Fichiers archivés</h2></div><span className="mc-count">{objects.length} fichier(s)</span></div>
      <input className="mc-search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Rechercher un fichier…" aria-label="Rechercher un fichier"/>
      <div className="mc-filters">
        {[["all","Tous"],...NAMESPACES].map(([value,title]) => <button type="button" key={value} className={filter===value?"active":""} onClick={() => setFilter(value)}>{title}</button>)}
      </div>
      {loading ? <p className="mc-empty">Chargement de l’inventaire…</p> : visibleObjects.length ? <div className="mc-object-list">
        {visibleObjects.map(object => <article className="mc-object" key={object.id}>
          <span className="mc-file-icon"><File size={18}/></span>
          <div className="mc-object-info"><strong>{object.label || object.object_key}</strong><small>{object.namespace} · {formatBytes(object.size_bytes)} · {accountById.get(object.storage_account_id)?.label || "Compte archivé"} · {formatDate(object.created_at)}</small></div>
          <button type="button" className="mc-icon-button" aria-label="Télécharger" onClick={() => downloadObject(object)}><Download size={17}/></button>
          <button type="button" className="mc-icon-button danger" aria-label="Supprimer" onClick={() => deleteObject(object)} disabled={busy || !settings.writes_enabled}><Trash2 size={17}/></button>
        </article>)}
      </div> : <p className="mc-empty">Aucun fichier archivé dans cet espace.</p>}
    </article>

    <div className="mc-feature-grid">
      <article className="mc-feature"><Archive size={20}/><h3>Sauvegardes & versions</h3><p>Espaces séparés, routes configurables et comptes multiples.</p><span>Aller-retour vérifiée avant activation</span></article>
      <article className="mc-feature"><RefreshCw size={20}/><h3>Agents & mémoire IA</h3><p>Chaque agent conserve son index et ses objets dans l'espace qui lui est affecté.</p><span>Index Supabase · fichiers Blomp</span></article>
      <article className="mc-feature"><Activity size={20}/><h3>Quotas & surveillance</h3><p>Les comptes sont gérés séparément ; les quotas réels restent ceux du fournisseur.</p><span>Pas de plafond logiciel arbitraire</span></article>
      <article className="mc-feature"><LockKeyhole size={20}/><h3>Chiffrement applicatif</h3><p>Clés Blomp dans Supabase Vault, contenus chiffrés AES-256-GCM avant transfert et accès OWNER AAL2.</p><span>Ne pas archiver de secrets en clair</span></article>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}
