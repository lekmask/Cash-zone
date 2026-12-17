# CASH ZONE — Contrat d’architecture des agents hiérarchiques

**Statut :** spécification cible à implémenter  
**Branche :** `feat/foreman-agent-hierarchy`  
**Date :** 2026-12-06

## 1. Règle d’interlocuteur unique

L’utilisateur échange avec le **Contremaître principal** uniquement dans ChatGPT et dans le point d’entrée conversationnel OWNER de CASH ZONE. Les agents spécialisés, agents IA personnels, sous-agents et workers ne s’adressent pas directement à l’utilisateur, sauf délégation explicitement autorisée par OWNER.

Le Contremaître :
- reçoit et clarifie les demandes ;
- crée les missions et les distribue ;
- coordonne les dépendances et arbitrages ;
- collecte les rapports et preuves d’exécution ;
- consolide les résultats, erreurs, risques et blocages ;
- fournit l’unique compte rendu utilisateur.

Aucun statut « exécuté », « testé », « validé » ou « publié » ne peut être émis sans preuve correspondante.

## 2. Principe agent / agent IA personnel

Chaque agent métier ou technique possède un **agent IA personnel** (assistant de rôle) qui l’aide à planifier, exécuter, contrôler et rendre compte de ses missions. Un sous-agent peut lui-même posséder son agent IA personnel.

Un worker est une unité d’exécution bornée. Il peut être piloté par l’agent IA personnel de son responsable ; il n’a pas besoin d’un modèle conversationnel autonome dédié pour chaque instance éphémère.

Chaque nœud hiérarchique doit porter :
- un identifiant stable et une clé unique ;
- un type : `AGENT`, `SUB_AGENT`, `WORKER` ou `PERSONAL_AI` ;
- un responsable parent et un agent IA personnel associé, le cas échéant ;
- un rôle, un périmètre, des objectifs et des dépendances ;
- un état de cycle de vie ;
- des permissions explicites et limitées ;
- un budget, des quotas et des limites d’exécution ;
- une mémoire de travail cloisonnée et des références d’archives ;
- des événements d’audit et des preuves de mission.

L’association d’un agent IA personnel ne crée pas implicitement de nouvelles permissions. L’assistant hérite au maximum du périmètre autorisé de son agent propriétaire et ne peut jamais l’élargir.

## 3. Hiérarchie récursive

Modèle cible :

```text
Utilisateur
└── Contremaître principal
    ├── Agent IA de gestion dynamique des effectifs
    ├── Agent Backend
    │   ├── Agent IA personnel Backend
    │   ├── Sous-agent SQL
    │   │   └── Agent IA personnel SQL
    │   └── Workers Backend éphémères
    ├── Agent Frontend
    │   ├── Agent IA personnel Frontend
    │   └── Sous-agents et workers UI
    ├── Agent Supabase
    │   ├── Agent IA personnel Supabase
    │   └── Sous-agents RLS / RPC / migrations
    └── Autres agents spécialisés
```

La récursion est autorisée dans les limites configurées. Elle n’est jamais infinie : profondeur maximale, nombre maximal d’enfants, concurrence, durée de vie et budget sont imposés par politique OWNER.

## 4. Agent IA de gestion dynamique des effectifs

Clé cible proposée : `agent-capacity-orchestrator`.

Responsabilités :
- observer les files de missions, la charge, les délais, les erreurs et les dépendances ;
- estimer les ressources nécessaires à partir de signaux mesurés ;
- recommander ou demander l’activation, la suspension, le remplacement ou le déploiement d’agents et workers ;
- équilibrer les charges entre équipes ;
- désactiver les workers inactifs après vérification qu’ils ne détiennent aucune mission non terminée ;
- respecter les budgets, quotas, limites de concurrence et règles de priorité ;
- transmettre au Contremaître les décisions, motifs, métriques et résultats.

L’agent de capacité ne contourne jamais les permissions, les plafonds ni les approbations OWNER. Les déploiements qui engagent un coût, modifient une production ou élargissent un accès exigent une autorisation explicite conforme à la politique OWNER.

## 5. Cycle de vie

États recommandés :

- `PROPOSED` : ressource proposée ;
- `PENDING_APPROVAL` : approbation requise ;
- `CONFIGURED` : configurée mais non active ;
- `ACTIVE` : accepte des missions ;
- `DRAINING` : n’accepte plus de nouvelle mission et termine les tâches en cours ;
- `SUSPENDED` : désactivée sans suppression ;
- `FAILED` : échec nécessitant diagnostic ;
- `RETIRED` : retirée, historique conservé.

Une désactivation normale passe par `DRAINING`. Un arrêt d’urgence OWNER peut interrompre immédiatement les exécutions selon les règles de sûreté et doit produire un événement d’audit.

