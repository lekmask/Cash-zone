import React, { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowDown, ArrowUp, Bot, Cable, Check, ChevronDown, Copy,
  Database, Download, GitBranch, HardDrive, LayoutGrid, Network, Plus,
  Search, ShieldCheck, Trash2, Workflow, X, RadioTower, Save, RotateCcw
} from "lucide-react";
import "./owner-architecture-studio.css";

const STORAGE_KEY = "cash-zone-owner-architecture-v2";
const INITIAL_NODES = [
  { id: "owner", name: "OWNER · Contremaître", type: "Orchestrateur", status: "Actif", detail: "Coordination centrale, arbitrage, missions et validation finale.", layer: "Pilotage", parent: null, role: "Administrateur général", permissions: ["architecture:read", "missions:manage", "agents:manage", "approvals:request"], mission: "" },
  { id: "agents", name: "Essaim d'agents IA", type: "Agents", status: "À connecter", detail: "Agents spécialisés, missions isolées, coopération et rapports.", layer: "Exécution", parent: "owner", role: "Coordination des agents", permissions: ["missions:read"], mission: "" },
  { id: "worker", name: "Agent Worker", type: "Exécution", status: "À vérifier", detail: "Exécution des tâches, leases, checkpoints et reprise.", layer: "Exécution", parent: "owner", role: "Exécution des missions", permissions: ["tasks:claim", "tasks:report"], mission: "" },
  { id: "supabase", name: "Supabase Control Plane", type: "Backend", status: "Configuré", detail: "Authentification, PostgreSQL, RLS, RPC, files de tâches et métadonnées.", layer: "Données", parent: "owner", role: "Identité et métadonnées", permissions: ["metadata:read"], mission: "" },
  { id: "sftp", name: "Memory Cloud · SFTP", type: "Stockage", status: "À intégrer", detail: "Stockage des fichiers mémoire sur le serveur FTP/SFTP choisi.", layer: "Données", parent: "supabase", role: "Fichiers mémoire", permissions: ["memory:read"], mission: "" },
  { id: "providers", name: "AI Provider Gateway", type: "API", status: "À connecter", detail: "Adaptateurs de modèles IA, routage, quotas et solutions de secours.", layer: "Connectivité", parent: "agents", role: "Routage des modèles", permissions: ["models:invoke"], mission: "" },
  { id: "audit", name: "Sécurité & Audit", type: "Sécurité", status: "À renforcer", detail: "Permissions OWNER, AAL2, journal append-only et validations.", layer: "Gouvernance", parent: "owner", role: "Contrôle et audit", permissions: ["audit:read"], mission: "" },
  { id: "ui", name: "Interface CASH ZONE", type: "Interface", status: "En place", detail: "Application web, OWNER Studio et interfaces agents.", layer: "Interface", parent: "owner", role: "Interface utilisateur", permissions: ["ui:manage"], mission: "" }
];
const INITIAL_LINKS = [
  ["ui", "owner"], ["owner", "agents"], ["owner", "worker"], ["owner", "supabase"],
  ["supabase", "sftp"], ["agents", "providers"], ["owner", "audit"]
];
const PANEL_DEFS = [
  ["architecture", "Architecture globale"], ["agents", "Agents IA"], ["professions", "Métiers & outils"],
  ["storage", "Mémoire & stockage"], ["security", "Sécurité & permissions"],
  ["workflows", "Workflows"], ["monitoring", "Monitoring"]
];
const STATUS_OPTIONS = ["Actif", "Disponible", "Mobilisé", "En mission", "En attente", "En pause", "Bloqué", "À connecter", "À vérifier", "À intégrer", "À renforcer", "À configurer"];
const TYPE_OPTIONS = ["Orchestrateur", "Agents", "Agent IA", "Exécution", "Backend", "Stockage", "API", "Sécurité", "Interface", "Workflow", "Base de données"];
const ROLE_OPTIONS = ["Administrateur général", "Coordination des agents", "Architecture", "Développement", "Sécurité", "Exécution", "Tests et qualité", "Surveillance", "Mémoire et données", "Fichiers mémoire", "Routage des modèles", "Contrôle et audit", "Interface utilisateur", "Identité et métadonnées", "Recherche", "Communication", "Personnalisé"];
const PERMISSION_OPTIONS = ["architecture:read", "architecture:write", "agents:read", "agents:manage", "missions:read", "missions:manage", "tasks:claim", "tasks:report", "memory:read", "memory:write", "models:invoke", "audit:read", "deploy:request", "approvals:request"];
const PROFESSION_CATALOG = [
  ["Architecte IA", "Conçoit les systèmes multi-agents, contrats, flux et dépendances.", "Diagrammes, analyse d'impact, registre des composants, ADR."],
  ["Contremaître OWNER", "Découpe les objectifs, arbitre les conflits et suit les livraisons.", "Planificateur, tableau de missions, approbations, journal de décisions."],
  ["Ingénieur prompt & contexte", "Conçoit les instructions, garde-fous et stratégies de contexte.", "Prompt registry, versionnage, tests de régression, évaluations."],
  ["Développeur frontend", "Construit les écrans, composants, navigation et accessibilité.", "React, Vite, Storybook, Playwright, axe."],
  ["Développeur backend", "Construit API, RPC, Edge Functions et contrats métier.", "Supabase, SQL, TypeScript, OpenAPI, tests d'intégration."],
  ["Ingénieur multi-agents", "Gère délégation, handoffs, files, reprises et tâches durables.", "LangGraph, Agents SDK, Temporal/Trigger.dev à évaluer, MCP/A2A."],
  ["Spécialiste MCP & connecteurs", "Intègre les outils externes avec schémas et permissions minimales.", "MCP Gateway, registre de serveurs, allowlists, validation d'arguments."],
  ["Ingénieur données & mémoire", "Gère index, RAG, qualité, rétention et stockage SFTP.", "PostgreSQL, recherche vectorielle, pipelines, SFTP, checksums."],
  ["Ingénieur sécurité", "Protège identités, secrets, accès et appels d'outils.", "RLS, AAL2, OPA/Cedar, coffre de secrets, sandbox, threat model."],
  ["Auditeur IA / red team", "Teste prompt injection, détournement d'outils et fuites.", "OWASP Agentic, promptfoo, jeux d'attaque, rapports de risques."],
  ["QA & validation", "Vérifie parcours, régressions, contrats et critères d'acceptation.", "Vitest, Playwright, pgTAP, tests de charge, snapshots."],
  ["SRE / DevOps", "Surveille disponibilité, déploiements, reprises et incidents.", "GitHub Actions, health checks, rollback, alertes, runbooks."],
  ["Observabilité IA", "Mesure latence, tokens, coûts, traces et qualité des réponses.", "OpenTelemetry, Langfuse/Phoenix à évaluer, tableaux de bord."],
  ["Chercheur & veille", "Compare les solutions, vérifie les sources et documente les choix.", "Recherche web, matrice comparative, preuves et citations."],
  ["Product manager", "Traduit les besoins en parcours, priorités et critères mesurables.", "Roadmap, backlog, analytics, tests utilisateurs."],
  ["UX / accessibilité", "Optimise mobile, ergonomie, clarté et usages iPhone.", "Design system, tests tactiles, WCAG, prototypes."],
  ["Gestionnaire publication", "Prépare les releases, vérifie les gates et la preuve de déploiement.", "Release checklist, artefacts, SHA verrouillé, smoke tests."],
  ["Conformité & gouvernance", "Suit données, rétention, consentements et traçabilité.", "Registre de données, politiques, audit trail, revues d'accès."]
];

