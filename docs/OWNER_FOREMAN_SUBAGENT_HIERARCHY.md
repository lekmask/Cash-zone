# CASH ZONE — Hiérarchie de contremaître, agents métiers et sous-agents

## Objectif

Faire travailler les spécialistes en équipes hiérarchiques. Le contremaître OWNER reçoit la mission, la découpe, affecte les lots aux chefs d'équipe métiers, puis chaque chef d'équipe délègue plusieurs sous-tâches indépendantes à ses petits agents. Les résultats remontent par niveaux jusqu'au contremaître, qui arbitre les conflits et remet un seul plan vérifiable à l'OWNER.

Cette architecture ne prétend pas que les modèles possèdent des diplômes. Leur niveau est évalué par leurs preuves, leurs tests, leurs contrats et leurs taux de réussite.

## Organigramme

```text
OWNER (décisionnaire humain)
  |
  +-- CONTREMAÎTRE / ORCHESTRATEUR OWNER
       |-- planifie, priorise, suit les dépendances
       |-- attribue les ressources et arbitre les conflits
       |-- vérifie les checkpoints et demande les validations OWNER
       |
       +-- Chef GitHub & Code
       |    |-- sous-agent audit fichiers / dépendances
       |    |-- sous-agent CI / tests / qualité
       |    +-- sous-agent branches / PR / conflits
       |
       +-- Chef Supabase & Données
       |    |-- sous-agent PostgreSQL / schémas
       |    |-- sous-agent RLS / permissions
       |    +-- sous-agent Edge Functions / migrations
       |
       +-- Chef Cloud & DevOps
       |    |-- sous-agent Cloudflare / Workers
       |    |-- sous-agent Vercel / déploiements
       |    +-- sous-agent Google Cloud / IAM / WIF
       |
       +-- Chef Sécurité & Conformité
       |    |-- sous-agent secrets / identité
       |    |-- sous-agent menaces / abus
       |    +-- sous-agent confidentialité / conformité
       |
       +-- Chef Architecture & QA
            |-- sous-agent contrats API / schémas
            |-- sous-agent tests de concurrence
            +-- sous-agent performance / non-régression
```

## Règles de délégation

1. Un chef d'équipe peut créer plusieurs sous-tâches en parallèle uniquement si elles sont indépendantes.
2. Chaque sous-agent reçoit un périmètre fermé, une entrée versionnée, un résultat attendu et un critère d'acceptation.
3. Les sous-agents sont consultatifs par défaut. Ils ne peuvent pas lancer d'autres agents à l'infini : profondeur maximale recommandée de 2 niveaux (contremaître → chef → sous-agent).
4. Un chef rassemble et contrôle les résultats de ses sous-agents avant de rendre un rapport au contremaître.
5. Le contremaître déduplique les propositions, tranche les divergences, calcule le chemin critique et débloque les tâches dépendantes après validation.
6. Aucun sous-agent ne modifie un fichier ou une ressource sans tâche attribuée et verrou serveur valide.
7. Un verrou est pris sur la ressource canonique (ex. `repo:lekmask/Cash-zone:path:src/App.jsx`), possède un bail expirant, un propriétaire et un identifiant de tâche.
8. Deux agents peuvent travailler en parallèle sur des ressources distinctes. Les tâches touchant le même fichier, la même migration ou le même service sont sérialisées.
9. Chaque sortie inclut les preuves consultées, les incertitudes, les risques, les fichiers concernés et le checkpoint demandé.
10. Le contremaître ne peut pas s'auto-approuver : les actions sensibles nécessitent l'approbation OWNER.

## Contrat standard d'une tâche

```json
{
  "task_key": "CZ-SUPABASE-RLS-001",
  "parent_task_key": "CZ-OWNER-SECURITY-001",
  "agent_id": "supabase-rls-auditor",
  "role": "subagent",
  "scope": ["supabase/policies", "public schema"],
  "input_schema_version": "v1",
  "depends_on": [],
  "resource_keys": ["supabase:project:gsybqmxspsuvtypmhtwr:rls"],
  "priority": 90,
  "expected_output": "RLS findings with evidence and remediation proposals",
  "acceptance": ["all findings cite an object/policy", "no live changes"],
  "checkpoint": "CZ-SECURITY-REVIEW"
}
```

## Pipeline de travail

- `CZ-PLAN-001` — contremaître produit un graphe de tâches et leurs dépendances.
- `CZ-SPLIT-002` — chefs d'équipe découpent les lots en sous-tâches atomiques.
- `CZ-LOCK-003` — service serveur attribue les tâches et réserve les ressources atomiquement.
- `CZ-EXEC-004` — sous-agents travaillent en sandbox isolée avec outils explicitement autorisés.
- `CZ-MERGE-005` — chef d'équipe agrège, déduplique et vérifie les livrables.
- `CZ-QA-006` — QA exécute tests, analyse statique, tests de concurrence et non-régression.
- `CZ-SECURITY-007` — sécurité vérifie les permissions, les secrets et les frontières.
- `CZ-FOREMAN-008` — contremaître arbitre, documente les preuves et présente la proposition.
- `CZ-OWNER-009` — approbation humaine explicite pour les opérations sensibles.
- `CZ-RELEASE-010` — préparation de livraison après validation seulement.

## Limites et garde-fous

- Profondeur et nombre de sous-agents bornés pour éviter les boucles et la multiplication incontrôlée des coûts.
- Budget de tokens, durée maximale, nombre de retries et arrêt d'urgence configurables par mission.
- Idempotency key sur chaque tâche et chaque action d'outil.
- Sorties des sous-agents considérées comme données non fiables : elles ne peuvent pas changer les règles système ni accorder des permissions.
- Aucun secret dans les prompts, résultats, logs ou journaux de tâches.
- Les agents ne modifient jamais directement soldes, portefeuilles, paiements, retraits, rôles OWNER, clés, IAM ou production.
- Les migrations restent des propositions jusqu'à revue et approbation OWNER.
- Les outils GitHub/Supabase/Cloud sont séparés par capacités et permissions minimales.
- Google Cloud reste en mode analyse tant que l'authentification et les permissions effectives n'ont pas été vérifiées.

## État d'implémentation

| Capacité | État |
|---|---|
| Cinq spécialistes métiers consultatifs | Prototype dans PR #63 |
| File de tâches et verrous proposés | Migration en revue dans PR #64 |
| Hiérarchie contremaître → chefs → sous-agents | Spécification dans cette PR |
| Délégation persistante entre niveaux | À implémenter |
| Verrous atomiques serveur et worker | À implémenter et tester |
| Sandboxes d'exécution et outils par capacité | À implémenter |
| Tests de charge, concurrence et sécurité | Bloquants avant activation |
| Approbation OWNER et journal d'audit | Obligatoires avant exécution réelle |

La présente spécification décrit la cible. Elle ne prétend pas que la délégation hiérarchique ou l'exécution autonome sont déjà activées.
