import React, { useEffect, useMemo, useState } from "react";
import { Activity, Bot, Cable, Check, Cloud, Database, GitBranch, Link2, LockKeyhole, Plus, Save, ShieldCheck, Workflow, X } from "lucide-react";
import "./ai-architecture.css";

const BASE_NODES = [
  { id: "owner", label: "OWNER", kind: "security", detail: "Validation et permissions", x: 38, y: 40 },
  { id: "orchestrator", label: "Cerveau central", kind: "agent", detail: "Distribution des missions", x: 300, y: 40 },
  { id: "agents", label: "Agents IA", kind: "agent", detail: "Agents spécialisés", x: 565, y: 40 },
  { id: "workflows", label: "Workflows", kind: "workflow", detail: "Déclencheurs et automatisations", x: 565, y: 220 },
  { id: "supabase", label: "Supabase", kind: "database", detail: "Auth, index et métadonnées", x: 300, y: 220 },
  { id: "blomp", label: "Blomp Memory", kind: "cloud", detail: "Fichiers et mémoires", x: 38, y: 220 },
  { id: "apis", label: "API & outils", kind: "integration", detail: "Services autorisés", x: 300, y: 400 }
];
const BASE_LINKS = [
  { id: "l1", from: "owner", to: "orchestrator", label: "autorise" },
  { id: "l2", from: "orchestrator", to: "agents", label: "distribue" },
  { id: "l3", from: "agents", to: "workflows", label: "déclenche" },
  { id: "l4", from: "supabase", to: "orchestrator", label: "indexe" },
  { id: "l5", from: "blomp", to: "supabase", label: "métadonnées" },
  { id: "l6", from: "agents", to: "apis", label: "outils" }
];
const ICONS = { agent: Bot, workflow: Workflow, database: Database, cloud: Cloud, integration: Cable, security: ShieldCheck };

