import React, { useMemo, useState } from "react";
import {
  Activity, ArrowDown, ArrowUp, Bot, Cable, Check, ChevronDown, ChevronUp,
  CirclePlus, Copy, Database, Download, GitBranch, HardDrive, LayoutGrid,
  Network, Plus, Save, Search, ShieldCheck, Trash2, Workflow, X
} from "lucide-react";
import "./owner-architecture-studio.css";

const INITIAL_NODES = [
  { id: "owner", name: "OWNER · Contremaître", type: "Orchestrateur", status: "Actif", detail: "Coordination centrale, arbitrage, missions et validation finale.", layer: "Pilotage" },
  { id: "agents", name: "Essaim d'agents IA", type: "Agents", status: "À connecter", detail: "Agents spécialisés, missions isolées, coopération et rapports.", layer: "Exécution" },
  { id: "worker", name: "Agent Worker", type: "Exécution", status: "À vérifier", detail: "Exécution des tâches, leases, checkpoints et reprise.", layer: "Exécution" },
  { id: "supabase", name: "Supabase Control Plane", type: "Backend", status: "Configuré", detail: "Authentification, PostgreSQL, RLS, RPC, files de tâches et métadonnées.", layer: "Données" },
  { id: "sftp", name: "Memory Cloud · SFTP", type: "Stockage", status: "À intégrer", detail: "Stockage des fichiers mémoire sur le serveur FTP/SFTP choisi.", layer: "Données" },
  { id: "providers", name: "AI Provider Gateway", type: "API", status: "À connecter", detail: "Adaptateurs de modèles IA, routage, quotas et solutions de secours.", layer: "Connectivité" },
  { id: "audit", name: "Sécurité & Audit", type: "Sécurité", status: "À renforcer", detail: "Permissions OWNER, AAL2, journal append-only et validations.", layer: "Gouvernance" },
  { id: "ui", name: "Interface CASH ZONE", type: "Interface", status: "En place", detail: "Application web, OWNER Studio et interfaces agents.", layer: "Interface" }
];

const INITIAL_LINKS = [
  ["ui", "owner"], ["owner", "agents"], ["owner", "worker"], ["owner", "supabase"],
  ["supabase", "sftp"], ["agents", "providers"], ["owner", "audit"]
];

const PANEL_DEFS = [
  ["architecture", "Architecture globale"], ["agents", "Agents IA"],
  ["storage", "Mémoire & stockage"], ["security", "Sécurité & permissions"],
  ["workflows", "Workflows"], ["monitoring", "Monitoring"]
];

const STATUS_OPTIONS = ["Actif", "Configuré", "En place", "À connecter", "À intégrer", "À vérifier", "À renforcer", "À configurer", "En pause"];
const TYPE_OPTIONS = ["Orchestrateur", "Agents", "Agent IA", "Exécution", "Backend", "Stockage", "API", "Sécurité", "Interface", "Workflow", "Base de données"];

function IconFor({ type, size = 18 }) {
  const Icon = type === "Orchestrateur" ? ShieldCheck
    : type === "Agents" || type === "Agent IA" ? Bot
    : type === "Stockage" || type === "Base de données" ? HardDrive
    : type === "Sécurité" ? ShieldCheck
    : type === "Workflow" || type === "Exécution" ? Workflow
    : type === "API" ? Network
    : type === "Backend" ? Database : LayoutGrid;
  return <Icon size={size} />;
}

