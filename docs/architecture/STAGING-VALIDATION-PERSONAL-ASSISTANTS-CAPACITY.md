# CASH ZONE — Plan de validation staging (adjoints IA et capacité)

Date : 9 décembre 2026  
PR : #381  
Branche : `feat/personal-agent-runtime-capacity-observer`

## Décision de sécurité

Ce plan est préparatoire. Aucune migration n'a été appliquée, aucune fonction Edge n'a été déployée et aucune donnée distante n'a été modifiée pendant cet audit.

**Ne pas utiliser la base de production `cash-zone` comme staging. Ne pas utiliser `central-blump` comme staging** : c'est un projet Supabase distinct associé au périmètre Blomp, pas un environnement de recette CASH ZONE.

## État Supabase observé en lecture seule

- Projet CASH ZONE : `gsybqmxspsuvtypmhtwr`, région `eu-west-3`, statut `ACTIVE_HEALTHY`.
- Historique distant : 59 migrations.
- Dépôt local : 71 fichiers SQL au relevé initial ; le contrôle CI du 9 décembre inclut désormais la migration additionnelle `20261206110000_owner_agent_claim_active_permission_guard.sql`. Le nombre exact de migrations en attente doit être confirmé par le job `Supabase local migration test` sur le SHA de la PR.
- `owner_agent_task_events` et `owner_agent_runtime_runs` ne sont pas présents dans le schéma distant observé.
- La migration locale `20261205240000_owner_agent_orchestration_runtime.sql` crée ces deux tables. Elle est en attente côté distant et constitue un prérequis à la nouvelle migration.
- `owner_agent_specialists` existe mais contient actuellement 0 ligne.
- La fonction distante `owner_architecture_inspect` annonce `registry_write_enabled = false` et ne synchronise pas le manifeste dans le catalogue. La nouvelle migration ajoute donc explicitement les deux nouveaux rôles au catalogue avec `status = ACTIVE`, tout en laissant leurs lignes de runtime dans `ai_agent_registry` en `CONFIGURED`.
- Le catalogue `ACTIVE` signifie « sélectionnable par l'inspecteur » ; il ne signifie pas runtime activé.
- Aucune table `owner_agent_capacity_observations` n'existe encore.

## Migrations locales en attente recensées par CI

La liste précédente comportait 12 migrations. La PR #381 ajoute une 13e migration locale au lot de staging ; le contrôle CI du SHA courant doit confirmer le nombre exact avant toute application :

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
12. `20261206100000_agent_personal_runtime_capacity_observer.sql`
13. `20261206110000_owner_agent_claim_active_permission_guard.sql`

Ne pas pousser uniquement la migration #12 : elle dépend des tables créées par #7. La migration #13 remplace la fonction de réservation et dépend du schéma des agents, permissions et baux déjà créé par les migrations antérieures. Ne pas appliquer aveuglément les 13 migrations : faire une revue de compatibilité de chacune, puis tester l'ensemble ordonné dans une base de staging neuve ou restaurée.

Le contrôle `supabase:migrations:verify` confirme la correspondance version/nom, mais ne certifie pas les checksums du SQL distant.

## Préparation de l'environnement staging

1. Créer ou sélectionner un projet Supabase dédié à CASH ZONE staging, distinct de `cash-zone` et de `central-blump`.
2. Relever son Project Ref et vérifier qu'il est actif.
3. Restaurer un schéma et des données de test anonymisées, ou construire une base de test à partir de la baseline connue. Ne pas copier de secrets de production.
4. Vérifier la liste de migrations appliquées et comparer les versions aux fichiers locaux.
5. Exécuter un `db push --dry-run` ciblant exclusivement le Project Ref staging ; vérifier que la cible affichée est bien celle de staging.
6. Revoir toutes les migrations en attente et leurs dépendances avant toute application.
7. Appliquer les migrations dans l'ordre chronologique uniquement sur staging.

## Contrôles SQL obligatoires après migration staging

- `owner_agent_tasks.mission_id` existe, est UUID et NOT NULL ; chaque tâche préexistante a un identifiant déterministe.
- `owner_agent_task_events.mission_id` existe ; les événements associés à une tâche héritent de la mission de cette tâche.
- Les triggers d'affectation/corrélation sont présents et leurs fonctions ne sont pas exécutables par `anon` ou `authenticated`.
- `owner_agent_capacity_observations` a RLS activé, aucun droit direct `anon/authenticated`, et le mode est contraint à `OBSERVE_ONLY`.
- `service_role` possède uniquement SELECT/INSERT sur le journal ; UPDATE, DELETE et TRUNCATE sont révoqués ; un trigger bloque UPDATE/DELETE.
- Les deux nouveaux rôles existent dans `owner_agent_specialists` en `ACTIVE`, mais dans `ai_agent_registry` en `CONFIGURED` avec `enabled = true`.
- L'adjoint est lié au bon parent dans `ai_agent_assistant_links`.
- Les liens assistants existants sont conservés ; aucun doublon n'est créé.
- Aucune table de portefeuille, transaction, solde, retrait ou paiement n'est modifiée.

## Tests runtime obligatoires

