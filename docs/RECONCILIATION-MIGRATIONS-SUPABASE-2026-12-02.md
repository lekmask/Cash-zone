# Réconciliation des migrations Supabase — 2026-12-02

## Périmètre et méthode

Contrôle en lecture seule du projet Supabase `gsybqmxspsuvtypmhtwr`. Les 26 entrées de `supabase_migrations.schema_migrations` ont été comparées aux sources SQL locales de la branche `fix/root-files-audit-2026-12-02`. Le SQL enregistré dans `statements[1]` a été comparé au contenu des fichiers du dépôt.

Aucune migration n'a été appliquée, rejouée ou marquée comme réconciliée. Aucune donnée utilisateur n'a été modifiée.

## Résultat

- 26 migrations distantes et 26 fichiers SQL locaux.
- 26/26 contenus sont désormais équivalents après retrait des commentaires, normalisation des délimiteurs dollar et différences de mise en forme. La source locale d'administration des intégrations a été corrigée pour rétablir DROP TRIGGER IF EXISTS avant CREATE TRIGGER.
- Les différences initialement repérées sur AYET et l'administration des intégrations ont été revues : AYET est équivalent après normalisation; la source locale d'administration a été corrigée pour restaurer `DROP TRIGGER IF EXISTS`. Le relevé final conclut à 26/26 équivalences.
- Au moment du premier relevé, 20 fichiers utilisaient des préfixes courts et deux fichiers des timestamps différents. Ils ont depuis été renommés avec les versions et noms exacts de Supabase; les blobs SQL ont été conservés.
- La correspondance du nom ne suffit pas à autoriser une migration : il faut conserver les sources historiques exactes et isoler toute évolution SQL dans une nouvelle migration timestampée.

## Correspondance constatée

| Version distante | Nom distant | Fichier local | Résultat |
|---|---|---|---|
| 20261130193623 | 001_cash_zone | 001_cash_zone.sql | Identique |
| 20261130193625 | 002_global_compliance_allowlist | 002_global_compliance_allowlist.sql | Identique |
| 20261130193627 | 003_poker_whitelabel | 003_poker_whitelabel.sql | Identique |
| 20261130193633 | 004_owner_only_area | 004_owner_only_area.sql | Identique |
| 20261130193635 | 005_owner_agent_tasks | 005_owner_agent_tasks.sql | Identique |
| 20261130193638 | 006_single_owner_account | 006_single_owner_account.sql | Identique |
| 20261130193640 | 007_activate_referrals_and_missions | 007_activate_referrals_and_missions.sql | Identique |
| 20261130193643 | 008_simulated_poker_deposits | 008_simulated_poker_deposits.sql | Identique |
| 20261130193647 | 009_demo_slots | 009_demo_slots.sql | Identique |
| 20261130193650 | 010_telegram_accounts | 010_telegram_accounts.sql | Identique |
| 20261130193652 | 011_owner_console | 011_owner_console.sql | Identique |
| 20261130193655 | 012_prediction_agent_quota | 012_prediction_agent_quota.sql | Identique |
| 20261130193657 | 013_private_chat_quota | 013_private_chat_quota.sql | Identique |
| 20261130193702 | 014_lock_down_client_mutations | 014_lock_down_client_mutations.sql | Identique |
| 20261130193704 | 015_api_role_grants | 015_api_role_grants.sql | Identique |
| 20261130193707 | 016_validate_wallet_amounts | 016_validate_wallet_amounts.sql | Identique |
| 20261130193709 | 017_repair_existing_accounts | 017_repair_existing_accounts.sql | Identique |
| 20261130193721 | 018_restrict_public_helper_functions | 018_restrict_public_helper_functions.sql | Différence de fin de ligne uniquement |
| 20261201210527 | 019_withdrawal_compliance_gate | 019_withdrawal_compliance_gate.sql | Identique |
| 20261202003642 | add_ayet_rewards_integration | 20261202003642_add_ayet_rewards_integration.sql | Équivalent après normalisation du délimiteur dollar et des commentaires |
| 20261202034515 | private_chat_owner_quota | 020_private_chat_owner_quota.sql | Identique |
| 20261202035748 | 021_profiles_access_hardening | 20261202035748_021_profiles_access_hardening.sql | Équivalent, commentaire additionnel |
| 20261202040208 | 022_rls_policy_initplan_optimization | 20261202040208_022_rls_policy_initplan_optimization.sql | Équivalent, commentaire additionnel |
| 20261202073354 | secure_integration_admin | 20261202073354_secure_integration_admin.sql | Équivalent après correction de l'idempotence dans le dépôt |
| 20261202075556 | secure_poker_entrypoints | 20261202090000_secure_poker_entrypoints.sql | Équivalent après normalisation ; version locale différente |
| 20261202075627 | require_auth_for_missions_and_gifts | 20261202090100_require_auth_for_missions_and_gifts.sql | Équivalent après normalisation ; version locale différente |

