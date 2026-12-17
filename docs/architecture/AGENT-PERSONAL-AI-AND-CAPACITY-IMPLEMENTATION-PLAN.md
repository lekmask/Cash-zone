# CASH ZONE — Plan d'extension des agents IA personnels et de l'orchestration de capacité

**Branche de travail :** `feat/foreman-agent-hierarchy`  
**Référence :** contrat `AGENTS-HIERARCHY-AND-CAPACITY-ORCHESTRATION.md`  
**Statut :** audit documentaire et plan d'implémentation ; aucun runtime ajouté dans ce commit.

## 1. État de départ constaté dans `main`

L'architecture ne part pas de zéro :

- `docs/AI-AGENT-GOVERNANCE.md` décrit 57 rôles déclarés : Contremaître principal, Contremaître adjoint, spécialistes IA, agents classiques et adjoints IA dédiés.
- `supabase/migrations/20261203062651_ai_agent_assistant_links.sql` crée `ai_agent_assistant_links`, relation persistée entre un assistant IA et son agent principal.
- `supabase/migrations/20261203062718_seed_ai_agent_assistant_links.sql` rétablit 27 relations assistant/principal.
- `supabase/functions/_shared/owner-agent-domains.json` est le manifeste des rôles et de leurs relations `assistant_of` / `supervisor_key`.
- `supabase/functions/owner-agent-worker/index.ts` vérifie JWT, OWNER, AAL2, espace OWNER canonique, état ACTIVE d'Automation et du Contremaître, permissions puis inspection d'architecture avant de réclamer une tâche.
- `supabase/migrations/20261205240000_owner_agent_orchestration_runtime.sql` ajoute un journal d'événements et un registre d'invocations du runtime.
- Les RPC de claim de tâches utilisent des leases bornées ; elles sont le point d'intégration pour le cycle de vie des workers.

**Interprétation exacte :** les 27 relations et les rôles IA sont configurés/persistés dans le dépôt. Ils ne prouvent pas que chaque assistant est un processus autonome, qu'il dispose d'une boucle d'exécution individuelle, ni que les relations sont récursives au-delà de l'assistant d'un agent principal.

## 2. Cible fonctionnelle

### 2.1 Un interlocuteur utilisateur

Le Contremaître principal (`owner-control-agent`) est l'unique point d'entrée utilisateur. Tous les rapports d'agents, sous-agents, assistants personnels et workers remontent vers lui. Les interfaces OWNER doivent afficher un compte rendu consolidé, pas ouvrir des canaux directs concurrents vers chaque agent.

### 2.2 Agent IA personnel pour chaque agent

Conserver les 27 liens existants et les réconcilier avec le manifeste. Étendre ensuite le modèle à toute nouvelle relation parent/enfant :
- un agent métier possède un assistant IA personnel identifié ;
- un sous-agent peut posséder son propre assistant IA personnel ;
- l'assistant possède une identité, un contexte de travail isolé, des objectifs et une trace d'exécution ;
- l'assistant ne reçoit jamais plus de permissions que l'agent propriétaire ;
- les liens parent/enfant doivent être sans cycle et appartenir au même espace OWNER ;
- la suppression logique ou le retrait d'un agent doit préserver l'historique et les références d'audit.

Les assistants personnels sont des rôles logiques associés à des runtimes ; leur présence dans le manifeste ne doit pas être assimilée à un runtime actif.

### 2.3 Sous-agents et workers

Un arbre de mission doit être reconstruit avec au minimum :
- `mission_id` stable transmis à tous les descendants ;
- `parent_task_id`, `parent_agent_key`, `agent_key`, `assistant_agent_key` ;
- type de nœud (`AGENT`, `SUB_AGENT`, `WORKER`) ;
- responsable, statut, lease, tentative, échéance ;
- résultat structuré, preuve et code d'erreur.

Les workers sont des unités d'exécution bornées et éphémères. Un worker n'exige pas un modèle conversationnel indépendant à chaque instanciation : il est encadré par l'assistant IA personnel de son agent responsable.

## 3. Nouvel agent : gestion dynamique des effectifs

