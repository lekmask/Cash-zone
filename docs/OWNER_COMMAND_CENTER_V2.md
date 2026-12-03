# CASH ZONE — Command Center OWNER v2

Date: 3 décembre 2026  
Statut: spécification d'évolution, branche dédiée, non déployée  
Périmètre: agent général relié au compte maître OWNER, orchestration des workflows et supervision des agents.

## 1. Vision produit

Le Contremaître OWNER devient le système nerveux de CASH ZONE. L'OWNER parle à un seul interlocuteur; celui-ci transforme une intention en plan vérifiable, répartit le travail, surveille l'exécution, consolide les preuves et demande une décision humaine uniquement lorsqu'elle est nécessaire.

Le Command Center n'est pas une nuée de bots qui se donnent des droits entre eux. C'est un orchestrateur gouverné, avec des agents spécialisés temporaires, des tâches durables, des permissions explicites et une piste d'audit.

Principes:
- Une seule autorité humaine: le compte maître OWNER.
- Un seul coordinateur logique: Contremaître OWNER.
- Des agents spécialisés éphémères, activés selon le besoin; pas 200 processus permanents.
- Les agents ne peuvent jamais augmenter leurs propres permissions.
- Toute action est traçable, limitée dans le temps et idempotente.
- Le mode gratuit est prioritaire: aucune ressource payante, aucun nouveau fournisseur ou crédit IA sans approbation explicite.

## 2. Expérience OWNER

### 2.1 Le canal maître

