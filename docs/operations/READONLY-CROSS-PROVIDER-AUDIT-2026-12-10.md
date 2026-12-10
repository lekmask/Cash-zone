# Relevé transversal en lecture seule — 10 décembre 2026

## Portée et sécurité

Contrôles effectués le 10 décembre 2026 sur les connexions disponibles à GitHub, Vercel, Supabase, Cloudflare, Railway et Render. Ce document consigne uniquement des métadonnées et constats de lecture seule.

Aucune modification de code applicatif, variable, secret, configuration distante, donnée métier, solde, migration distante, déploiement, fusion ou suppression n'a été effectuée pendant ce relevé. La branche de référence reste `main`. Les déploiements de production restent interdits sans approbation explicite.

## Source de vérité et dépôts

- Dépôt CASH ZONE : `lekmask/Cash-zone`, branche `main`.
- Dernier commit `main observé : `03f06322b3e2a4c1dc3d09e9865936a956f1e0c7` (fusion du 9 décembre).
- Dépôt séparé CENTRAL-BLUMP : `lekmask/CENTRAL-BLUMP`.
- Le README de CASH ZONE désigne GitHub comme source de vérité, Cloudflare Worker comme hébergement cible et GitHub Pages comme publication de secours. Les anciens environnements Bolt et les archives ZIP ne sont pas des productions supplémentaires.

## Décision Telegram — deux bots

La PR #393, encore en brouillon et non fusionnée, consigne la décision OWNER : les deux bots `@Agent_cashbot` et `@Czfr65bot` ouvrent la même application et doivent retrouver la même identité et les mêmes portefeuilles.

- PR #393 : base `main`, brouillon, contrôles build/smoke, Workers Build et scan de secrets réussis.
- PR #399 : routage strict des bots, base PR #393, brouillon ; build/smoke, Workers Build et scan de secrets réussis.
- PR #398 : autre proposition de routage strict encore ouverte, également basée sur #393.
- PR #397 : ancienne proposition fermée.

Ne pas fusionner plusieurs variantes en parallèle. La séquence cohérente à examiner est #393 puis #399 ; vérifier et résoudre le doublon #398 avant toute fusion. Aucun token BotFather ni secret Telegram n'a été lu ou modifié.

## Vercel

Deux projets sont visibles : `cash-zone` et `central-blump`. Leurs derniers déploiements affichés sont en état `ERROR` et les deux projets indiquent `live=false`.

Pour `cash-zone`, le dernier déploiement observé porte le code d'erreur `git_info_fail` et référence un commit de début décembre, alors que `main` a progressé depuis. Les événements de build disponibles via l'API Vercel étaient vides ; la cause racine précise n'est donc pas établie par ce relevé. Un ancien déploiement `READY` existe, mais il ne rend pas le dernier état sain.

Vercel n'est pas désigné comme hébergement canonique dans le README courant. Ne pas déclencher de nouveau déploiement pour contourner ce problème ; traiter d'abord la connexion Git et la configuration du projet, ou conserver Cloudflare comme cible prévue.

## Cloudflare Workers

Le Worker `cash-zone` existe et son dernier déploiement observé date du 9 décembre 2026. La version la plus récente reçoit 100 % du trafic du Worker. Les assets statiques sont activés.

Les réglages lus exposent une liste de bindings vide et la liste des secrets liés au Worker est vide. Cela ne prouve pas que le frontend statique est indisponible, mais ne confirme pas de configuration de bindings ou secrets côté Worker. Vérifier séparément la configuration du build et les parcours réels Telegram/Supabase avant de déclarer l'hébergement recetté.

## Supabase CASH ZONE

Projet `cash-zone`, région `eu-west-3`, PostgreSQL 17, statut `ACTIVE_HEALTHY`.

- Historique distant : 62 migrations.
- Fichiers SQL présents sur `main` : 73.
- 20 préfixes de version locaux ne correspondent pas directement à une version distante.
- 9 versions distantes ont un préfixe différent du fichier source local ; les alias documentés doivent être conservés.
- Les fichiers locaux dont le préfixe n'est pas présent dans l'historique distant sont notamment à rapprocher du schéma réel avant toute proposition d'application. Cette comparaison de préfixes ne constitue pas une preuve d'absence d'effet SQL : ne pas pousser, rejouer, renommer ou marquer manuellement des migrations.

Fichiers locaux dont le préfixe de version n'a pas été retrouvé tel quel dans l'historique distant au relevé :

```text
20261203080000_owner_research_worker.sql
20261203120000_offerwall_gg_rewards.sql
20261204170000_owner_rpc_require_aal2.sql
20261204193000_owner_agent_scheduler_run_ledger.sql
20261205010000_secure_wheel_randomness.sql
20261205020000_blomp_multi_account_manager.sql
20261205030000_user_assistant_quota.sql
20261205030100_prediction_runs_history.sql
20261205090000_022_complete_user_profiles.sql
20261205170000_owner_architecture_live_config.sql
20261205170100_assistant_cloud_history.sql
20261205180000_assistant_foreman_chat.sql
20261205190000_enable_rls_scoped_realtime_sync.sql
20261205200000_align_owner_task_categories.sql
20261205210000_harden_owner_agent_lease_nulls.sql
20261205240000_owner_agent_orchestration_runtime.sql
20261205250000_owner_task_transitions.sql
20261205270000_guard_missing_poker_wallet.sql
20261205280000_reconcile_agent_manifest_registry.sql
20261206010000_ayet_chargeback_idempotency.sql
```

La documentation de `main` dans `docs/PROJECT-MAP.md` décrit encore 35 migrations distantes et 40 fichiers SQL, relevé du 5 décembre : elle est désormais obsolète sur ces comptages. Le registre de fonctions est également à actualiser : 16 Edge Functions sont actuellement listées actives, contre 15 dans la carte du 5 décembre.

### Alertes Supabase

Les contrôles courants remontent notamment :

- protection Auth contre les mots de passe compromis désactivée ;
- 35 fonctions `SECURITY DEFINER` exécutables par le rôle `authenticated`, à examiner fonction par fonction ;
- 27 tables avec RLS activé sans politique, à distinguer des tables volontairement réservées au service-role ;
- des alertes de performance sur des clés étrangères sans index couvrant.

Ces alertes ne justifient pas une correction automatique globale : vérifier les privilèges, le corps de chaque fonction, les chemins d'appel et les tests avant toute modification. Ne pas ajouter de politiques RLS génériques qui exposeraient des données privées.

## Supabase CENTRAL-BLUMP

Le projet `central-blump` est également `ACTIVE_HEALTHY` en région `eu-west-3`. Les contrôles remontent 5 fonctions `SECURITY DEFINER` accessibles au rôle authentifié et 15 tables du schéma privé avec RLS sans politique. Vérifier que le schéma privé n'est pas exposé par l'API et examiner chaque fonction avant de modifier les grants.

## Autres prestataires connectés

- Railway : compte accessible, aucun projet listé.
- Render : un espace de travail est visible, mais aucun espace n'a été sélectionné. Ne pas choisir un workspace à la place du propriétaire ; demander confirmation avant d'inspecter ses services.
- Bolt : prestataire historique mentionné dans la documentation, mais aucune connexion de compte Bolt n'a été vérifiée dans ce relevé.
- Google Cloud : code Terraform et procédures d'audit présents dans le dépôt ; aucun état de ressources Cloud réel n'est confirmé ici.

## Priorités suivantes

1. Réconcilier le snapshot documentaire et la cartographie des migrations avec les 62 versions distantes et 73 fichiers SQL, sans appliquer de SQL.
2. Examiner individuellement les avertissements Supabase (fonctions `SECURITY DEFINER`, tables RLS sans politiques, protection des mots de passe) et produire des correctifs isolés avec tests sur base jetable.
3. Finaliser la revue de la chaîne PR #393 → PR #399 et traiter le doublon #398 ; ne pas fusionner avant revue finale.
4. Vérifier la configuration de build et les parcours de bout en bout sur le Worker Cloudflare déjà déployé.
5. Garder Vercel en diagnostic, sans déploiement, tant que `git_info_fail` et l'état `live=false` ne sont pas résolus.
6. Reprendre l'audit Render uniquement après sélection explicite du workspace par le propriétaire.

## État final de ce relevé

Lecture seule uniquement. Aucun secret n'a été exposé, aucun compte ni solde modifié, aucune migration appliquée, aucune PR fusionnée et aucun déploiement de production déclenché.
