const MARKER = "<!-- cash-zone-general-pr-workflow-agent -->";

const RULES = [
  { key:"database", label:"Base et migrations", match:p=>/^supabase\/migrations\//.test(p) || /\.sql$/i.test(p), guidance:"Vérifier l'ordre, l'idempotence, le replay sur base jetable, la compatibilité et le rollback." },
  { key:"security", label:"Identité, AAL2, RLS et fonctions serveur", match:p=>/supabase\/functions\//i.test(p) || /(auth|rls|permission|security|mfa)/i.test(p), guidance:"Vérifier session, OWNER, AAL2, moindre privilège, fail-closed et absence de fuite." },
  { key:"money", label:"Portefeuille, paiements et récompenses", match:p=>/(wallet|reward|payment|payout|withdraw|offerwall|poker|commission)/i.test(p), guidance:"Exiger idempotence, écritures atomiques, ledger vérifiable, reversals et aucune transaction réelle en CI." },
  { key:"secrets", label:"Secrets et configuration", match:p=>/(^|\/)(\.env(\.|$)|.*secret.*|.*credential.*|.*private.?key.*)/i.test(p), guidance:"Vérifier qu'aucune valeur secrète n'est versionnée, journalisée ou envoyée au navigateur." },
  { key:"workflow", label:"Workflows, CI et livraison", match:p=>/^\.github\/workflows\//.test(p) || /(^|\/)(wrangler|vercel|terraform)/i.test(p), guidance:"Vérifier permissions minimales, déclencheurs, concurrence, environnement cible et absence de publication implicite." },
  { key:"frontend", label:"Interface et accessibilité", match:p=>/\.(jsx|tsx|css|html)$/i.test(p), guidance:"Vérifier iPhone SE/13, navigation clavier, chargement, erreur, vide et responsive." },
  { key:"agents", label:"Agents, workers et orchestration", match:p=>/(agent|worker|scheduler|queue|manifest|registry)/i.test(p), guidance:"Vérifier registre actif, permissions avant claim, leases, anti-rejeu, idempotence et preuves d'exécution." },
  { key:"docs", label:"Documentation et cahier des charges", match:p=>/^docs\//.test(p) || /README|CHANGELOG/i.test(p), guidance:"Vérifier cohérence avec les implémentations, statuts réels, décisions et critères d'acceptation." }
];

function summarize({ pr, files = [], checks = [], workflowRun = null }) {
  const paths = files.map(file => typeof file === "string" ? file : file.filename);
  const sections = RULES.filter(rule => paths.some(rule.match));
  const counts = checks.reduce((acc, check) => {
    const state = String(check.conclusion || check.status || "unknown").toLowerCase();
    acc[state] = (acc[state] || 0) + 1;
    return acc;
  }, {});
  const failed = checks.filter(c => ["failure","timed_out","action_required","cancelled"].includes(String(c.conclusion).toLowerCase()));
  const skipped = checks.filter(c => String(c.conclusion).toLowerCase() === "skipped");
  const pending = checks.filter(c => !c.conclusion && !["completed","neutral"].includes(String(c.status).toLowerCase()));
  const riskyPaths = paths.filter(p => /(^|\/)(\.env(\.|$)|.*service.?role.*|.*private.?key.*)$/i.test(p));
  const lines = [
    "## Agent général CASH ZONE — PR & Workflows",
    "",
    "**Nature :** contrôle déterministe de coordination. Il prépare la revue et agrège les statuts ; il ne remplace pas la revue humaine.",
    "",
    `- PR : #${pr.number} — ${pr.title}`,
    `- Branche : ${pr.head?.ref || "inconnue"} → ${pr.base?.ref || "inconnue"}`,
    `- Commit examiné : ${pr.head?.sha || "inconnu"}`,
    `- Fichiers modifiés : ${paths.length}`,
    `- Ajouts / suppressions : ${files.reduce((n,f)=>n+(f.additions||0),0)} / ${files.reduce((n,f)=>n+(f.deletions||0),0)}`,
    "",
    "### Domaines à contrôler",
    ...(sections.length ? sections.map(s=>`- [ ] **${s.label}** — ${s.guidance}`) : ["- [ ] Aucun domaine identifié par les règles de nommage ; revue manuelle nécessaire."]),
    "",
    "### État des contrôles GitHub",
    `- Checks observés : ${checks.length}`,
    `- Résumé : ${Object.entries(counts).map(([k,v])=>`${k}=${v}`).join(", ") || "aucun check disponible"}`,
    `- Échecs : ${failed.length}`,
    `- Ignorés / skipped : ${skipped.length}`,
    `- En attente : ${pending.length}`,
    ...(failed.length ? failed.map(c=>`- ❌ ${c.name || c.context}: ${c.conclusion}`) : []),
    ...(skipped.length ? skipped.map(c=>`- ⚠️ ${c.name || c.context}: skipped — ne vaut pas validation.`) : []),
    ...(workflowRun ? [`- Dernier workflow : ${workflowRun.name || workflowRun.workflow_name || "inconnu"} — ${workflowRun.conclusion || workflowRun.status}`] : []),
    "",
    "### Vigilance",
    ...(riskyPaths.length ? riskyPaths.map(p=>`- ⚠️ Chemin sensible à examiner : \`${p}\``) : ["- Aucun chemin manifestement sensible détecté par les règles automatiques."]),
    "",
    "### Décision de l'agent",
    failed.length ? "- **Bloqué :** au moins un contrôle a échoué." :
      pending.length ? "- **En cours :** des contrôles sont encore en attente." :
      skipped.length ? "- **À compléter :** des contrôles sont ignorés ; ils ne sont pas considérés comme réussis." :
      checks.length ? "- **Pré-revue :** les checks observés sont terminés ; une revue humaine reste requise." :
      "- **Indéterminé :** aucun check CI exploitable n'a été trouvé.",
    "- Aucun merge, auto-merge, approbation de revue, re-run de workflow ou déploiement n'est déclenché.",
    "- Les migrations, paiements, droits OWNER/AAL2 et changements de production exigent une décision humaine distincte.",
    "",
    "_Agent général en lecture seule ; aucun secret, contenu de secret ou jeton n'est collecté._"
  ];
  return MARKER + "\n" + lines.join("\n");
}

module.exports = { MARKER, RULES, summarize };