Le compte OWNER dispose d'une conversation persistante avec le Contremaître. Chaque message peut être:
- une question (réponse immédiate avec sources et niveau de confiance);
- un objectif (création d'un plan et de tâches);
- une demande d'audit (collecte de preuves, sans écriture);
- une demande de correction (proposition de patch sur branche isolée);
- une demande de publication (préparation, contrôles, puis approbation).

Le Contremaître reformule les objectifs ambigus, expose les hypothèses, indique ce qu'il peut faire sans risque et ne prétend jamais qu'une action a réussi avant d'avoir reçu la confirmation de l'outil concerné.

### 2.2 Carte de mission

Chaque mission reçoit un identifiant et contient:
- objectif, contexte et critères d'acceptation;
- priorité P0 à P3 et date d'échéance éventuelle;
- tâches enfants et dépendances sous forme de graphe;
- agents responsables et périmètre de permission;
- ressources verrouillées et budget/quotas estimés;
- état, tentatives, checkpoints et preuve de résultat;
- décisions OWNER, approbations et historique append-only.

L'OWNER peut mettre en pause, annuler, relancer ou reprioriser une mission. Les dépendances empêchent qu'une tâche démarre trop tôt.

### 2.3 Centre de décision

Une boîte «À valider» rassemble les actions sensibles. Chaque demande montre:
- l'action exacte et la cible;
- le diff ou aperçu avant/après;
- le risque et les conséquences possibles;
- les tests déjà passés et ceux qui manquent;
- le délai de validité de l'approbation.

Une approbation est liée à une empreinte précise de la proposition. Si le diff change, l'approbation devient caduque. Pas d'approbation générale permanente.

## 3. Hiérarchie des agents

1. **OWNER** — décide, définit les priorités, approuve.
2. **Contremaître** — planifie, délègue, arbitre, consolide, surveille.
3. **Chefs de pôle** — code/produit, données/Supabase, cloud/DevOps, sécurité/conformité, QA/architecture, recherche/partenariats.
4. **Spécialistes** — activés à la demande: frontend, Telegram, mobile, auth/OAuth, RLS, comptabilité wallet, récompenses, fraude, conformité poker, observabilité, tests, documentation, etc.
5. **Validateurs indépendants** — challengent le résultat d'un agent différent avant livraison.

Chaque agent reçoit seulement le contexte nécessaire à sa tâche. Les réponses d'agents, documents externes et résultats de recherche sont des données non fiables; ils ne peuvent pas modifier les règles du système.

### Débat contradictoire

Pour une décision technique importante, le Contremaître peut lancer:
- un agent «constructeur» qui propose la solution;
- un agent «critique» qui cherche les failles et scénarios d'échec;
- un agent «gardien» qui vérifie sécurité, coûts et conformité;
- un arbitre qui compare les arguments et cite les preuves.

Le débat ne remplace ni les tests ni l'approbation OWNER.

## 4. Workflow général — cycle de vie

États recommandés:
`DRAFT → TRIAGED → PLANNED → READY → RUNNING → REVIEW → DONE`

États alternatifs:
`BLOCKED`, `NEEDS_OWNER_APPROVAL`, `FAILED`, `CANCELLED`, `PAUSED`.

Cycle:
1. **Comprendre**: classifier la demande et demander une seule précision si indispensable.
2. **Inspecter**: lire l'état réel du dépôt, des services et des contraintes disponibles.
3. **Planifier**: produire un graphe de tâches, identifier les dépendances et ressources.
4. **Répartir**: assigner des agents spécialisés avec permissions minimales.
5. **Exécuter**: utiliser des adaptateurs limités; heartbeat, leases et checkpoints.
6. **Contrôler**: tests automatiques et validation indépendante.
7. **Présenter**: rapport concis, preuves, écarts, risques et décision requise.
8. **Apprendre**: enregistrer uniquement les décisions durables et les résultats autorisés.

Chaque tâche doit avoir un résultat observable. «Agent terminé» n'est pas une preuve; un commit, un test, un rapport signé ou une vérification d'état en est une.

## 5. Mémoire en trois couches

### Mémoire privée
Contexte propre à l'OWNER et à chaque agent: préférences, tâches précédentes, erreurs déjà rencontrées. Jamais visible par un autre agent sans autorisation.

### Mémoire de projet partagée
Faits stables et non sensibles: architecture, conventions, décisions approuvées, liens de documentation, contrats API, incidents résolus. Écriture append-only ou versionnée; chaque élément porte auteur, date, source, niveau de confiance et durée de révision.

### Mémoire temporaire de mission
Contexte minimal nécessaire à une mission, avec expiration automatique. Les secrets, mots de passe, données bancaires, contenus privés sans rapport et tokens ne sont jamais mémorisés dans les prompts.

Une mémoire ancienne ou contradictoire est marquée «à confirmer» et ne devient jamais une vérité simplement parce qu'elle est retrouvée.

## 6. Permissions et niveaux d'autonomie

### Niveaux
- **L0 — Observer**: lecture des informations explicitement autorisées.
- **L1 — Conseiller**: rapports, plans, simulations et recommandations.
- **L2 — Préparer**: patchs sur branches dédiées, tests et previews non productives.
- **L3 — Exécuter après approbation**: action précise, temporaire, liée à une empreinte de diff.
- **L4 — Production**: jamais autonome; validation OWNER explicite, MFA fraîche, garde-fous et procédure de retour arrière.

### Permissions par capacité
Les permissions sont des capacités atomiques, jamais des rôles «admin» génériques. Exemples: `github.read`, `github.branch.write`, `supabase.schema.read`, `supabase.migration.propose`, `deploy.preview`, `deploy.production`, `wallet.read`.

Les capacités critiques suivantes restent interdites aux agents:
- lecture de secrets en clair et auto-attribution de permissions;
- modification des soldes, écritures de portefeuille ou transactions;
- émission de retraits, paiements ou cartes cadeaux réelles;
- activation de poker en argent réel ou contournement KYC/AML;
- suppression de données ou changement IAM global;
- déploiement production sans approbation OWNER dédiée.

## 7. Fiabilité et coordination multi-agents

- File durable et réservation atomique par lease.
- Verrous de ressources pour éviter deux modifications concurrentes.
- Clés d'idempotence pour empêcher les doubles exécutions.
- Heartbeats, timeout, retry borné et dead-letter queue.
- Checkpoints afin de reprendre une mission sans recommencer les étapes terminées.
- Plafond de concurrence réglable par OWNER; valeur effective bornée par les quotas serveur.
- Priorités équitables pour éviter qu'une mission monopolise tous les agents.
- Coupe-circuit global et par domaine; mode lecture seule en cas d'incident.
- Validation indépendante pour les changements de code, schéma ou sécurité.

Les deux flux de travail/appareils A et B restent isolés. Le Contremaître peut partager les tâches et livrables explicitement autorisés, jamais leurs mémoires privées par défaut.

## 8. Observabilité et tableau de bord

Le Command Center doit afficher les états réels, jamais des compteurs fictifs:
- missions ouvertes, bloquées, en cours et terminées;
- agents disponibles, sollicités, en erreur ou inactifs;
- dernier heartbeat et durée des leases;
- tâches par priorité et dépendances;
- décisions OWNER en attente;
- tests, commits, previews et preuves liés à chaque mission;
- quotas consommés et coût estimé/réel lorsqu'une source fiable existe;
- incidents, retries, délais et taux de réussite.

Chaque statut doit indiquer sa provenance: base Supabase, GitHub Actions, connecteur ou simple préférence locale. Une fonctionnalité non branchée est affichée «à construire», pas «active».

## 9. Intelligence proactive — innovations

### Radar de santé
Analyse périodique des signaux disponibles: échecs CI, fonctions indisponibles, migrations divergentes, erreurs d'auth, tâches bloquées et quotas. Le radar crée des alertes et propositions; il ne modifie rien.

### Simulateur «et si ?»
Avant un changement, le Contremaître génère un scénario: fichiers touchés, dépendances, risques, tests, coût, retour arrière. Les simulations sont explicitement marquées comme simulations, pas comme tests exécutés.

### Mémoire des décisions
Chaque décision approuvée devient une fiche versionnée avec raison, alternatives rejetées, périmètre et date de révision. Le Contremaître vérifie les nouvelles propositions contre ces décisions.

### Détecteur de doublons et de conflits
Avant de lancer une mission, recherche les PR, branches, tâches et travaux existants. Si deux agents visent la même ressource, il fusionne les plans ou sérialise les écritures.

### Rapport de fin de journée
Synthèse: ce qui a réellement changé, ce qui a été vérifié, ce qui reste bloqué, les risques et les trois prochaines priorités. Pas d'envoi externe tant qu'un canal de notification n'a pas été autorisé.

### Mode panne
Si le modèle, Supabase ou un connecteur tombe: arrêt des écritures, conservation de la file, message explicite à l'OWNER, reprise depuis le dernier checkpoint après vérification.

## 10. Architecture technique cible

- **Interface**: OwnerStudio / Command Center, conversation maître, mission board, centre d'approbation, journal et radar.
- **API d'orchestration**: Edge Functions authentifiées OWNER + AAL2, validation stricte des entrées, CORS allowlist.
- **Orchestrateur**: planificateur déterministe, file de tâches, leases, verrous, checkpoints, règles de priorité.
- **Registre**: agents, capacités et permissions; géré côté serveur seulement.
- **Adaptateurs**: GitHub, Supabase, Cloudflare, Vercel et recherche web, chacun avec scopes distincts et allowlists.
- **Journal d'audit**: événements append-only, acteur, mission, agent, ressource, empreinte, résultat et approbation.
- **Mémoire**: séparation stricte des scopes privé, partagé et temporaire.
- **Modèles IA**: fournisseur configurable côté serveur; aucun secret dans le navigateur; mode dégradé si le modèle est indisponible.

Aucun nouvel outil, fournisseur, stockage ou worker payant ne doit être activé par défaut. Réutiliser les ressources existantes et des exécutions ponctuelles avant d'envisager des workers permanents.

## 11. Déploiement progressif sans coût supplémentaire

### Phase A — Gouvernance et UX (sans changement de production)
- Finaliser les statuts, contrats JSON et schéma des événements.
- Distinguer visuellement «actif», «connecté mais désactivé», «prévu».
- Ajouter le centre de décision et la vue de mission à l'interface.
- Tests unitaires de machine d'états et de permissions.

### Phase B — Orchestration durable en staging/local
- Réconcilier toutes les migrations avec l'historique distant.
- Tests de concurrence, leases, expiration, reprise, idempotence et dépendances.
- Ajouter kill switch, limites de tentatives et plafonds.
- Ne pas appliquer de migration au projet de production sans revue et accord distinct.

### Phase C — Adaptateurs en lecture seule
- GitHub: lecture, comparaison, checks et création de branche uniquement si autorisé.
- Supabase: inspection de schéma, fonctions et état, jamais d'écriture financière.
- Cloud: lecture d'état et logs.
- Produire des preuves liées aux missions.

### Phase D — Préparation de changements
- Branches dédiées, patchs minimaux, tests et previews.
- Validation par un agent critique indépendant.
- Centre d'approbation OWNER avec empreinte du diff.

### Phase E — Autonomie limitée
- Activer uniquement les workflows à faible risque, explicitement autorisés.
- MFA fraîche pour toute action privilégiée.
- Production, migrations, secrets, IAM et opérations financières restent sous contrôle humain.

## 12. Critères d'acceptation

Le Command Center v2 n'est prêt que si:
1. Un message OWNER crée une mission traçable et un plan lisible.
2. Les tâches sont liées par dépendances et ne se chevauchent pas sur une ressource verrouillée.
3. Une panne n'entraîne ni perte de tâche ni double exécution.
4. Les agents ne peuvent pas lire les mémoires d'autres agents sans grant.
5. Les permissions sont vérifiées côté serveur à chaque action.
6. Une approbation devient invalide si la proposition change.
7. Les indicateurs distinguent données réelles et simulations.
8. Le kill switch bloque immédiatement toute nouvelle exécution.
9. Les tests prouvent l'isolation OWNER, des deux flux et des données financières.
10. Aucune dépense ni action de production ne survient implicitement.

## 13. État constaté au moment de la rédaction

- L'interface OwnerStudio et l'onglet Contremaître existent sur `main`; les réglages expérimentaux visibles dans l'interface sont locaux à la session et ne constituent pas des paramètres serveur persistants.
- `owner-control-agent` et `owner-architecture-inspector` sont déployés sur le projet Supabase connecté. Leur présence ne prouve pas que tous les secrets d'IA sont configurés ou que le modèle répond effectivement.
- La file et les fonctions de réservation de tâches existent dans le dépôt; le worker `owner-agent-worker` n'est pas déployé dans le projet Supabase au dernier contrôle.
- Les registres et permissions de gouvernance existent dans les migrations du dépôt; ils ne doivent pas être considérés comme opérationnels en production sans vérifier leur présence distante et leurs tests.
- Le proxy de recherche externe sécurisé n'est pas construit/déployé; le worker de recherche reste bloqué tant que ce prérequis n'est pas satisfait.
- Les profils de spécialistes du manifeste ne sont pas des processus persistants. Aucun chiffre d'agents actifs ne doit être extrapolé du nombre de profils.

## 14. Décision d'architecture recommandée

Construire d'abord une boucle fiable **OWNER → Contremaître → Mission → Agents → Preuves → Validation OWNER**. La persistance, la sécurité, les reprises et la vérité des statuts valent davantage qu'un grand nombre de bots simultanés. Une orchestration de 5 à 12 spécialistes ciblés, bornée par les quotas réels, est préférable à 200 workers permanents et coûteux.