Clé cible : `agent-capacity-orchestrator`.

Phase initiale obligatoire : `OBSERVE_ONLY`. Il collecte les métriques et émet des recommandations, sans activer, désactiver ou déployer de ressource.

Métriques minimales :
- profondeur et âge de la file ;
- nombre de tâches en attente/en cours et durée des leases ;
- temps d'attente et durée d'exécution par domaine ;
- taux d'échec, retries et tâches bloquées ;
- dépendances, capacité fournisseur et concurrence disponible ;
- coûts estimés et budget restant.

Après validation OWNER distincte, une phase contrôlée peut autoriser des transitions limitées. Les limites doivent être appliquées côté serveur, pas seulement dans l'interface : profondeur hiérarchique, fan-out, agents actifs, workers concurrents, durée, retries, budget par mission/agent/période et plafond de coût.

## 4. Cycle de vie

- `PROPOSED` : recommandation.
- `PENDING_APPROVAL` : approbation OWNER attendue.
- `CONFIGURED` : inscrit mais inactif.
- `ACTIVE` : accepte des tâches.
- `DRAINING` : n'accepte plus de nouvelle tâche, termine les leases valides.
- `SUSPENDED` : inactif, configuration et historique conservés.
- `FAILED` : diagnostic requis.
- `RETIRED` : retiré sans purge de l'audit.

Le drain est le mécanisme normal de désactivation. L'arrêt d'urgence OWNER est séparé et audité.

## 5. Sécurité

Réutiliser les contrôles réellement présents :
- authentification JWT par `auth.getUser(token)` ;
- contrôle du rôle OWNER ;
- AAL2 pour les commandes sensibles ;
- résolution par `resolveOwnerAccountId()` ;
- vérification des permissions via `requireAgentPermission()` ;
- service-role côté serveur uniquement ;
- RLS et GRANT explicites ;
- audit append-only ;
- validation de l'état du registre avant claim/exécution.

Les assistants personnels héritent d'un plafond de permissions calculé côté serveur. Les messages inter-agents sont des données non fiables et ne peuvent pas accorder de droits ni satisfaire une approbation OWNER.

## 6. Étapes de réalisation

1. **Audit de compatibilité** : inventaire exhaustif du manifeste, des 27 liens, des types d'agents, des permissions, des RPC, des leases et des fonctions déployées ; identifier les écarts entre configuration et runtimes.
2. **Modèle hiérarchique additif** : définir les relations parent/enfant récursives, les contraintes anti-cycle, l'association assistant personnel et les vues de supervision. Préserver les données existantes et migrer les 27 liens sans duplication.
3. **Runtime personnel** : adapter le dispatcher pour invoquer l'assistant du bon agent, propager `mission_id`, appliquer son plafond de permissions et consolider le rapport vers le Contremaître.
4. **Orchestrateur en observation** : calculer la charge et produire des recommandations auditables sans changement d'état.
5. **Commandes de capacité** : ajouter après approbation OWNER les transitions ACTIVE/DRAINING/SUSPENDED, quotas, budgets, arrêt d'urgence et audit transactionnel.
6. **Interface OWNER** : arbre Architecture Live, assistants associés, charge, files, leases, coûts, alertes et commandes autorisées.
7. **Validation** : tests de migration, anti-cycle, propagation mission, isolation mémoire, escalade de permissions, concurrence, drain, arrêt d'urgence et budgets.
8. **Publication progressive** : seulement après revue OWNER, tests concluants et vérification de l'environnement cible.

## 7. Chantiers parallèles

Le chantier `owner-ads-control` reste distinct et doit suivre son propre contrat JWT/OWNER/AAL2/espace canonique/permission dédiée/audit atomique. L'orchestrateur de capacité ne doit pas être autorisé à modifier les réglages publicitaires sans une permission explicite et une approbation OWNER dédiée.

## 8. État de livraison

Ce document formalise le plan et les constats de dépôt. Il n'ajoute pas de tables, RPC, Edge Functions, assistants actifs ni mécanisme d'auto-scaling. Aucun test ou déploiement n'est déclaré.
