# Audit de réconciliation Supabase — 6 décembre 2026

## Périmètre et sécurité

Audit en lecture seule du projet CASH ZONE `gsybqmxspsuvtypmhtwr` et du dépôt `lekmask/Cash-zone`, branche `main`. Aucun SQL d'écriture n'a été exécuté sur le projet distant. Aucun compte, portefeuille, solde, transaction ou rôle réel n'a été modifié.

## Comptage vérifié

- Fichiers SQL locaux sur la branche de réconciliation PR #337 : 73.
- Migrations enregistrées sur Supabase : 62.
- Correspondances distantes/fichiers locaux : 62.
- Alias explicites (version distante différente du nom de fichier local) : 9.
- Fichiers SQL locaux absents de l'historique distant : 11.
- Sources distantes précédemment manquantes dans `main`, récupérées dans la branche PR #337 : 3.

Les alias sont des correspondances de version et de nom, pas des empreintes cryptographiques. La structure distante a été inspectée en lecture seule pour confirmer les objets attendus, sans pouvoir certifier que le SQL historique distant est octet pour octet identique au fichier local.

## Neuf alias version distante → fichier local

| Version distante | Nom distant | Fichier local |
|---|---|---|
| 20261205003455 | secure_wheel_randomness_20261205 | 20261205010000_secure_wheel_randomness.sql |
| 20261205010637 | blomp_multi_account_manager_20261205 | 20261205020000_blomp_multi_account_manager.sql |
| 20261205020928 | user_assistant_quota_20261205 | 20261205030000_user_assistant_quota.sql |
| 20261205020930 | prediction_runs_history_20261205 | 20261205030100_prediction_runs_history.sql |
| 20261205151628 | complete_user_profiles_022 | 20261205090000_022_complete_user_profiles.sql |
| 20261205160854 | owner_architecture_live_config | 20261205170000_owner_architecture_live_config.sql |
| 20261205161642 | assistant_cloud_history | 20261205170100_assistant_cloud_history.sql |
| 20261205162536 | assistant_foreman_chat | 20261205180000_assistant_foreman_chat.sql |
| 20261205165504 | enable_rls_scoped_realtime_sync | 20261205190000_enable_rls_scoped_realtime_sync.sql |

Les tables, colonnes, fonctions et contraintes principales associées à ces neuf migrations ont des marqueurs structurels cohérents dans la base distante. Cette vérification n'est pas un checksum SQL.

## Onze fichiers locaux en attente

1. `20261203080000_owner_research_worker.sql`
2. `20261203120000_offerwall_gg_rewards.sql`
3. `20261204170000_owner_rpc_require_aal2.sql`
4. `20261204193000_owner_agent_scheduler_run_ledger.sql`
5. `20261205200000_align_owner_task_categories.sql`
6. `20261205210000_harden_owner_agent_lease_nulls.sql`
7. `20261205240000_owner_agent_orchestration_runtime.sql`
8. `20261205250000_owner_task_transitions.sql`
9. `20261205270000_guard_missing_poker_wallet.sql`
10. `20261205280000_reconcile_agent_manifest_registry.sql`
11. `20261206010000_ayet_chargeback_idempotency.sql`

## Trois sources distantes récupérées depuis la branche PR #331

- `20261205234948_freeze_ai_orchestration_structure`
- `20261205235728_freeze_owner_specialist_roster`
- `20261206000122_owner_architecture_inspector_readonly`

Les trois fichiers source ont été récupérés dans la branche `security/freeze-orchestration-structure-20261206` et sont maintenant présents dans la branche de réconciliation PR #337. Ils ne sont pas encore présents dans `main` tant que les PR concernées ne sont pas fusionnées. La fonction distante `owner_architecture_inspect` existe et exige le rôle `service_role`; elle collecte un snapshot de schéma et de spécialistes, écrit ce snapshot dans la table d'historique et retourne explicitement `registry_mutated: false` / `registry_write_enabled: false`. Les noms et versions correspondent au snapshot, mais aucun checksum SQL distant n'est disponible : l'équivalence octet pour octet n'est pas certifiée.

## Écarts structurels observés en lecture seule