1. Créer une tâche de test avec `mission_id` fourni et une tâche sans `mission_id` ; vérifier l'affectation UUID.
2. Vérifier que worker, Contremaître, spécialiste et adjoint reçoivent exactement le même `mission_id`.
3. Tester un adjoint lié, un lien absent, une permission absente, un adjoint désactivé et une erreur fournisseur ; aucun cas bloqué ne doit être compté comme succès.
4. Sélectionner l'orchestrateur de capacité ; vérifier les métriques et l'écriture d'un snapshot `OBSERVE_ONLY`.
5. Vérifier qu'aucune activation, suspension, modification de quota, de concurrence, de permission ou de déploiement n'est déclenchée.
6. Exécuter les tests RLS/pgTAP, les contrôles de politique, `deno check` et les tests CI applicables.

## Critères de sortie

- Tous les contrôles SQL et runtime passent dans staging.
- Les workflows GitHub requis sont verts sur le SHA exact de la PR.
- Le diff final est revu et la PR est prête à être approuvée.
- Une autorisation OWNER distincte est obtenue avant toute application en production ou tout déploiement.
- Après déploiement autorisé : contrôler les journaux, les statuts des rôles et les deux iPhone. Les rôles restent CONFIGURED tant qu'une activation explicite n'est pas approuvée.

## Blocage actuel

Le job CI `Supabase local migration test` est en cours sur le SHA courant de la PR #381 ; aucun résultat vert ne doit être annoncé avant sa conclusion. Aucun projet staging CASH ZONE n'apparaît dans la liste des projets Supabase connectés. La validation staging ne peut donc pas commencer sans créer/sélectionner cet environnement. Aucune action sur le projet `cash-zone` de production n'est autorisée par ce plan.


## Audit Supabase complémentaire — 9 décembre 2026 (lecture seule)

### Résultat du rejeu local sur le SHA de la PR

Le workflow `Supabase local migration test` a terminé avec succès sur le SHA `3fe1e3013c0c35710bc7cfb0c6741e828a2ab576` :
- replay de toutes les migrations : SUCCESS ;
- assertions SQL et schéma : SUCCESS ;
- 15 fichiers pgTAP, 155 tests : PASS ;
- historique local des migrations : SUCCESS ;
- arrêt du stack jetable : SUCCESS.

Cette preuve porte sur une base Supabase locale jetable. Elle ne prouve ni compatibilité avec les données de production, ni réussite d'une restauration, ni déploiement.

### Triage des avertissements de sécurité CASH ZONE

Requêtes SQL de lecture seule sur le projet `gsybqmxspsuvtypmhtwr` :
- aucun avis de sécurité de sévérité CRITICAL retourné ;
- 35 fonctions `SECURITY DEFINER` du schéma `public` sont exécutables par `authenticated`, mais aucune par `anon` ;
- les RPC OWNER examinées (`owner_adjust_wallet`, `owner_delete_mission`, `owner_delete_gift_card`, `configure_wheel`, `owner_list_users`, `owner_review_withdrawal`, etc.) s'appuient sur `is_owner()`, qui vérifie le rôle OWNER et le claim AAL2 ;
- les RPC utilisateur examinées lient les opérations à `auth.uid()` et/ou aux données propres au compte ;
- `set_user_jurisdiction` passe par `is_privileged()`, qui délègue à `is_owner()` ;
- les 27 tables `public` RLS sans policy recensées ne donnent aucun droit SELECT direct à `anon` ou `authenticated` ; elles restent fermées à ces rôles. Ne pas ajouter de policy générique pour faire disparaître l'avertissement ;
- plusieurs tables ont plusieurs policies permissives ; PostgreSQL combine les policies permissives par OR. Elles nécessitent une revue table par table, pas une suppression automatique ;
- la protection Supabase contre les mots de passe compromis est signalée comme désactivée. Le connecteur ne permet pas de modifier ce réglage ; l'OWNER doit vérifier la disponibilité dans les paramètres Auth et le plan du projet.

Ce triage réduit les faux positifs évidents mais ne remplace pas une revue manuelle complète des 35 fonctions et de toutes les policies. Ne pas révoquer globalement `EXECUTE` sur les RPC sans analyse des appels de l'application : cela pourrait casser les parcours existants.

### Sauvegardes : blocage toujours ouvert

Les trois workflows de sauvegarde (artefact GitHub chiffré, Blomp S3, Cloudflare R2) sont conçus en opt-in. Les variables d'activation sont désactivées par défaut. L'inventaire disponible ne confirme aucun artefact `cash-zone-postgres` ni objet Blomp vérifié, et aucun test de restauration complet n'a été prouvé.

Ne pas activer un workflow tant que l'URI PostgreSQL dédiée, le destinataire public age et la destination chiffrée ne sont pas configurés par l'OWNER. La clé privée age doit rester hors ligne. Une sauvegarde Postgres seule ne couvre pas les objets Supabase Storage, secrets Edge Functions, bot Telegram, SMTP ni paramètres partenaires.

### État staging actualisé

- CI du dernier SHA de la PR #381 : verte, y compris les 155 tests pgTAP.
- Projet Supabase staging CASH ZONE : non identifié parmi les projets connectés.
- Aucune migration appliquée à distance.
- Aucune Edge Function déployée.
- Aucun rôle ou agent activé.
- Aucun test iPhone/Telegram final effectué.

La prochaine étape technique est de disposer d'un environnement staging dédié et d'une sauvegarde restaurable, puis d'exécuter les contrôles runtime listés ci-dessus. La production reste inchangée.
