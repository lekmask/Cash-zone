# CASH ZONE — Readiness du Contremaître et de l'orchestration

Relevé actualisé le 9 décembre 2026. GitHub et Supabase ont été consultés en lecture seule. Les changements de code et documents restent isolés sur `integration/cash-zone-finalisation`. Ce document n'autorise ni activation ni opération de production.

## Décision

**BLOQUÉ — préparation uniquement.** Ne pas activer les agents, ne pas traiter la mission P0 historique et ne pas déployer le runtime.

La mission `f76b445e-53e9-46dc-b3f0-492ef7f3a98d` reste `REQUESTED`, `attempt_count=0`, sans verrou ni bail. Les deux messages liés restent `QUEUED` et portent déjà ce `task_id` :
- `deef87f6-3596-4c21-b915-d446f782c593` (`TASK`)
- `d35b3982-e453-469a-af6b-3a6674cf00df` (`MESSAGE`)

Aucun replay, bridge, cancel, retry ou mutation de ces trois enregistrements n'est autorisé dans le cadre de cet audit.

## État Supabase distant — constat direct

Projet `cash-zone` (`gsybqmxspsuvtypmhtwr`), région `eu-west-3`, statut `ACTIVE_HEALTHY`.

- Historique distant : 62 migrations ; dernière version `20261206000122`.
- Edge Functions : 17 fonctions actives recensées.
- Présentes : `owner-agent-worker` v7, `owner-control-agent` v26, `ai-permission-control` v6.
- Absentes : `owner-agent-command`, `owner-agent-runtime`, `owner-agent-scheduler`.
- Schéma distant manquant : `source_device`, `requested_by`, tables `owner_agent_task_events`, `owner_agent_runtime_runs`, `owner_agent_scheduler_runs`, RPC `owner_agent_owner_submit_task` et `owner_agent_owner_transition_task`.
- `automation` : enabled=true, runtime_status=`PLANNED`, execution_mode=`DETERMINISTIC`.
- `owner-control-agent` : enabled=true, runtime_status=`CONFIGURED`, execution_mode=`CONSULTATIVE`.

Ces statuts ne sont pas `ACTIVE`. Un champ enabled=true ne prouve pas qu'un worker tourne ou qu'un agent peut exécuter une tâche.

## Migrations préparées — pas appliquées en production

La branche contient maintenant les trois fichiers sources récupérés correspondant aux versions déjà présentes dans l'historique distant (`20261205234948`, `20261205235728`, `20261206000122`). Les trois fichiers ont été comparés octet pour octet aux fichiers de `main` : identiques. Le fichier `remote-history.json` a été réaligné sur les 62 versions distantes. La branche contient désormais 75 fichiers SQL : 62 sources correspondant à l'historique distant et 13 migrations locales encore en attente. Cette mise à jour est documentaire/source uniquement ; aucune migration n'a été exécutée en production.

La branche contient aussi deux migrations additives postérieures à l'historique distant :
- `20261209060000_owner_runtime_remote_reconciliation.sql` : colonnes de métadonnées, journaux privés, RLS/grants minimaux et RPC serveur pour soumission/transition avec contrôle d'appartenance OWNER.
- `20261209070000_owner_claim_active_agent_gate.sql` : claim transactionnel fail-closed exigeant Automation et agent assigné explicitement `ACTIVE`, permissions cataloguées, sérialisation par OWNER, maximum de deux claims actifs, respect des verrous de ressources et dépendances.

Les migrations n'ont pas été appliquées à Supabase production. Les migrations locales antérieures à la tête distante ne doivent pas être poussées aveuglément : la réconciliation post-historique doit être revue contre le schéma réel et l'ordre distant.

## Preuves CI récentes sur la branche

Tête testée : `584f1fbbd81aafee9d88c98b54221da2d0f83e74`.

- Qualité run `48240277212` : **SUCCESS**.
- Rejeu Supabase local jetable run #73 (`48240276988`) : **SUCCESS**. Démarrage du stack temporaire, rejeu complet des migrations, exécution de toutes les suites SQL et nettoyage : chaque étape a réussi.
- La suite exécutée comprend 18 fichiers pgTAP. Leurs déclarations `plan()` totalisent 210 assertions prévues ; le job termine par `All tests successful` et `Result: PASS`.
- Le workflow a vérifié `npm ci`, les noms de migrations par rapport à l'historique distant et la version épinglée de Supabase CLI, puis a rejoué toutes les migrations et exécuté `supabase test db --local`.
- Ces preuves concernent uniquement la branche et un environnement temporaire. Elles ne prouvent ni application des migrations distantes, ni déploiement, ni activation, ni tests sur appareils.
## Git — intégration toujours interdite automatiquement