## Notes de comparaison et corrections

### AYET — 20261202003642

Le SQL local et celui enregistré en production sont équivalents après normalisation des commentaires, des espaces et du délimiteur dollar de la fonction. La validation des paramètres est identique. Le fichier local conserve ses commentaires de récupération ; aucune migration n'est à rejouer.

### Administration des intégrations — 20261202073354

Le SQL distant supprime explicitement le trigger avant de le recréer ; cette instruction manquait dans la source locale. Le dépôt a été corrigé pour ajouter DROP TRIGGER IF EXISTS avant CREATE TRIGGER. La comparaison normalisée confirme désormais l'équivalence. Aucun SQL n'a été exécuté en production.

### Versions Poker et missions/cadeaux

Les fichiers locaux portent les versions `20261202090000` et `20261202090100`, alors que la production contient déjà les versions `20261202075556` et `20261202075627`. Leur SQL est équivalent après normalisation. Les fichiers locaux ont été renommés avec les versions distantes exactes; aucun doublon de migration n'a été ajouté.

## Garde-fous ajoutés au dépôt

Le générateur `scripts/bundle-supabase-migrations.mjs` a été renforcé :

- refuse de générer un bundle si un fichier SQL n'a pas un préfixe timestampé de 14 chiffres ;
- refuse les versions dupliquées ;
- ne génère plus le SQL d'installation d'un projet vide par défaut ;
- exige `CASH_ZONE_ALLOW_EMPTY_PROJECT_SETUP=true` pour produire `supabase/setup.sql` ;
- le script d'installation généré vérifie que l'historique de migrations et le schéma public sont vides, sinon il lève une exception dans une transaction ;
- les insertions d'historique n'utilisent plus `ON CONFLICT DO NOTHING`, qui pouvait masquer une collision de versions.

La commande `npm run supabase:repair:sql` exprime maintenant explicitement l'opt-in de création d'un setup pour projet vide. Cela ne constitue pas une autorisation de l'exécuter sur le projet existant.

## Décision de déploiement

**NO-GO pour `supabase db push` et toute migration de production.**

À faire avant déploiement :
1. Récupérer et conserver les SQL historiques exacts pour AYET et l'administration des intégrations.
2. Isoler les changements SQL supplémentaires dans de nouvelles migrations avec des versions uniques.
3. Corriger les noms des fichiers locaux pour qu'ils correspondent aux 26 versions distantes sans créer de doublons.
4. Ajouter une base staging, tester les migrations sur une copie de schéma, puis réaliser une sauvegarde et un test de restauration.
5. Faire un dry-run CLI et une revue finale avant tout push.

Le verrou `CASH_ZONE_MIGRATIONS_RECONCILED` reste actif jusqu'à staging, sauvegarde/restauration et dry-run validés. Aucun déploiement de production n'a été lancé.
