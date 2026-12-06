import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink, ListChecks, ShieldCheck } from "lucide-react";

const CHECKS = [
  "Cartographier le comportement et les dépendances",
  "Vérifier le contrat d'entrée et les données attendues",
  "Contrôler les permissions OWNER et le niveau AAL2",
  "Définir les états autorisés et les transitions",
  "Traiter explicitement les erreurs et les reprises",
  "Vérifier l'idempotence et les scénarios concurrents",
  "Ajouter les traces utiles sans exposer de secrets",
  "Écrire les tests unitaires et les cas limites",
  "Exécuter les tests d'intégration en environnement isolé",
  "Documenter le critère d'acceptation et la preuve attendue"
];

const P0_SCOPES = [
  "Contremaître : résolution de l'identité OWNER",
  "Contremaître : prévol d'inspection",
  "Contremaître : distribution des missions",
  "Contremaître : arbitrage entre agents",
  "Contremaître : refus des demandes non autorisées",
  "File : création et validation des tâches",
  "File : réservation atomique des tâches",
  "File : transitions REQUESTED / PROCESSING",
  "File : terminaison COMPLETED / FAILED",
  "File : annulation et remise en attente",
  "Scheduler : authentification des déclenchements",
  "Scheduler : planification et fréquence",
  "Scheduler : absence de double déclenchement",
  "Scheduler : limites de charge et de concurrence",
  "Worker : prévol strict avant réservation",
  "Worker : bail, heartbeat et expiration",
  "Worker : reprise après interruption",
  "Worker : retries et backoff contrôlé",
  "Workers : registre, capacités et autorisations",
  "Chaîne complète : scheduler → file → worker → résultat"
];

const BLOMP_SCOPES = [
  "Blomp : configuration du fournisseur S3",
  "Blomp : endpoint, région et adressage",
  "Blomp : variables serveur et présence des secrets",
  "Blomp : séparation des environnements",
  "Blomp : identité du bucket et préfixes",
  "Blomp : chiffrement avant transfert",
  "Blomp : gestion et rotation des clés",
  "Blomp : redaction des données sensibles",
  "Blomp : format et version des archives",
  "Blomp : métadonnées et index Supabase",
  "Blomp : clés d'objet déterministes",
  "Blomp : unicité et conflits de métadonnées",
  "Blomp : retries et reprise idempotente",
  "Blomp : intégrité et empreintes des objets",
  "Blomp : lecture et vérification des archives",
  "Blomp : restauration dans un espace isolé",
  "Blomp : contrôle OWNER et AAL2",
  "Blomp : double verrouillage des écritures",
  "Blomp : journalisation sans fuite de secrets",
  "Blomp : procédure de reprise et preuve de round-trip"
];

function makeSteps(scopes, prefix) {
  return scopes.flatMap((scope, index) => CHECKS.map((check, checkIndex) => ({
    id: `${prefix}-${index * 10 + checkIndex + 1}`,
    title: `${check} — ${scope.toLowerCase()}`,
    scope,
    status: "À vérifier"
  })));
}

function RoadmapCard({ title, subtitle, steps, appUrl, technicalUrl, guardrail }) {
  const [expanded, setExpanded] = useState(false);
  const firstFive = steps.slice(0, 5);
  const remaining = steps.slice(5);
  return (
    <section className="om-roadmap-card" aria-label={title}>
      <header className="om-roadmap-head">
        <div>
          <span className="om-roadmap-kicker">PLAN DE TRAVAIL · 200 ÉTAPES</span>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        <span className="om-roadmap-total"><ListChecks size={15}/>{steps.length}/200</span>
      </header>
      <ol className="om-roadmap-list">
        {firstFive.map((step, index) => (
          <li key={step.id}>
            <span className="om-roadmap-number">{index + 1}</span>
            <span className="om-roadmap-step">{step.title}</span>
            <span className="om-roadmap-status">{step.status}</span>
          </li>
        ))}
      </ol>
      <button type="button" className="om-roadmap-toggle" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
        {expanded ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
        {expanded ? "Masquer les 195 autres étapes" : "Afficher les 195 autres étapes"}
      </button>
      {expanded && (
        <ol className="om-roadmap-list om-roadmap-extra" start={6}>
          {remaining.map((step, index) => (
            <li key={step.id}>
              <span className="om-roadmap-number">{index + 6}</span>
              <span className="om-roadmap-step">{step.title}</span>
              <span className="om-roadmap-status">{step.status}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="om-roadmap-guardrail"><ShieldCheck size={15}/>{guardrail}</p>
      <footer className="om-roadmap-links">
        <a href={appUrl} target="_blank" rel="noreferrer">Ouvrir CASH ZONE <ExternalLink size={13}/></a>
        <a href={technicalUrl} target="_blank" rel="noreferrer">Suivi technique GitHub <ExternalLink size={13}/></a>
      </footer>
    </section>
  );
}

export default function OwnerTwoRoadmaps() {
  const plans = useMemo(() => ({
    p0: makeSteps(P0_SCOPES, "p0"),
    blomp: makeSteps(BLOMP_SCOPES, "blomp")
  }), []);
  return (
    <section className="om-roadmaps" aria-labelledby="om-roadmaps-title">
      <div className="om-roadmaps-intro">
        <span className="om-eyebrow">CHANTIERS PRIORITAIRES</span>
        <h2 id="om-roadmaps-title">Les deux prochains chantiers</h2>
        <p>400 sous-étapes structurées : cinq visibles par chantier, les 195 restantes se déplient avec la flèche.</p>
      </div>
      <RoadmapCard
        title="P0 · Contremaître, scheduler, file et workers"
        subtitle="Stabiliser la chaîne d'orchestration et prouver son fonctionnement en environnement isolé."
        steps={plans.p0}
        appUrl="https://lekmask.github.io/Cash-zone/"
        technicalUrl="https://github.com/lekmask/Cash-zone/pull/342"
        guardrail="Aucune activation, fusion, publication ou modification de production sans validation OWNER."
      />
      <RoadmapCard
        title="Blomp · Mémoire, archives et restauration"
        subtitle="Préparer le stockage Blomp, vérifier l'intégrité et démontrer le round-trip sans transfert non autorisé."
        steps={plans.blomp}
        appUrl="https://lekmask.github.io/Cash-zone/?owner=1"
        technicalUrl="https://github.com/lekmask/Cash-zone/pull/351"
        guardrail="Lecture seule par défaut : aucun compte, objet, transfert ou écriture Blomp sans validation OWNER."
      />
    </section>
  );
}