export default function AIArchitecture({ bots = [], onNotice }) {
  const saved = (() => { try { return JSON.parse(localStorage.getItem("cash-zone-ai-architecture") || "null"); } catch { return null; } })();
  const [nodes, setNodes] = useState(saved?.nodes || BASE_NODES);
  const [links, setLinks] = useState(saved?.links || BASE_LINKS);
  const [from, setFrom] = useState("orchestrator");
  const [to, setTo] = useState("agents");
  const [linkLabel, setLinkLabel] = useState("communique avec");
  const [selected, setSelected] = useState(null);
  const [drag, setDrag] = useState(null);
  const [message, setMessage] = useState("");
  const inventory = useMemo(() => [
    ...nodes.filter(n => n.kind !== "agent"),
    ...bots.map((bot, i) => ({ id: "bot-" + bot.id, label: bot.name, kind: "agent", detail: bot.role, x: 40 + (i % 3) * 260, y: 500 + Math.floor(i / 3) * 130 }))
  ], [nodes, bots]);
  const allNodes = useMemo(() => {
    const known = new Set(nodes.map(n => n.id));
    return [...nodes, ...inventory.filter(n => !known.has(n.id))];
  }, [nodes, inventory]);
  const getNode = id => allNodes.find(n => n.id === id);
  const save = () => {
    localStorage.setItem("cash-zone-ai-architecture", JSON.stringify({ nodes, links }));
    setMessage("Architecture enregistrée sur cet appareil.");
    onNotice?.("Architecture de l'environnement IA enregistrée localement.");
  };
  const addLink = () => {
    if (!from || !to || from === to) return setMessage("Choisis deux éléments différents.");
    if (links.some(link => link.from === from && link.to === to)) return setMessage("Cette liaison existe déjà.");
    if (!getNode(from) || !getNode(to)) return setMessage("Un élément de cette liaison est introuvable.");
    setLinks(current => [...current, { id: "link-" + Date.now(), from, to, label: linkLabel.trim() || "connexion" }]);
    setMessage("Liaison ajoutée à la configuration. Elle n'active pas à elle seule une connexion serveur.");
  };
  const runChecks = () => {
    const errors = [];
    links.forEach(link => {
      if (!getNode(link.from) || !getNode(link.to)) errors.push("liaison orpheline");
      if (link.from === link.to) errors.push("liaison circulaire directe");
    });
    const duplicates = links.filter((link, i) => links.findIndex(other => other.from === link.from && other.to === link.to) !== i);
    if (duplicates.length) errors.push("liaisons en double");
    setMessage(errors.length ? "Contrôle : " + [...new Set(errors)].join(", ") + "." : "Contrôle réussi : éléments et liaisons cohérents. Les connexions réelles restent à tester côté serveur.");
  };
  const moveNode = (event, node) => {
    if (!drag || drag.id !== node.id) return;
    const rect = event.currentTarget.closest(".cz-graph-stage").getBoundingClientRect();
    const x = Math.max(8, Math.min(rect.width - 210, event.clientX - rect.left - drag.dx));
    const y = Math.max(8, Math.min(700, event.clientY - rect.top - drag.dy));
    setNodes(current => current.map(item => item.id === node.id ? { ...item, x, y } : item));
  };
  const startDrag = (event, node) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setDrag({ id: node.id, dx: event.clientX - rect.left, dy: event.clientY - rect.top });
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const nodeCenter = id => { const n = getNode(id); return n ? { x: n.x + 95, y: n.y + 38 } : null; };

  return <section className="cz-architecture">
    <div className="cz-architecture-head"><div><span className="cz-arch-kicker">GESTIONNAIRE IA · CARTOGRAPHIE</span><h3>Architecture de l'environnement</h3><p>Visualise les agents, services, mémoires et automatisations. Déplace les blocs et configure leurs liaisons.</p></div><button onClick={save}><Save size={15}/> Enregistrer</button></div>
    <div className="cz-arch-stats"><span><Bot size={14}/> {bots.length} agents recensés</span><span><Cable size={14}/> {links.length} liaisons configurées</span><span><Activity size={14}/> {allNodes.length} éléments visibles</span></div>
    <div className="cz-graph-wrap"><div className="cz-graph-stage" onPointerMove={event => drag && moveNode(event, getNode(drag.id))} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}>
      <svg className="cz-graph-lines" width="100%" height="100%" aria-hidden="true">
        {links.map(link => { const a = nodeCenter(link.from), b = nodeCenter(link.to); return a && b ? <g key={link.id}><path d={`M ${a.x} ${a.y} C ${(a.x+b.x)/2} ${a.y}, ${(a.x+b.x)/2} ${b.y}, ${b.x} ${b.y}`} /><text x={(a.x+b.x)/2} y={(a.y+b.y)/2-7}>{link.label}</text></g> : null; })}
      </svg>
      {allNodes.map(node => { const Icon = ICONS[node.kind] || Bot; return <button key={node.id} className={`cz-graph-node ${selected===node.id?"selected":""}`} style={{left:node.x,top:node.y}} onClick={() => setSelected(node.id)} onPointerDown={event => startDrag(event,node)} onPointerMove={event => drag?.id===node.id && moveNode(event,node)} onPointerUp={() => setDrag(null)}><span className="cz-graph-node-icon"><Icon size={17}/></span><strong>{node.label}</strong><small>{node.detail}</small></button>; })}
    </div></div>
    <div className="cz-arch-controls">
      <div className="cz-arch-panel"><h4><Link2 size={16}/> Créer une liaison</h4><label>Depuis<select value={from} onChange={e=>setFrom(e.target.value)}>{allNodes.map(n=><option key={n.id} value={n.id}>{n.label}</option>)}</select></label><label>Vers<select value={to} onChange={e=>setTo(e.target.value)}>{allNodes.map(n=><option key={n.id} value={n.id}>{n.label}</option>)}</select></label><label>Type de liaison<input value={linkLabel} onChange={e=>setLinkLabel(e.target.value)} maxLength={50}/></label><button onClick={addLink}><Plus size={14}/> Ajouter la liaison</button></div>
      <div className="cz-arch-panel"><h4><LockKeyhole size={16}/> Contrôle OWNER</h4><p>Les liaisons sont des configurations. Aucun secret n'est affiché et aucune permission serveur n'est modifiée depuis ce graphe.</p><button className="secondary" onClick={runChecks}><Check size={14}/> Vérifier l'architecture</button>{selected && <button className="secondary" onClick={()=>{setLinks(current=>current.filter(l=>l.from!==selected&&l.to!==selected));setSelected(null);setMessage("Liaisons de l'élément supprimées.");}}><X size={14}/> Retirer ses liaisons</button>}</div>
    </div>
    <div className="cz-arch-panel cz-arch-link-list"><h4><GitBranch size={16}/> Liaisons configurées</h4>{links.map(link=><div key={link.id}><span>{getNode(link.from)?.label || link.from} → {getNode(link.to)?.label || link.to}</span><small>{link.label}</small><button aria-label="Supprimer la liaison" onClick={()=>setLinks(current=>current.filter(item=>item.id!==link.id))}><X size={14}/></button></div>)}</div>
    {message && <p className="cz-arch-message" role="status">{message}</p>}
    <p className="cz-arch-footnote">Inventaire hybride : bots configurés dans le gestionnaire et services déclarés. La détection des API, dépendances logicielles et statuts de connexion en direct nécessitera des contrôles serveur dédiés.</p>
  </section>;
}