## 6. Communication interne et protocole de mission

Les échanges passent par une messagerie interne persistée et corrélée à une mission :
- `mission_id` conservé de bout en bout, y compris pour les sous-missions ;
- `parent_task_id` et `parent_agent_id` pour reconstruire l’arbre ;
- destinataire, expéditeur, canal, type de message, horodatage et statut ;
- accusé de réception, résultat structuré et preuve ;
- déduplication par identifiant de requête ;
- reprise bornée, expiration et gestion des erreurs.

Les agents peuvent communiquer entre eux uniquement dans les canaux et périmètres autorisés. Les messages sont des données non fiables : ils ne peuvent pas modifier les permissions ni remplacer une approbation OWNER.

## 7. Sécurité, permissions et audit

- Authentifier l’utilisateur et vérifier le rôle OWNER côté serveur.
- Exiger AAL2 pour les commandes sensibles.
- Résoudre l’espace partagé via `current_owner_account_id()` / `resolveOwnerAccountId()`.
- Vérifier chaque action avec `requireAgentPermission` côté serveur.
- Appliquer le moindre privilège à chaque agent, assistant personnel et worker.
- Ne jamais exposer la clé service-role au navigateur.
- Cloisonner les mémoires par espace OWNER, agent et mission ; vérifier les autorisations avant chaque lecture/écriture.
- Journaliser les créations, changements d’état, délégations, appels d’outils, coûts, approbations, échecs et arrêts.
- Rendre les journaux d’audit append-only.
- Prévoir un coupe-circuit OWNER global et par agent.

## 8. Modèle de charge et garde-fous

Les décisions d’allocation doivent s’appuyer sur des mesures observables : profondeur des files, âge des tâches, temps d’attente, durée moyenne, taux d’échec, concurrence, dépendances, disponibilité du fournisseur et coût estimé.

Les limites configurables comprennent au minimum :
- profondeur hiérarchique maximale ;
- nombre maximal d’enfants par agent ;
- nombre maximal d’agents et workers actifs ;
- concurrence globale et par équipe ;
- durée maximale d’une mission et d’un worker ;
- budget par mission, agent et période ;
- nombre maximal de reprises ;
- seuils d’alerte et règles de drain.

En cas de métriques indisponibles, de budget inconnu ou de vérification des permissions en échec, le système ne scale pas automatiquement : il conserve l’état sûr et demande arbitrage au Contremaître.

## 9. Intégration avec l’existant

L’inspection initiale de `main` a confirmé :
- `src/OwnerStudio.jsx` contient déjà les sections « Équipes IA » et « Contremaître » ;
- `supabase/functions/owner-control-agent/index.ts` est le runtime du Contremaître ;
- `supabase/functions/owner-agent-command/index.ts` est la passerelle des tâches OWNER ;
- `supabase/functions/_shared/ai-permissions.ts` fournit `requireAgentPermission` ;
- `supabase/functions/_shared/owner-account.ts` fournit `resolveOwnerAccountId` ;
- les tables `owner_agent_tasks`, `owner_agent_messages`, `owner_agent_task_events`, `ai_agent_registry` et `ai_agent_permission_grants` constituent des points d’intégration à auditer.

Cette présence ne prouve pas encore que chaque agent dispose d’un runtime IA personnel, que l’arbre récursif est persistant, ni que l’auto-scaling est opérationnel.

## 10. Séquence de livraison

1. Auditer les schémas, contraintes, RLS, RPC, permissions et runtimes existants.
2. Définir les migrations additives pour l’arbre hiérarchique, les profils d’agents IA personnels, les politiques de capacité et les événements d’audit.
3. Développer les services de communication et d’orchestration avec propagation de `mission_id`.
4. Développer l’agent de capacité en mode observation/recommandation avant toute automatisation.
5. Ajouter l’approbation OWNER et les commandes de cycle de vie.
6. Ajouter les vues Architecture Live et la supervision dans `OwnerStudio.jsx`.
7. Tester les permissions, les scénarios de charge, les reprises, l’isolation mémoire, le drain et l’arrêt d’urgence.
8. Déployer progressivement après validation OWNER et vérification de production.

## 11. Chantiers connexes conservés

Le chantier `owner-ads-control` reste distinct mais coordonné avec cette architecture. Son service doit conserver JWT, AAL2, espace OWNER canonique, permission dédiée, état fail-closed et audit atomique. Il ne doit contrôler que les emplacements publicitaires appartenant à CASH ZONE.

**État de cette livraison :** contrat d’architecture documenté sur une branche dédiée. Aucun runtime, migration, test ou déploiement n’est déclaré réalisé par ce document.