- Les RPC OWNER échantillonnées sont SECURITY DEFINER et utilisent `is_owner()` ou `is_privileged()`. La définition distante de `is_owner()` vérifie le rôle OWNER et `auth.jwt()->>'aal' = 'aal2'`; `is_privileged()` délègue à `is_owner()`. Les contrôles échantillonnés sont donc bien protégés par AAL2, même si la migration locale `owner_rpc_require_aal2` reste en attente de revue/rejeu.
- `owner_agent_acquire_resource_lock` distant ne rejette pas explicitement une durée de bail NULL.
- La contrainte distante de catégorie des tâches OWNER n'autorise que cinq valeurs : CONTENU, APPARENCE, ERREUR, FONCTIONNALITE et GENERAL.
- Les colonnes `source_device` et `requested_by`, ainsi que les tables d'événements/runtime attendues, ne sont pas présentes sur le schéma distant.
- La fonction distante `convert_free_to_poker` ne vérifie pas l'existence du portefeuille POKER avant les mises à jour. Le nombre de comptes ayant un portefeuille FREE sans portefeuille POKER observé par agrégat est actuellement zéro.
- Les six rôles du manifeste attendus par la migration de réconciliation ne sont pas présents. Le registre contient 56 lignes : 4 ACTIVE, 50 CONFIGURED et 2 PLANNED. La migration locale prévoit de laisser les rôles ajoutés CONFIGURED, sans activation.
- La clé primaire distante de `ayet_reward_events` reste limitée à `transaction_id`, au lieu de la clé composée `(transaction_id, callback_type)`. La table ne contient actuellement aucune ligne ; le backfill de récupération estimé sur l'état distant est donc nul.

## Risques et tests obligatoires

- **Offerwall.GG** : le SQL modifie des portefeuilles FREE et écrit des transactions lors de crédits, reversals et récupérations. Tests isolés requis : callback non authentifié, doublon/rejeu, conversion et reversal, reversal partiel, recovery, solde insuffisant, concurrence et rollback transactionnel.
- **AYET** : la migration modifie la clé primaire, ajoute les colonnes de récupération, met à jour d'anciens chargebacks et remplace une RPC financière. Tests isolés requis : conversion/chargeback avec même identifiant, doublons par type, récupération plafonnée, callback mal formé, rollback et concurrence.
- **AAL2** : tester les 16 RPC avec OWNER AAL2, OWNER AAL1, utilisateur standard et session absente ; vérifier aussi les politiques RLS avant/après.
- **FREE → POKER** : vérifier l'absence de portefeuille POKER, solde FREE insuffisant, montant invalide et conversion valide 2:1, avec fixtures uniquement.
- **Leases et transitions** : rejeter NULL, limites de durée, lease expiré, worker incorrect, transition interdite, double transition et atomicité tâche/événement.
- **Manifeste** : ajouter les six rôles comme CONFIGURED uniquement ; vérifier les liens d'assistant et les permissions minimales, sans activation.
- **Recherche OWNER** : tests de propriétaire, worker, lease, portée SHARED, refus AAL2, rapport append-only et doublons.

## Rejeu isolé préparé

La branche de réconciliation contient `.github/workflows/supabase-local-migrations.yml`, qui sur une PR touchant `supabase/migrations/**` :

1. vérifie le mapping local/distant ;
2. démarre une stack Supabase jetable sur le runner GitHub ;
3. exécute `supabase db reset --local` pour rejouer les 70 fichiers SQL locaux depuis zéro ;
4. exécute `supabase test db --local` ;
5. vérifie l'historique local puis arrête la stack.

Le snapshot `remote-history.json` référence les 62 versions distantes, dont neuf alias et les trois sources récupérées. Les 73 fichiers SQL de cette branche comprennent 62 sources mappées à l'historique distant et 11 migrations locales en attente. Le vérificateur confirme les 62 correspondances version/fichier, sans checksum SQL. Le rejeu local complet des 73 fichiers a réussi ; il ne certifie pas une équivalence cryptographique des sources distantes.

La création d'une branche Supabase distante n'a pas été effectuée : le tarif retourné était de 0,01344 USD par heure. Le rejeu local GitHub évite cette ressource Supabase facturée.

## Décision de sécurité

Aucune migration ne doit être appliquée à la production à ce stade. Ne pas utiliser `migration repair`, ne pas pousser les migrations en attente et ne pas fusionner de PR avant :
- la réussite du rejeu local complet ;
- la correction de tout échec ;
- la récupération ou documentation des trois sources distantes manquantes ;
- la validation indépendante des tests financiers et AAL2 ;
- une autorisation OWNER explicite pour toute opération de production.


## Résultat du rejeu local — 6 décembre 2026

Le workflow `Supabase local migration test` a terminé avec succès sur le commit `92077d01261b9996297fa2bdee4d7aa400c3c728` :

- vérification du mapping des 62 versions distantes : réussie ;
- démarrage de la stack locale jetable : réussi après isolation du port DB sur 55432 et exclusion des services non requis ;
- rejeu complet des 73 fichiers SQL locaux : réussi ;
- tests pgTAP : 15 fichiers, 154 assertions, 0 échec ;
- vérification de l'historique local : réussie ;
- arrêt de la stack locale : réussi.

Le premier démarrage a échoué parce que le port local 54322 était déjà occupé. Le workflow a été corrigé pour utiliser le port 55432 et démarrer uniquement les services nécessaires au test de base de données. Le second lancement complet a réussi.