Branche : `integration/cash-zone-finalisation`.

Dernière comparaison live avec `main` :
- statut : `diverged`
- avance : 107 commits
- retard : 37 commits
- tête de `integration/cash-zone-finalisation` : `584f1fbbd81aafee9d88c98b54221da2d0f83e74`
- tête de `main` : `03f06322b3e2a4c1dc3d09e9865936a956f1e0c7`
- merge-base : `d272145dfb9609664d6c36158114d34105fdc888`

La comparaison des 37 commits entrants depuis le merge-base identifie principalement la réconciliation de migrations (#337) et la correction P0 dispatch/runtime (#388). Les 23 chemins modifiés par ces commits ont été comparés entre `main` et la branche : 14 sont identiques, six sont des variantes propres à la branche, et trois sont des documents absents de la branche.

Les variantes ont été examinées : la passerelle de branche conserve les gardes P0 tout en ajoutant une prévisualisation explicite et une sélection bornée des messages ; le runtime conserve le renouvellement de bail, les reprises contrôlées et le fail-safe des journaux après clôture ; les contrôles OWNER/UI et les tests de sécurité sont plus complets ; les fichiers de migration récupérés et tests AYET/Offerwall correspondent aux versions de `main`. Le test P0 de branche distingue aussi la RPC comptable réservée au backend des RPC OWNER AAL2. Les documents absents sont couverts par les audits de branche existants. Aucun cherry-pick global n'est justifié.

Le statut reste `diverged` (107 en avance / 37 en retard). Aucun merge, rebase, force-push ou changement de `main` n'est effectué. La résolution de cette divergence requiert une décision d'intégration distincte ; elle n'est pas nécessaire pour poursuivre la validation isolée.

## Frontend et sécurité d'accès

Sur la branche uniquement :
- `OwnerStudio` n'effectue plus d'accès direct aux tables, RPC ou Realtime pour les données Owner ; identité et chat passent par Edge Functions.
- `AICommandCenter` n'accède plus directement aux réglages runtime ; lecture/écriture passent par `ai-permission-control`, avec AAL2 et AAL2 récent pour la sauvegarde.
- `OwnerGovernorDashboard` utilise la passerelle authentifiée `owner-agent-command`.
- Les appels Supabase Auth de session/sign-in/MFA restent côté client ; les opérations de données applicatives sont côté serveur.

Production `ai-permission-control` v6 ne possède pas encore les nouvelles actions `identity` et `runtime_settings_get/save`, et `owner-agent-command` est absente. Publier le frontend avant les endpoints correspondants casserait les parcours Owner concernés.

## Cloudflare et dépense

Inventaire recontrôlé en direct : seuls `cash-zone` et `spring-forest-a369` sont présents ; les Workers dédiés `cash-zone-owner-scheduler` et `cash-zone-owner-gateway` sont absents. Les deux scripts ont une liste de schedules vide et aucune liaison de ressource/secret. Aucune valeur de secret n'a été lue. La disponibilité zéro dépense du fournisseur IA n'est pas confirmée.

Aucun Worker, Cron, secret, fournisseur, abonnement, quota payant ou service n'a été modifié/acheté. Aucun paid fallback, essai ou crédit payant.

## Avis Supabase à traiter individuellement

Le contrôle complet sécurité/performance/santé est revenu `complete`. Les avertissements observés :
- protection contre les mots de passe compromis désactivée : 1 finding ;
- 35 fonctions `SECURITY DEFINER` exécutables par `authenticated` ;
- l'avertissement linter `multiple_permissive_policies` affiche `affected_count=17`. Une requête de catalogue directe sur les politiques `public` regroupe actuellement quatre tables avec deux politiques permissives `SELECT` chacune : `poker_tables`, `transactions`, `wallets`, `withdrawals`. L'écart entre le compteur linter (17) et le regroupement SQL (4 tables) reste à réconcilier ; ne pas traduire 17 en « 17 tables » sans preuve.

Revue initiale des 35 fonctions : les définitions observées contiennent toutes un garde d'authentification identifiable (`is_owner`, `is_privileged`, `is_owner_aal2` ou contrôle de `auth.uid()`). Les fonctions Owner à impact élevé examinées (`owner_adjust_wallet`, `owner_review_withdrawal`, `owner_set_user_role`, `owner_set_user_suspended`, `configure_wheel`, `owner_save_mission`, `owner_save_gift_card`, `set_user_jurisdiction`) contrôlent le rôle Owner/privileged et valident les paramètres ; les opérations utilisateur (`request_withdrawal`, `convert_free_to_poker`, `purchase_gift_card`, `spin_wheel`) sont limitées à `auth.uid()` et à leurs propres données. Il s'agit d'une première revue de garde, pas d'un audit exhaustif de chaque chemin métier ni d'un test d'abus. Les 35 fonctions restent à documenter individuellement avant toute modification des ACL.

Revue catalogue SQL complémentaire des 35 fonctions : 0 fonction avec `EXECUTE` pour `anon`, 35 `search_path` fixés, 0 fonction sans motif de garde d'accès identifiable ; 20 définitions contiennent un contrôle Owner/privileged/AAL2 et 31 un contrôle `auth.uid()` (catégories qui se chevauchent). 27 fonctions contiennent des opérations DML. Il s'agit d'une revue statique des définitions et des ACL, pas d'une preuve exhaustive de tous les chemins d'exécution ou d'un test d'abus.

Les quatre groupes de politiques `SELECT` multiples observés ont des prédicats distincts : `poker_tables` (tables FREE actives / tables REAL privilégiées), `transactions` (propriétaire / privilégié), `wallets` (propriétaire / privilégié), `withdrawals` (propriétaire / utilisateur). Aucun chevauchement permissif n'a été démontré par ces prédicats. Le compteur linter `affected_count=17` reste à réconcilier avec le regroupement catalogue (quatre tables) ; aucun changement RLS n'est justifié à ce stade.

La protection des mots de passe compromis reste désactivée (un finding de configuration). Aucun réglage Auth n'a été modifié.

Aucune finding critique n'était présente dans le résultat consulté. Ces avertissements demandent une revue fonction par fonction/table par table ; ils ne justifient pas une révocation globale ni une modification RLS aveugle.

## Correctifs P0 préparés sur la branche

- Pont de messages : prévisualisation en lecture seule, puis confirmation explicite sur une liste exacte d'UUID uniques (maximum 20) ; changement de file entre aperçu et confirmation provoque un refus sans mutation.
- Scheduler : vérification fail-closed des statuts `ACTIVE` avant registre d'invocation, inspection ou claim.
- Worker/claim : contrôle d'agent actif et de permissions minimales avant incrément d'essai et attribution de bail.
- Métadonnées iPhone : `iphone-se`, `iphone-13`, `unknown` sont de simples étiquettes déclaratives d'audit, jamais une preuve d'identité ou une permission.

Aucun de ces changements de branche n'est déployé en production.

## Ordre restant — portes obligatoires

1. CI et rejeu SQL sur la tête `584f1fbbd81aafee9d88c98b54221da2d0f83e74` : terminés avec succès (18 fichiers, 210 assertions planifiées).
2. Revue comparative des changements entrants P0 et migration : terminée pour les 23 chemins du compare ; les différences de branche sont conservées car elles portent des protections ou fonctions supplémentaires. La divergence Git 107/37 reste volontairement non résolue sans approbation d'intégration.
3. Revoir les deux migrations contre le schéma distant, RPC, RLS, grants et dépendances ; conserver un rejeu local propre.
4. Préparer les Edge Functions approuvées, leurs dépendances et hashes ; ne pas déployer sans autorisation distincte.
5. Préparer les Workers Cloudflare et vérifier présence/longueur des secrets sans afficher les valeurs ; garder Cron désactivé.
6. Confirmer le modèle et quota strictement gratuits dans l'interface autorisée ; à défaut, bloquer les appels IA.
7. Faire la recette isolée AUTH/MFA/permissions/idempotence/bridge/HMAC/leases/audit/coûts avec données synthétiques.
8. Réaliser et consigner les tests physiques iPhone SE et iPhone 13.
9. Obtenir les autorisations distinctes pour migration production, déploiements, secrets/permissions et activation des agents, si et seulement si toutes les portes précédentes sont satisfaites.
10. Traiter la mission P0 historique via un plan séparé, avec audit trail, sans la réutiliser comme test.

## Interdictions maintenues

Aucune modification de `main`, aucun merge/rebase, aucun déploiement, aucune migration de production, aucun changement de secret ou permission, aucune activation d'agent/Cron, aucune mutation de mission/message/lease, aucun mouvement financier, aucune dépense. Tests physiques iPhone non réalisés. La préparation ne vaut pas livraison.
