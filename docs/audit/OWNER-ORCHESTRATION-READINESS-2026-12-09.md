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

La branche contient deux migrations additives postérieures à l'historique distant :
- `20261209060000_owner_runtime_remote_reconciliation.sql` : colonnes de métadonnées, journaux privés, RLS/grants minimaux et RPC serveur pour soumission/transition avec contrôle d'appartenance OWNER.
- `20261209070000_owner_claim_active_agent_gate.sql` : claim transactionnel fail-closed exigeant Automation et agent assigné explicitement `ACTIVE`, permissions cataloguées, sérialisation par OWNER, maximum de deux claims actifs, respect des verrous de ressources et dépendances.

Les migrations n'ont pas été appliquées à Supabase production. Les migrations locales antérieures à la tête distante ne doivent pas être poussées aveuglément : la réconciliation post-historique doit être revue contre le schéma réel et l'ordre distant.

## Preuves CI récentes sur la branche

- Quality workflow #5290 (`48230430454`) : SUCCESS.
- Rejeu Supabase local jetable #47 (`48230430648`) : SUCCESS, migrations rejouées, 22 assertions pgTAP OWNER AAL2 réussies, nettoyage effectué.
- Ces preuves concernent le code de branche et un environnement temporaire. Elles ne prouvent ni application des migrations distantes, ni déploiement, ni activation, ni tests sur appareils.
- Après actualisation documentaire, deux nouveaux workflows ont démarré sur le commit `50f714c525755f9a83e074be48cebbbe7fd859af` : qualité run `48238822602` et rejeu SQL run `48238822539`. Leur dernier état observé au moment de ce relevé était `pending`; ne pas les déclarer réussis avant résultat final.

## Git — intégration toujours interdite automatiquement

Branche : `integration/cash-zone-finalisation`.

Dernière comparaison live avec `main` :
- statut : `diverged`
- avance : 85 commits
- retard : 37 commits
- tête de `main` : `03f06322b3e2a4c1dc3d09e9865936a956f1e0c7`
- merge-base : `d272145dfb9609664d6c36158114d34105fdc888`

Aucun merge, rebase, force-push ou changement de `main`. Une revue de conflit et de sémantique fichier par fichier est nécessaire avant une éventuelle intégration.

## Frontend et sécurité d'accès

Sur la branche uniquement :
- `OwnerStudio` n'effectue plus d'accès direct aux tables, RPC ou Realtime pour les données Owner ; identité et chat passent par Edge Functions.
- `AICommandCenter` n'accède plus directement aux réglages runtime ; lecture/écriture passent par `ai-permission-control`, avec AAL2 et AAL2 récent pour la sauvegarde.
- `OwnerGovernorDashboard` utilise la passerelle authentifiée `owner-agent-command`.
- Les appels Supabase Auth de session/sign-in/MFA restent côté client ; les opérations de données applicatives sont côté serveur.

Production `ai-permission-control` v6 ne possède pas encore les nouvelles actions `identity` et `runtime_settings_get/save`, et `owner-agent-command` est absente. Publier le frontend avant les endpoints correspondants casserait les parcours Owner concernés.

## Cloudflare et dépense

Dernier inventaire connu : seuls `cash-zone` et `spring-forest-a369` sont présents ; les Workers dédiés `cash-zone-owner-scheduler` et `cash-zone-owner-gateway` sont absents. Le Worker `cash-zone` existant n'a pas de Cron schedules ni de secret bindings. Les valeurs de secrets n'ont pas été lues. La disponibilité zéro dépense du fournisseur IA n'est pas confirmée.

Aucun Worker, Cron, secret, fournisseur, abonnement, quota payant ou service n'a été modifié/acheté. Aucun paid fallback, essai ou crédit payant.

## Avis Supabase à traiter individuellement

Le contrôle complet sécurité/performance/santé est revenu `complete`. Les avertissements observés :
- protection contre les mots de passe compromis désactivée : 1 finding ;
- 35 fonctions `SECURITY DEFINER` exécutables par `authenticated` ;
- 17 tables avec plusieurs politiques permissives `SELECT`.

Aucune finding critique n'était présente dans le résultat consulté. Ces avertissements demandent une revue fonction par fonction/table par table ; ils ne justifient pas une révocation globale ni une modification RLS aveugle.

## Correctifs P0 préparés sur la branche

- Pont de messages : prévisualisation en lecture seule, puis confirmation explicite sur une liste exacte d'UUID uniques (maximum 20) ; changement de file entre aperçu et confirmation provoque un refus sans mutation.
- Scheduler : vérification fail-closed des statuts `ACTIVE` avant registre d'invocation, inspection ou claim.
- Worker/claim : contrôle d'agent actif et de permissions minimales avant incrément d'essai et attribution de bail.
- Métadonnées iPhone : `iphone-se`, `iphone-13`, `unknown` sont de simples étiquettes déclaratives d'audit, jamais une preuve d'identité ou une permission.

Aucun de ces changements de branche n'est déployé en production.

## Ordre restant — portes obligatoires

1. Obtenir les résultats finaux des workflows qualité et rejeu SQL déclenchés par le dernier commit documentaire.
2. Examiner les 37 commits en retard et les 85 commits en avance sans merge/rebase ; établir une matrice de conflits et dépendances.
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
