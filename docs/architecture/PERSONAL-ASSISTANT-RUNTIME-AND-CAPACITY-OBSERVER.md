# CASH ZONE — Runtimes des adjoints IA et orchestrateur de capacité

Date : 6 décembre 2026  
Branche : `feat/personal-agent-runtime-capacity-observer`

## Portée de cette livraison

Cette branche ajoute des composants de code et une migration additive. Elle ne les applique pas au projet Supabase et ne les déploie pas.

### 1. Identifiant commun de mission

- `owner_agent_tasks.mission_id` devient l'identifiant stable de corrélation.
- Pour les tâches dont `task_key` contient déjà un UUID, la migration reprend ce UUID afin de préserver le lien avec les `request_id` historiques.
- Pour les anciennes tâches sans UUID exploitable, la migration reprend l'identifiant de la tâche.
- Les nouveaux événements récupèrent automatiquement le `mission_id` depuis leur tâche via un trigger ; les appels runtime le fournissent également explicitement.
- Le worker transmet le même identifiant au Contremaître, qui le réutilise dans les prompts des spécialistes et de leurs adjoints.

### 2. Adjoint IA personnel

- Le lien principal/adjoint est lu depuis `ai_agent_assistant_links` ; aucun lien existant n'est recréé ou remplacé.
- Le Contremaître appelle séparément les adjoints sélectionnés pour une contre-analyse indépendante du rapport principal.
- Lorsqu'un métier de capacité est sélectionné, le Contremaître collecte les métriques de file et de registre, puis enregistre une observation liée au même `mission_id`.
- Le runtime individuel peut également appeler l'adjoint lié à l'agent affecté à la tâche.
- Chaque appel vérifie `models.select` côté serveur.
- Un adjoint `CONFIGURED` peut être invoqué comme sous-agent supervisé ; cela ne le transforme pas en processus autonome. `DISABLED` et `PLANNED` restent bloqués.
- Si le lien ou la permission est indisponible, l'état est signalé ; aucun succès d'adjoint n'est inventé.

### 3. Orchestrateur de capacité

Nouveau rôle : `agent-capacity-orchestrator`, avec son adjoint `assistant-agent-capacity-orchestrator`.

- Les deux rôles sont insérés dans le registre en `CONFIGURED`, jamais activés par la migration.
- Ils sont également ajoutés au catalogue `owner_agent_specialists` avec `status = ACTIVE` pour être sélectionnables par l'inspecteur. Ce statut de catalogue ne signifie pas que leur runtime est actif : `ai_agent_registry.runtime_status` reste `CONFIGURED`.
- Le runtime mesure la file `REQUESTED`, les tâches `PROCESSING`, les baux actifs et les états des rôles.
- Le plafond observé de deux tâches simultanées correspond à la limite déjà imposée par `owner_agent_claim_task`.
- Chaque observation est conservée dans `owner_agent_capacity_observations`, table RLS, sans accès direct client et avec droits serveur limités à SELECT/INSERT.
- Le mode est contraint en base à `OBSERVE_ONLY`.

L'orchestrateur peut recommander une vérification de file, de dépendances, de baux ou une décision OWNER. Il ne peut pas activer, suspendre, redimensionner, déployer, changer les permissions, augmenter les quotas ou modifier le plafond de concurrence.

## Garde-fous conservés

- JWT, vérification OWNER/AAL2 et résolution du compte OWNER restent dans les passerelles existantes.
- `requireAgentPermission` reste obligatoire avant invocation de modèle.
- Les secrets et la clé `service_role` restent côté serveur.
- Les assistants ne reçoivent aucun droit d'écriture métier.
- Les 27 liens historiques et les liens déjà ajoutés par la réconciliation du manifeste sont conservés.
- Aucune table de portefeuille, transaction, retrait ou solde n'est modifiée.

## Fichiers concernés

- `supabase/migrations/20261206100000_agent_personal_runtime_capacity_observer.sql`
- `supabase/functions/_shared/owner-agent-domains.json`
- `supabase/functions/owner-agent-runtime/index.ts`
- `supabase/functions/owner-agent-worker/index.ts`
- `supabase/functions/owner-control-agent/index.ts`

## État de livraison

- Code poussé sur la branche dédiée : oui.
- Migration appliquée à Supabase : non vérifié / non effectué dans cette livraison.
- Fonctions Edge déployées : non effectué.
- Contrôle statique `scripts/agent-personal-capacity-policy-check.mjs` : exécuté par GitHub Actions, succès sur le SHA `00f38c54c4817d616b3cc12cbf90970d8a7a3d04`.
- Workflow qualité GitHub : succès, incluant `deno check`, tests OWNER/AAL2, contrôle du manifeste, contrôle OBSERVE_ONLY, build et smoke checks.
- Rejeu local de toutes les migrations Supabase : encore en cours au dernier relevé ; résultat non déclaré.
- Tests d'intégration contre Supabase staging : non exécutés ; aucun staging CASH ZONE n'est actuellement connecté.
- Activation des nouveaux rôles : non ; ils restent `CONFIGURED`.
- Validation sur iPhone SE et iPhone 13 : non effectuée.

## Étapes obligatoires avant activation

1. Utiliser une base de staging dédiée. La base `central-blump` n'est pas une base de staging CASH ZONE.
2. Vérifier la migration contre le schéma distant exact et l'historique Supabase ; appliquer d'abord les migrations préalables manquantes, notamment celle qui crée `owner_agent_task_events`.
3. Exécuter les tests SQL et les contrôles de politique dans cette base de staging.
4. Vérifier le journal de mission et les invocations d'adjoints sur une mission de test.
5. Activer le MFA OWNER AAL2 si nécessaire, puis faire approuver séparément toute activation de rôle.
6. Déployer uniquement après revue OWNER et validation des tests.