Le contrôle Offerwall.GG existant dans `scripts/offerwall-gg-check.mjs` est un contrôle statique. Il n'existe pas encore de fichier pgTAP dédié à `apply_offerwall_gg_reward` : les crédits, doublons, reversals, récupération de dette, concurrence et rollback restent donc à couvrir par un test SQL d'intégration isolé.

### Réserve protocolaire Offerwall.GG

La fonction Edge suit la spécification officielle du fournisseur : HMAC-SHA256 sur exactement `userId:transactionId:currencyAmount`. Les champs `status` et `test` ne sont pas signés selon la documentation officielle. Le code refuse `test=1`, mais ce champ n'est pas authentifié par la signature ; il faut donc examiner la protection contre la transformation d'un callback de test en callback réel avant activation. La documentation officielle recommande aussi de ne pas utiliser `payoutUsd` comme source financière, ce que le code actuel évite.

Sources officielles consultées :
- https://offerwall.gg/developers/postbacks
- https://offerwall.gg/developers/quickstart

Cette réserve ne change pas le résultat du rejeu SQL : elle concerne la sécurité de l'activation réelle du canal Offerwall.


## Addendum — récupération des trois sources et tests financiers isolés

### Provenance des trois migrations retrouvées

Les trois fichiers SQL ont été retrouvés dans la branche GitHub `security/freeze-orchestration-structure-20261206`. La comparaison GitHub indique que cette branche est en avance de 14 commits sur `main`, sans retard par rapport à `main`. La PR #331, toujours en brouillon, contient ces trois fichiers, un rapport d'audit et `scripts/verify-orchestration-structure-lock.sql` (contrôle SQL exécuté dans une transaction annulée).

Fichiers récupérés à l'identique depuis cette branche :
- `20261205234948_freeze_ai_orchestration_structure.sql` — verrouillage des tables canoniques et révocation des RPC de mutation.
- `20261205235728_freeze_owner_specialist_roster.sql` — verrouillage du registre des spécialistes et révocation de l'ancien inspecteur.
- `20261206000122_owner_architecture_inspector_readonly.sql` — inspecteur de métadonnées qui ajoute uniquement un snapshot d'audit.

Le rapport et le corps de la PR #331 déclarent que ces migrations ont été appliquées et vérifiées en production à la demande explicite de l'OWNER. Cette déclaration est une pièce de provenance GitHub, pas une vérification indépendante de la base distante dans la présente étape : aucun accès à la production n'a été effectué. Les versions et noms correspondent aux trois entrées du snapshot d'historique, mais aucun checksum SQL distant n'est disponible. La correspondance exacte octet pour octet reste donc non certifiée.

Le snapshot `remote-history.json` référence maintenant les trois fichiers locaux au lieu de les marquer `source_missing`. Le dépôt de cette branche comporte 73 fichiers SQL, dont 11 migrations toujours en attente de revue/rejeu ; les trois sources récupérées sont des migrations distantes déjà référencées dans l'historique, pas trois nouvelles migrations à appliquer à la production.

### Tests pgTAP ajoutés

- `supabase/tests/offerwall_gg_rewards.sql` : tests d'intégration SQL sur utilisateurs synthétiques et wallets jetables — crédit, doublon, reversal partiel, dette, récupération, annulation d'une récupération, surplus, identité, montant et contrôle du rôle serveur.
- `supabase/tests/ayet_chargeback_edge_cases.sql` : cas négatifs AYET — montant/signe, type de callback, source, chargeback sans conversion initiale, incohérence de source et refus d'appel hors `service_role`.
- Le fichier existant `supabase/tests/ayet_chargeback_idempotency.sql` conserve les scénarios conversion/chargeback à identifiant partagé, doublons, dette et récupération progressive.

Les fixtures sont synthétiques, créées puis supprimées par les tests. Le workflow GitHub `Supabase local migration test` a réussi sur le commit `d6d931398ebd8e5d41e59959c45fa7cfcf141ee1` : 17 fichiers pgTAP, 191 tests, résultat `PASS` sur une stack Supabase locale jetable. Les cas de concurrence multi-session et les tests de callbacks HTTP/HMAC bout-en-bout restent à compléter ; pgTAP couvre ici le contrat SQL/RPC, pas le transport Edge Function.

### Limites de cette étape

Les vérifications complémentaires du présent audit ont consulté le projet Supabase de production en lecture seule. Aucune écriture, migration, modification de compte, solde, portefeuille, transaction ou rôle n'a été effectuée. Aucun déploiement, aucun merge et aucune création de branche Supabase payante. La PR #337 reste en brouillon ; cette préparation est isolée sur une nouvelle branche de test.
