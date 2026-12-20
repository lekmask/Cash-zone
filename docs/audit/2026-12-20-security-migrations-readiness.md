# CASH ZONE — audit sécurité et migrations (20 décembre 2026)

Périmètre : dépôt `lekmask/Cash-zone`, branche `main`, projet Supabase `gsybqmxspsuvtypmhtwr`. Contrôles de base en lecture seule. Aucun SQL n'a été appliqué à distance.

## Résumé vérifié

- `main` : 73 fichiers SQL de migration.
- Historique Supabase distant : 68 versions.
- Cinq migrations locales ne figurent pas dans l'historique distant :
  - `20261203080000_owner_research_worker.sql`
  - `20261203120000_offerwall_gg_rewards.sql`
  - `20261204170000_owner_rpc_require_aal2.sql`
  - `20261205280000_reconcile_agent_manifest_registry.sql`
  - `20261206010000_ayet_chargeback_idempotency.sql`
- Les autres versions distantes ont une source locale par numéro de version.
- Le schéma AYET distant conserve la clé primaire `(transaction_id)`. Les colonnes `callback_type`, `recovery_due` et `recovered_amount` ne sont pas toutes présentes : le schéma observé ne comporte ni `recovery_due` ni `recovered_amount`.
- Les PR #427, #429, #424 et #422 ont été relues. Elles sont ouvertes en brouillon. Les contrôles de qualité, infrastructure, secrets et migrations locales sont réussis sur les SHA contrôlés ; l'agent de revue PR est ignoré.

## Priorités de sécurité

### P0 — AYET / soldes

La migration locale `20261206010000_ayet_chargeback_idempotency.sql` remplace la clé primaire par `(transaction_id, callback_type)`, ajoute le suivi de dette et réécrit `apply_ayet_reward`. Le schéma distant est encore sur la clé primaire `(transaction_id)`. Le code live n'a donc pas encore cette correction.

La PR #427 ajoute la résolution des identifiants de reversal ayeT préfixés par `r-`, tout en conservant l'identifiant de reversal comme clé d'idempotence. Elle inclut des tests pour reversal préfixé, doublons, dette, récupération et rejets d'identité/montant. Le contrat fournisseur publié est cité dans la PR ; la configuration réelle du placement et la réconciliation des historiques restent à confirmer.

Avant migration : vérifier l'absence de doublons sur `(transaction_id, callback_type)`, inventorier les conversions/reversals du fournisseur, produire une sauvegarde vérifiée et exécuter les tests sur une base jetable. Ne jamais reconstituer des reversals manquants par supposition. Aucun solde réel n'a été modifié.

### P1 — RPC OWNER / AAL2

L'advisor Supabase signale 35 fonctions `SECURITY DEFINER` appelables par `authenticated`. Ce nombre est un signal de revue, pas la preuve que les 35 fonctions sont vulnérables : plusieurs sont des RPC utilisateur attendues, et les fonctions de service sont limitées par leurs ACL/contrôles serveur.

La migration locale `20261204170000_owner_rpc_require_aal2.sql` cible 16 RPC privilégiées et remplace les gardes `is_owner()` / `is_privileged()` par `is_owner_aal2()`. Le test `supabase/tests/owner_rpc_aal2.sql` contient 13 assertions, dont refus AAL1, acceptation OWNER AAL2 et refus non-OWNER AAL2. Cette migration est toujours absente de l'historique distant.

La PR #424 ajoute `20261212120000_owner_rls_policies_explicit_aal2.sql` : elle traite les politiques RLS, mais ne remplace pas à elle seule les gardes des corps des 16 RPC. Les deux protections sont complémentaires. La séquence complète doit inclure la migration 04170000 avant la migration de politiques 12120000, avec replay local et tests.

### P1 — Migrations à examiner avant application

- `20261203080000_owner_research_worker.sql` : dépend de `owner_agent_tasks`, du profil OWNER, des colonnes de lease et de la sémantique de transitions. Les contrôles de service_role, de lease, de SHARED et d'idempotence sont dans le SQL ; les tests dédiés doivent être exécutés après replay.
- `20261203120000_offerwall_gg_rewards.sql` : crée les tables d'identité, événements et allocations de récupération ; dépend de `wallets` et `transactions`. PR #429 ajoute `pg_temp` aux search_path des deux fonctions SECURITY DEFINER. L'état de callback live reste fail-closed tant que la signature du fournisseur n'est pas validée.
- `20261204170000_owner_rpc_require_aal2.sql` : dépend de `owner_account_members` et du helper `is_owner_aal2()`. Test dédié existant.
- `20261205280000_reconcile_agent_manifest_registry.sql` : ajoute six rôles CONFIGURED, en lecture seule ; le commentaire et les permissions n'autorisent pas l'activation runtime. Test `agent_manifest_registry_sync.sql`.
- `20261206010000_ayet_chargeback_idempotency.sql` : changement de clé primaire et backfill ; requiert audit de données, sauvegarde, tests de régression et rapprochement fournisseur.

## RLS sans politique

L'advisor rapporte 30 tables avec RLS activée et aucune politique. Un contrôle de privilèges SELECT a confirmé que les tables listées n'accordent pas SELECT à `anon` ou `authenticated`, alors que `service_role` a SELECT. Ce profil est compatible avec des tables internes pilotées côté serveur ; il ne faut pas ajouter des politiques permissives pour faire disparaître l'alerte. Vérifier les autres privilèges, l'exposition PostgREST et les accès des fonctions avant de classer définitivement chaque table.

## Autres alertes

- Protection Supabase contre les mots de passe compromis désactivée.
- Les search_path des fonctions SECURITY DEFINER sont globalement explicités ; certaines utilisent le search_path vide, d'autres `pg_catalog, public, auth, pg_temp`.
- Aucun changement de solde, retrait, migration distante ou déploiement de production n'a été effectué.


## Memory Cloud / Blomp — état réel

Lecture des seules métadonnées Supabase : `memory_storage_accounts` = 0, `memory_storage_routes` = 0 et `memory_storage_objects` = 0. Aucun compte de stockage Blomp, routage de namespace ou objet mémoire n'est actuellement enregistré dans ce projet. `memory_storage_settings` contient également 0 ligne et aucun round-trip n'est daté ; les écritures mémoire et IA ne sont donc pas activées. La connexion FTP/SFTP/Blomp et la synchronisation des deux iPhone ne sont pas démontrées. Aucun secret Vault n'a été lu et aucune connexion ou écriture n'a été tentée.


## Agents et scheduler — état réel

Le registre contient 4 agents `ACTIVE` (CI runner, PR reviewer, release validator, security sentinel), tous avec des profils de permissions en lecture seule. Il contient également 50 agents `CONFIGURED`, 1 `PLANNED` désactivé et 2 `PLANNED` activés. La table des tâches contient 1 tâche `REQUESTED`, mais `owner_agent_runtime_runs` est vide et `owner_agent_scheduler_runs` contient 0 exécution. Le statut `ACTIVE` du registre ne prouve donc pas qu'un worker autonome traite réellement les tâches. Le scheduler et le dispatcher effectifs restent à démontrer.

## Critères de clôture

1. Replay local complet des migrations sur une base jetable.
2. Exécution de tous les tests pgTAP/SQL pertinents, notamment AYET, OWNER AAL2, Offerwall, research worker et registre agent.
3. Vérification des doublons AYET et réconciliation du rapport fournisseur.
4. Vérification des grants complets et des fonctions SECURITY DEFINER une par une.
5. Sauvegarde/restauration vérifiée et dossier de rollback.
6. Validation OWNER distincte avant toute migration distante ou publication.