function readSavedState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (value?.schema_version !== 2 || !Array.isArray(value.nodes) || !Array.isArray(value.links)) return null;
    return value;
  } catch {
    return null;
  }
}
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
function safeId(value) {
  return String(value || "").replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 64);
}

export default function OwnerArchitectureStudio() {
  const [initial] = useState(() => readSavedState());
  const [nodes, setNodes] = useState(() => initial?.nodes || INITIAL_NODES);
  const [links, setLinks] = useState(() => initial?.links || INITIAL_LINKS);
  const [activePanel, setActivePanel] = useState("architecture");
  const [selectedId, setSelectedId] = useState("owner");
  const [visiblePanels, setVisiblePanels] = useState(() => [...new Set([...(initial?.visible_panels || []), ...PANEL_DEFS.map(([id]) => id)])]);
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftType, setDraftType] = useState("Agent IA");
  const [draftParent, setDraftParent] = useState("agents");
  const [fromId, setFromId] = useState("owner");
  const [toId, setToId] = useState("agents");
  const [missionDraft, setMissionDraft] = useState("");
  const [notice, setNotice] = useState("");
  const [storageState, setStorageState] = useState(initial ? "restored" : "local");
  const [ownerMessage, setOwnerMessage] = useState("");
  const [ownerChat, setOwnerChat] = useState([{ role: "owner", text: "Console OWNER prête. Je peux recevoir une consigne, préparer un diagnostic ou structurer une mission. Les commandes restent en mode brouillon tant que le canal serveur n’est pas connecté." }]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        schema_version: 2, nodes, links, visible_panels: visiblePanels,
        updated_at: new Date().toISOString()
      }));
      setStorageState("saved");
    } catch {
      setStorageState("unavailable");
    }
  }, [nodes, links, visiblePanels]);

  const selected = nodes.find(node => node.id === selectedId) || null;
  const sendOwnerMessage = () => { const message = ownerMessage.trim(); if (!message) return; setOwnerChat(current => [...current, { role: "user", text: message }, { role: "owner", text: "Consigne reçue dans cette session locale. Je peux la structurer ici, mais aucun agent distant n’a été déclenché : le point d’entrée serveur OWNER reste à connecter et à sécuriser." }]); setOwnerMessage(""); };
  const filteredNodes = useMemo(() => nodes.filter(node =>
    [node.name, node.type, node.status, node.layer, node.role].join(" ").toLowerCase().includes(query.toLowerCase())
  ), [nodes, query]);
  const childrenOf = id => nodes.filter(node => node.parent === id);
  const descendantsOf = id => {
    const result = [];
    const queue = [id];
    while (queue.length) {
      const parent = queue.shift();
      nodes.filter(node => node.parent === parent).forEach(node => {
        result.push(node.id);
        queue.push(node.id);
      });
    }
    return result;
  };
  const setNode = (key, value) => setNodes(current => current.map(node =>
    node.id === selectedId ? { ...node, [key]: value } : node
  ));
  const addNode = () => {
    const name = draftName.trim();
    if (!name || !nodes.some(node => node.id === draftParent)) return;
    const id = safeId("custom-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7));
    const next = { id, name, type: draftType, status: "À configurer", detail: "Nouveau composant à documenter et connecter.", layer: "Personnalisé", parent: draftParent, role: "Personnalisé", permissions: ["missions:read"], mission: "" };
    setNodes(current => [...current, next]);
    setSelectedId(id);
    setDraftName("");
    setShowCreate(false);
    setNotice("Composant ajouté et sauvegardé localement.");
  };
  const removeNode = () => {
    if (!selected || selected.id === "owner") return;
    const removed = [selectedId, ...descendantsOf(selectedId)];
    setNodes(current => current.filter(node => !removed.includes(node.id)));
    setLinks(current => current.filter(([from, to]) => !removed.includes(from) && !removed.includes(to)));
    setSelectedId("owner");
    setNotice("Branche et connexions supprimées de la configuration locale.");
  };
  const moveNode = direction => {
    if (!selected || selected.id === "owner") return;
    const siblings = nodes.filter(node => node.parent === selected.parent);
    const index = siblings.findIndex(node => node.id === selectedId);
    const target = siblings[index + direction];
    if (!target) return;
    const ordered = [...nodes];
    const a = ordered.findIndex(node => node.id === selectedId);
    const b = ordered.findIndex(node => node.id === target.id);
    [ordered[a], ordered[b]] = [ordered[b], ordered[a]];
    setNodes(ordered);
  };
  const addLink = () => {
    if (fromId === toId || links.some(([from, to]) => from === fromId && to === toId)) return;
    setLinks(current => [...current, [fromId, toId]]);
    setNotice("Connexion ajoutée à la configuration locale.");
  };
  const assignMission = () => {
    const mission = missionDraft.trim();
    if (!selected || !mission) return;
    setNodes(current => current.map(node => node.id === selectedId
      ? { ...node, mission, status: "Mobilisé" } : node));
    setMissionDraft("");
    setNotice("Mission affectée dans le brouillon local. Aucun worker distant n'a été sollicité.");
  };
  const exportArchitecture = () => {
    const payload = JSON.stringify({ schema_version: 2, nodes, links, visible_panels: visiblePanels, exported_at: new Date().toISOString() }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "cash-zone-architecture-draft.json";
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice("Export JSON téléchargé. Configuration locale, non appliquée au serveur.");
  };
  const importArchitecture = event => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const value = JSON.parse(String(reader.result || ""));
        if (value?.schema_version !== 2 || !Array.isArray(value.nodes) || !Array.isArray(value.links)) throw new Error("Format incompatible");
        const ids = new Set(value.nodes.map(node => node.id));
        if (!ids.has("owner") || value.nodes.some(node => node.parent && !ids.has(node.parent))) throw new Error("Hiérarchie invalide");
        setNodes(value.nodes);
        setLinks(value.links.filter(link => Array.isArray(link) && ids.has(link[0]) && ids.has(link[1])));
        setVisiblePanels((value.visible_panels || []).filter(id => PANEL_DEFS.some(panel => panel[0] === id)));
        setSelectedId("owner");
        setNotice("Configuration importée et enregistrée localement.");
      } catch {
        setNotice("Import refusé : fichier invalide ou version incompatible.");
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  };
  const reset = () => {
    setNodes(INITIAL_NODES);
    setLinks(INITIAL_LINKS);
    setVisiblePanels(PANEL_DEFS.map(([id]) => id));
    setSelectedId("owner");
    setNotice("Architecture initiale restaurée.");
  };
  const renderBranch = (node, level = 0) => (
    <React.Fragment key={node.id}>
      <button className={"oast-tree-node " + (selectedId === node.id ? "selected" : "")} style={{ "--tree-level": level }} onClick={() => setSelectedId(node.id)}>
        <IconFor type={node.type} size={18}/><span><b>{node.name}</b><small>{node.role || node.type} · {node.status}</small></span><i>{node.type}</i>
      </button>
      {childrenOf(node.id).map(child => renderBranch(child, level + 1))}
    </React.Fragment>
  );

  return <main className="oast">
    <header className="oast-hero">
      <div><span className="oast-kicker"><Network size={13}/> CASH ZONE / OWNER STUDIO</span><h1>Architecture IA <em>en atelier</em></h1><p>Organise les bots, workers, rôles, missions et connexions dans un arbre hiérarchique.</p></div>
      <div className="oast-hero-mark"><GitBranch size={30}/><b>{nodes.length} composants</b><small>{links.length} connexions</small></div>
    </header>
    <div className="oast-notice" role="status"><Save size={15}/>{storageState === "saved" ? "Sauvegardé automatiquement sur cet appareil" : storageState === "restored" ? "Configuration locale restaurée" : storageState === "unavailable" ? "Stockage local indisponible : exporte une sauvegarde" : "Brouillon local"}{notice && <span> · {notice}</span>}</div>
    <nav className="oast-tabs" aria-label="Panneaux de l'architecture">
      {PANEL_DEFS.filter(([id]) => visiblePanels.includes(id)).map(([id, label]) => <button key={id} className={activePanel === id ? "active" : ""} onClick={() => setActivePanel(id)}>{label}</button>)}
      <button className="oast-manage-tabs" onClick={() => setActivePanel("panels")}>Gérer les panneaux</button>
    </nav>
    {activePanel === "architecture" && <div className="oast-layout">
      <section className="oast-main-panel">
        <div className="oast-panel-head"><div><span className="oast-kicker">ARBRE HIÉRARCHIQUE</span><h2>Vue d'ensemble</h2></div><span className="oast-live-tag">Local + auto-save</span></div>
        <div className="oast-map"><div className="oast-map-owner" onClick={() => setSelectedId("owner")} role="button" tabIndex={0}><ShieldCheck size={23}/><b>OWNER · Centre de décision</b><small>Orchestration et autorisations</small></div><div className="oast-tree">{nodes.filter(node => !node.parent).map(node => renderBranch(node))}</div><p className="oast-map-note">Sélectionne un élément pour modifier son rôle, son parent, ses permissions ou sa mission.</p></div>
        <div className="oast-panel-head oast-list-head"><div><span className="oast-kicker">INVENTAIRE</span><h2>Composants de l'infrastructure</h2></div><button className="oast-primary" onClick={() => setShowCreate(value => !value)}><Plus size={15}/> Ajouter</button></div>
        <label className="oast-search"><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher agent, worker, rôle, service…"/></label>
        {showCreate && <div className="oast-create"><input value={draftName} onChange={event => setDraftName(event.target.value)} placeholder="Nom du nouveau composant"/><select value={draftType} onChange={event => setDraftType(event.target.value)}>{TYPE_OPTIONS.map(type => <option key={type}>{type}</option>)}</select><select value={draftParent} onChange={event => setDraftParent(event.target.value)}>{nodes.map(node => <option key={node.id} value={node.id}>{node.name}</option>)}</select><button className="oast-primary" onClick={addNode} disabled={!draftName.trim()}>Créer le composant</button></div>}
        <div className="oast-node-list">{filteredNodes.map(node => <button key={node.id} className={selectedId === node.id ? "selected" : ""} onClick={() => setSelectedId(node.id)}><IconFor type={node.type}/><span><b>{node.name}</b><small>{node.type} · {node.layer}</small></span><i>{node.status}</i></button>)}{!filteredNodes.length && <p className="oast-empty">Aucun composant ne correspond à cette recherche.</p>}</div>
      </section>
      <aside className="oast-inspector">
        <div className="oast-panel-head"><div><span className="oast-kicker">INSPECTEUR OWNER</span><h2>Configuration</h2></div><Activity size={18}/></div>
        {selected ? <>
          <div className="oast-selected-title"><IconFor type={selected.type} size={22}/><b>{selected.name}</b></div>
          <label>Nom du composant<input value={selected.name} onChange={event => setNode("name", event.target.value)}/></label>
          <label>Type<select value={selected.type} onChange={event => setNode("type", event.target.value)}>{TYPE_OPTIONS.map(type => <option key={type}>{type}</option>)}</select></label>
          <label>Rôle<select value={selected.role || "Personnalisé"} onChange={event => setNode("role", event.target.value)}>{ROLE_OPTIONS.map(role => <option key={role}>{role}</option>)}</select></label>
          <label>Statut<select value={selected.status} onChange={event => setNode("status", event.target.value)}>{STATUS_OPTIONS.map(status => <option key={status}>{status}</option>)}</select></label>
          <label>Parent<select value={selected.parent || ""} disabled={selected.id === "owner"} onChange={event => { const parent = event.target.value || null; if (parent !== selectedId && !descendantsOf(selectedId).includes(parent)) setNode("parent", parent); }}><option value="">Racine</option>{nodes.filter(node => node.id !== selectedId && !descendantsOf(selectedId).includes(node.id)).map(node => <option key={node.id} value={node.id}>{node.name}</option>)}</select></label>
          <label>Couche<input value={selected.layer} onChange={event => setNode("layer", event.target.value)}/></label>
          <label>Description<textarea rows={3} value={selected.detail} onChange={event => setNode("detail", event.target.value)}/></label>
          <label>Mission assignée<textarea rows={2} value={selected.mission || ""} onChange={event => setNode("mission", event.target.value)} placeholder="Mission ou responsabilité…"/></label>
          <div className="oast-permissions"><b>Permissions déclarées</b>{PERMISSION_OPTIONS.map(permission => <label key={permission}><input type="checkbox" checked={(selected.permissions || []).includes(permission)} onChange={event => setNode("permissions", event.target.checked ? [...(selected.permissions || []), permission] : (selected.permissions || []).filter(value => value !== permission))}/>{permission}</label>)}</div>
          <div className="oast-inspector-actions"><button onClick={() => moveNode(-1)} title="Monter"><ArrowUp size={15}/></button><button onClick={() => moveNode(1)} title="Descendre"><ArrowDown size={15}/></button><button className="oast-danger" onClick={removeNode} disabled={selected.id === "owner"}><Trash2 size={15}/> Supprimer la branche</button></div>
        </> : <p className="oast-empty">Sélectionne un composant.</p>}
      </aside>
    </div>}
    {activePanel === "agents" && <section className="oast-single-panel"><div className="oast-panel-head"><div><span className="oast-kicker">EXECUTION PLANE</span><h2>Mobilisation des agents</h2></div><RadioTower/></div><p>Choisis un agent dans l'arbre pour lui affecter une mission dans le brouillon. Cette action ne déclenche pas de worker distant.</p><div className="oast-card-grid">{nodes.filter(node => ["Agents", "Agent IA", "Orchestrateur", "Exécution"].includes(node.type)).map(node => <button key={node.id} onClick={() => {setSelectedId(node.id);setMissionDraft(node.mission || "");setActivePanel("architecture");}}><IconFor type={node.type}/><b>{node.name}</b><small>{node.role} · {node.status}</small><i>{node.mission || "Aucune mission"}</i></button>)}</div></section>}
    {activePanel === "professions" && <section className="oast-single-panel"><div className="oast-panel-head"><div><span className="oast-kicker">REGISTRE DES COMPÉTENCES</span><h2>Corps de métiers & boîte à outils</h2></div><Bot/></div><p>Catalogue de référence pour organiser les spécialistes. Les outils sont des intégrations candidates : ils ne sont pas déclarés connectés tant qu'un contrôle technique ne l'a pas confirmé.</p><div className="oast-profession-grid">{PROFESSION_CATALOG.map(([name, mission, tools]) => <article key={name}><b>{name}</b><p>{mission}</p><small>Boîte à outils : {tools}</small><i>Profil à affecter / connecter</i></article>)}</div></section>}
    {activePanel === "storage" && <section className="oast-single-panel"><div className="oast-panel-head"><div><span className="oast-kicker">MEMORY CLOUD</span><h2>Mémoire & stockage</h2></div><HardDrive/></div><div className="oast-storage-grid"><article><Database/><b>Supabase · Control Plane</b><p>Comptes, index, métadonnées, rôles, autorisations, tâches et journaux.</p><i>Composant existant · à vérifier en production</i></article><article><HardDrive/><b>Serveur FTP/SFTP</b><p>Fichiers mémoire et données binaires. Secrets uniquement côté serveur avec vérification de la clé hôte.</p><i>À intégrer · migration des deux flux mémoire à planifier</i></article></div><p className="oast-callout">Les fichiers mémoire restent sur le serveur FTP/SFTP choisi. Supabase conserve les index et métadonnées. Aucun objet Blomp existant ne doit être déplacé ou supprimé sans inventaire, checksum, restauration et retour arrière validés.</p></section>}
    {activePanel === "security" && <section className="oast-single-panel"><div className="oast-panel-head"><div><span className="oast-kicker">GOVERNANCE</span><h2>Sécurité & permissions</h2></div><ShieldCheck/></div><div className="oast-check-list">{["Vérification OWNER côté serveur","AAL2 / authentification renforcée","Permissions minimales par agent et outil","Journal d'audit append-only","Validation collective liée au SHA exact","Idempotence et verrous de ressources","Sauvegarde et restauration testées"].map(item => <div key={item}><ShieldCheck size={17}/><span>{item}</span><i>À vérifier</i></div>)}</div><p className="oast-callout">Les permissions éditées dans cet atelier sont descriptives uniquement. Les droits effectifs doivent être appliqués et vérifiés côté serveur avant toute exécution.</p></section>}
    {activePanel === "workflows" && <section className="oast-single-panel"><div className="oast-panel-head"><div><span className="oast-kicker">DURABLE WORKFLOWS</span><h2>Cycle de livraison</h2></div><Workflow/></div><div className="oast-flow">{["Création de mission","Attribution à un agent","Exécution avec checkpoints","Revue indépendante","Votes APPROVE / REJECT / BLOCKED","Verrouillage du SHA validé","Tests et publication autorisée","Vérification et clôture"].map((item, index) => <div key={item}><b>{String(index + 1).padStart(2, "0")}</b><span>{item}</span></div>)}</div><p className="oast-callout">Le moteur de validation collective doit encore être implémenté. Un agent absent n'est jamais considéré comme approbateur.</p></section>}
    {activePanel === "monitoring" && <section className="oast-single-panel"><div className="oast-panel-head"><div><span className="oast-kicker">OBSERVABILITY</span><h2>Supervision</h2></div><Activity/></div><div className="oast-metric-grid">{["Agents connectés","Missions en cours","Latence des API","Santé du SFTP","Erreurs serveur","Dernière synchronisation"].map(item => <article key={item}><small>{item}</small><b>Non mesuré</b></article>)}</div><p className="oast-callout">Les métriques réelles apparaîtront lorsque les flux de télémétrie et les sources backend seront connectés.</p></section>}
    {activePanel === "panels" && <section className="oast-single-panel"><div className="oast-panel-head"><div><span className="oast-kicker">WORKSPACE BUILDER</span><h2>Gestion des panneaux</h2></div><LayoutGrid/></div><p>Active ou masque les espaces de travail dans la barre de navigation.</p><div className="oast-check-list">{PANEL_DEFS.map(([id, label]) => <label key={id}><input type="checkbox" checked={visiblePanels.includes(id)} onChange={event => setVisiblePanels(current => event.target.checked ? [...current, id] : current.filter(value => value !== id))}/><span>{label}</span><i>{visiblePanels.includes(id) ? "Visible" : "Masqué"}</i></label>)}</div><button className="oast-primary" onClick={() => setActivePanel("architecture")}>Retour à l'architecture</button></section>}
    <section className="oast-connections"><div className="oast-panel-head"><div><span className="oast-kicker">TOPOLOGIE</span><h2>Connexions entre composants</h2></div><Cable/></div><div className="oast-connection-create"><select value={fromId} onChange={event => setFromId(event.target.value)}>{nodes.map(node => <option key={node.id} value={node.id}>{node.name}</option>)}</select><select value={toId} onChange={event => setToId(event.target.value)}>{nodes.map(node => <option key={node.id} value={node.id}>{node.name}</option>)}</select><button className="oast-primary" onClick={addLink} disabled={fromId === toId || links.some(([from, to]) => from === fromId && to === toId)}><Plus size={14}/> Relier</button></div><div className="oast-link-list">{links.map(([from, to], index) => <div key={from + "-" + to + "-" + index}><span>{nodes.find(node => node.id === from)?.name || from}</span><ChevronDown size={14}/><span>{nodes.find(node => node.id === to)?.name || to}</span><button onClick={() => setLinks(current => current.filter((_, itemIndex) => itemIndex !== index))} aria-label="Supprimer la connexion"><X size={14}/></button></div>)}</div></section>
    <section className="oast-owner-chat" aria-label="Chatbox OWNER"><div className="oast-panel-head"><div><span className="oast-kicker">CANAL DE PILOTAGE</span><h2>Chatbox OWNER</h2><p>Dialogue direct avec le contremaître · interface locale</p></div><ShieldCheck size={22}/></div><div className="oast-owner-chat-log" aria-live="polite">{ownerChat.map((item,index)=><div key={index} className={item.role === "user" ? "user" : "owner"}><b>{item.role === "user" ? "VOUS" : "OWNER"}</b><p>{item.text}</p></div>)}</div><form className="oast-owner-chat-compose" onSubmit={event => {event.preventDefault();sendOwnerMessage();}}><textarea rows={2} value={ownerMessage} onChange={event => setOwnerMessage(event.target.value)} placeholder="Donne une consigne au contremaître…"/><button className="oast-primary" type="submit" disabled={!ownerMessage.trim()}>Envoyer à OWNER</button></form><small className="oast-chat-warning">Mode interface : messages conservés uniquement dans cette session. Pas d'envoi à un worker, pas de commande serveur ni d'action de production à ce stade.</small></section>
    <footer className="oast-footer"><span>MODE LOCAL · SAUVEGARDE AUTOMATIQUE SUR CET APPAREIL</span><div><label className="oast-import"><Copy size={15}/> Importer JSON<input type="file" accept="application/json,.json" onChange={importArchitecture}/></label><button onClick={exportArchitecture}><Download size={15}/> Exporter JSON</button><button onClick={reset}><RotateCcw size={15}/> Réinitialiser</button></div></footer>
    <p className="oast-disclaimer">La configuration est conservée dans le stockage local de ce navigateur et peut être exportée/importée. Les rôles, permissions et missions sont des brouillons descriptifs : ils ne modifient pas les autorisations serveur et ne déclenchent pas les agents ou workers distants. La synchronisation backend, l'audit serveur et les validations de publication restent à intégrer.</p>
  </main>;
}