export default function OwnerArchitectureStudio() {
  const [nodes, setNodes] = useState(INITIAL_NODES);
  const [links, setLinks] = useState(INITIAL_LINKS);
  const [activePanel, setActivePanel] = useState("architecture");
  const [selectedId, setSelectedId] = useState("owner");
  const [visiblePanels, setVisiblePanels] = useState(PANEL_DEFS.map(([id]) => id));
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftType, setDraftType] = useState("Agent IA");
  const [fromId, setFromId] = useState("owner");
  const [toId, setToId] = useState("agents");
  const [notice, setNotice] = useState("");

  const selected = nodes.find(node => node.id === selectedId) || null;
  const filteredNodes = useMemo(() => nodes.filter(node =>
    [node.name, node.type, node.status, node.layer].join(" ").toLowerCase().includes(query.toLowerCase())
  ), [nodes, query]);
  const setNode = (key, value) => setNodes(current => current.map(node =>
    node.id === selectedId ? { ...node, [key]: value } : node
  ));
  const addNode = () => {
    const name = draftName.trim();
    if (!name) return;
    const id = `custom-${Date.now()}`;
    const next = { id, name, type: draftType, status: "À configurer", detail: "Nouveau composant à documenter et connecter.", layer: "Personnalisé" };
    setNodes(current => [...current, next]);
    setSelectedId(id);
    setDraftName("");
    setShowCreate(false);
    setNotice("Composant ajouté à la maquette locale.");
  };
  const removeNode = () => {
    if (!selected || selected.id === "owner") return;
    setNodes(current => current.filter(node => node.id !== selectedId));
    setLinks(current => current.filter(([from, to]) => from !== selectedId && to !== selectedId));
    setSelectedId("owner");
    setNotice("Composant et connexions retirés de la maquette.");
  };
  const moveNode = direction => {
    setNodes(current => {
      const index = current.findIndex(node => node.id === selectedId);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= current.length) return current;
      const copy = [...current];
      [copy[index], copy[nextIndex]] = [copy[nextIndex], copy[index]];
      return copy;
    });
  };
  const addLink = () => {
    if (fromId === toId || links.some(([from, to]) => from === fromId && to === toId)) return;
    setLinks(current => [...current, [fromId, toId]]);
    setNotice("Connexion ajoutée à la maquette.");
  };
  const exportArchitecture = () => {
    const payload = JSON.stringify({ schema_version: 1, nodes, links, visible_panels: visiblePanels }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "cash-zone-architecture-draft.json";
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice("Export JSON préparé. Il s'agit d'une maquette, pas d'une configuration serveur.");
  };

  return <main className="oast">
    <header className="oast-hero">
      <div>
        <span className="oast-kicker"><Network size={13} /> CASH ZONE / OWNER STUDIO</span>
        <h1>Architecture IA <em>en atelier</em></h1>
        <p>Assemble, organise et inspecte les composants de ton infrastructure.</p>
      </div>
      <div className="oast-hero-mark"><GitBranch size={30}/><b>{nodes.length} composants</b><small>{links.length} connexions</small></div>
    </header>

    <nav className="oast-tabs" aria-label="Panneaux de l'architecture">
      {PANEL_DEFS.filter(([id]) => visiblePanels.includes(id)).map(([id, label]) =>
        <button key={id} className={activePanel === id ? "active" : ""} onClick={() => setActivePanel(id)}>{label}</button>
      )}
      <button className="oast-manage-tabs" onClick={() => setActivePanel("panels")}>Gérer les panneaux</button>
    </nav>

    {notice && <div className="oast-notice"><Check size={15}/>{notice}<button onClick={() => setNotice("")} aria-label="Fermer"><X size={14}/></button></div>}

    {activePanel === "architecture" && <div className="oast-layout">
      <section className="oast-main-panel">
        <div className="oast-panel-head"><div><span className="oast-kicker">CARTE MODIFIABLE</span><h2>Vue d'ensemble</h2></div><span className="oast-live-tag">Éditeur local</span></div>
        <div className="oast-map">
          <div className="oast-map-owner" onClick={() => setSelectedId("owner")} role="button" tabIndex={0}>
            <ShieldCheck size={23}/><b>OWNER · Centre de décision</b><small>Orchestration et autorisations</small>
          </div>
          <div className="oast-map-branches">
            {["agents", "worker", "supabase", "sftp", "providers", "audit", "ui"].map(id => {
              const node = nodes.find(item => item.id === id);
              if (!node) return null;
              return <button key={id} className={selectedId === id ? "selected" : ""} onClick={() => setSelectedId(id)}>
                <IconFor type={node.type} size={20}/><b>{node.name}</b><small>{node.status}</small>
              </button>;
            })}
          </div>
          <p className="oast-map-note">Vue schématique des principaux domaines. Les connexions détaillées sont listées dans le panneau de liaison.</p>
        </div>
        <div className="oast-panel-head oast-list-head"><div><span className="oast-kicker">INVENTAIRE</span><h2>Composants de l'infrastructure</h2></div><button className="oast-primary" onClick={() => setShowCreate(value => !value)}><Plus size={15}/> Ajouter</button></div>
        <label className="oast-search"><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher agent, API, service, stockage…"/></label>
        {showCreate && <div className="oast-create"><input value={draftName} onChange={event => setDraftName(event.target.value)} placeholder="Nom du nouveau composant"/><select value={draftType} onChange={event => setDraftType(event.target.value)}>{TYPE_OPTIONS.map(type => <option key={type}>{type}</option>)}</select><button className="oast-primary" onClick={addNode} disabled={!draftName.trim()}>Créer le composant</button></div>}
        <div className="oast-node-list">
          {filteredNodes.map(node => <button key={node.id} className={selectedId === node.id ? "selected" : ""} onClick={() => setSelectedId(node.id)}>
            <IconFor type={node.type}/><span><b>{node.name}</b><small>{node.type} · {node.layer}</small></span><i>{node.status}</i>
          </button>)}
          {!filteredNodes.length && <p className="oast-empty">Aucun composant ne correspond à cette recherche.</p>}
        </div>
      </section>

      <aside className="oast-inspector">
        <div className="oast-panel-head"><div><span className="oast-kicker">INSPECTEUR</span><h2>Configuration</h2></div><Activity size={18}/></div>
        {selected ? <>
          <div className="oast-selected-title"><IconFor type={selected.type} size={22}/><b>{selected.name}</b></div>
          <label>Nom du composant<input value={selected.name} onChange={event => setNode("name", event.target.value)}/></label>
          <label>Type<select value={selected.type} onChange={event => setNode("type", event.target.value)}>{TYPE_OPTIONS.map(type => <option key={type}>{type}</option>)}</select></label>
          <label>Statut<select value={selected.status} onChange={event => setNode("status", event.target.value)}>{STATUS_OPTIONS.map(status => <option key={status}>{status}</option>)}</select></label>
          <label>Couche<input value={selected.layer} onChange={event => setNode("layer", event.target.value)}/></label>
          <label>Description<textarea rows={4} value={selected.detail} onChange={event => setNode("detail", event.target.value)}/></label>
          <div className="oast-inspector-actions">
            <button onClick={() => moveNode(-1)} title="Monter"><ArrowUp size={15}/></button>
            <button onClick={() => moveNode(1)} title="Descendre"><ArrowDown size={15}/></button>
            <button className="oast-danger" onClick={removeNode} disabled={selected.id === "owner"}><Trash2 size={15}/> Supprimer</button>
          </div>
        </> : <p className="oast-empty">Sélectionne un composant.</p>}
      </aside>
    </div>}

    {activePanel === "agents" && <section className="oast-single-panel"><div className="oast-panel-head"><div><span className="oast-kicker">EXECUTION PLANE</span><h2>Agents & orchestration</h2></div><Bot/></div><p>Le Contremaître répartit les missions aux agents spécialisés. Chaque agent doit disposer d'un périmètre, d'une identité, d'une mémoire isolée et de permissions minimales.</p><div className="oast-card-grid">{nodes.filter(node => ["Agents", "Agent IA", "Orchestrateur", "Exécution"].includes(node.type)).map(node => <button key={node.id} onClick={() => { setSelectedId(node.id); setActivePanel("architecture"); }}><IconFor type={node.type}/><b>{node.name}</b><small>{node.detail}</small><i>{node.status}</i></button>)}</div></section>}

    {activePanel === "storage" && <section className="oast-single-panel"><div className="oast-panel-head"><div><span className="oast-kicker">MEMORY CLOUD</span><h2>Mémoire & stockage</h2></div><HardDrive/></div><div className="oast-storage-grid"><article><Database/><b>Supabase · Control Plane</b><p>Comptes, index, métadonnées, rôles, autorisations, tâches et journaux.</p><i>Composant existant · à vérifier en production</i></article><article><HardDrive/><b>Serveur FTP/SFTP</b><p>Fichiers mémoire et données binaires. Secrets uniquement côté serveur avec vérification de la clé hôte.</p><i>À intégrer · migration des deux flux mémoire à planifier</i></article></div><p className="oast-callout">Règle d'architecture : les fichiers mémoire restent sur le serveur FTP/SFTP choisi. Supabase conserve les index et métadonnées. Ne pas supprimer ni déplacer les objets Blomp existants sans inventaire, checksum, restauration et retour arrière validés.</p></section>}

    {activePanel === "security" && <section className="oast-single-panel"><div className="oast-panel-head"><div><span className="oast-kicker">GOVERNANCE</span><h2>Sécurité & permissions</h2></div><ShieldCheck/></div><div className="oast-check-list">{["Vérification OWNER côté serveur","AAL2 / authentification renforcée","Permissions minimales par agent et outil","Journal d'audit append-only","Validation collective liée au SHA exact","Idempotence et verrous de ressources","Sauvegarde et restauration testées"].map(item => <div key={item}><ShieldCheck size={17}/><span>{item}</span><i>À vérifier</i></div>)}</div><p className="oast-callout">Ces éléments sont des contrôles à prouver dans le système réel, pas des garanties d'activation.</p></section>}

    {activePanel === "workflows" && <section className="oast-single-panel"><div className="oast-panel-head"><div><span className="oast-kicker">DURABLE WORKFLOWS</span><h2>Cycle de livraison</h2></div><Workflow/></div><div className="oast-flow">{["Création de mission","Attribution à un agent","Exécution avec checkpoints","Revue indépendante","Votes APPROVE / REJECT / BLOCKED","Verrouillage du SHA validé","Tests et publication autorisée","Vérification et clôture"].map((item, index) => <div key={item}><b>{String(index + 1).padStart(2, "0")}</b><span>{item}</span></div>)}</div><p className="oast-callout">Le moteur de validation collective est encore à implémenter. Un agent absent n'est jamais considéré comme approbateur.</p></section>}

    {activePanel === "monitoring" && <section className="oast-single-panel"><div className="oast-panel-head"><div><span className="oast-kicker">OBSERVABILITY</span><h2>Supervision</h2></div><Activity/></div><div className="oast-metric-grid">{["Agents connectés","Missions en cours","Latence des API","Santé du SFTP","Erreurs serveur","Dernière synchronisation"].map(item => <article key={item}><small>{item}</small><b>Non mesuré</b></article>)}</div><p className="oast-callout">Les métriques réelles apparaîtront lorsque les flux de télémétrie et les sources backend seront connectés. Aucun faux indicateur n'est affiché.</p></section>}

    {activePanel === "panels" && <section className="oast-single-panel"><div className="oast-panel-head"><div><span className="oast-kicker">WORKSPACE BUILDER</span><h2>Gestion des panneaux</h2></div><LayoutGrid/></div><p>Active ou masque les espaces de travail dans la barre de navigation.</p><div className="oast-check-list">{PANEL_DEFS.map(([id, label]) => <label key={id}><input type="checkbox" checked={visiblePanels.includes(id)} onChange={event => setVisiblePanels(current => event.target.checked ? [...current, id] : current.filter(value => value !== id))}/><span>{label}</span><i>{visiblePanels.includes(id) ? "Visible" : "Masqué"}</i></label>)}</div><button className="oast-primary" onClick={() => setActivePanel("architecture")}>Retour à l'architecture</button></section>}

    <section className="oast-connections">
      <div className="oast-panel-head"><div><span className="oast-kicker">TOPOLOGIE</span><h2>Connexions entre composants</h2></div><Cable/></div>
      <div className="oast-connection-create"><select value={fromId} onChange={event => setFromId(event.target.value)}>{nodes.map(node => <option key={node.id} value={node.id}>{node.name}</option>)}</select><select value={toId} onChange={event => setToId(event.target.value)}>{nodes.map(node => <option key={node.id} value={node.id}>{node.name}</option>)}</select><button className="oast-primary" onClick={addLink} disabled={fromId === toId || links.some(([from, to]) => from === fromId && to === toId)}><Plus size={14}/> Relier</button></div>
      <div className="oast-link-list">{links.map(([from, to], index) => <div key={`${from}-${to}-${index}`}><span>{nodes.find(node => node.id === from)?.name || from}</span><ChevronDown size={14}/><span>{nodes.find(node => node.id === to)?.name || to}</span><button onClick={() => setLinks(current => current.filter((_, itemIndex) => itemIndex !== index))} aria-label="Supprimer la connexion"><X size={14}/></button></div>)}</div>
    </section>

    <footer className="oast-footer"><span>MODE BROUILLON · MODIFICATIONS LOCALES À CETTE SESSION</span><button onClick={exportArchitecture}><Download size={15}/> Exporter la configuration JSON</button></footer>
    <p className="oast-disclaimer">Cette version est intégrée à l'OWNER Studio mais ne sauvegarde pas encore dans Supabase et ne modifie aucun service distant. Les composants et statuts sont un inventaire de départ à rapprocher automatiquement des sources réelles dans une prochaine étape.</p>
  </main>;
}
