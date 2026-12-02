# CASH ZONE — Audit racine et plan anti-régression

Date : 2026-12-03
Dépôt : `lekmask/Cash-zone`
Branche de travail initiale : `chore/root-stability-2026-12-03` (fusionnée via PR #82)

## Périmètre inspecté
- Arbre GitHub récursif : 148 entrées au relevé.
- Racine, scripts npm, lockfile, workflow qualité, workflows de déploiement, configuration Vite/Cloudflare, application React, configuration Supabase, migrations et Edge Functions.
- État distant Supabase en lecture seule et inventaire Cloudflare en lecture seule.
- Aucun changement effectué sur les données Supabase, les comptes, les portefeuilles, les secrets ou les réglages de production.

## Architecture constatée
- Frontend : React 19 + Vite 8, entrée `src/main.jsx`, application principale `src/App.jsx`, studio OWNER `src/OwnerStudio.jsx`.
- Backend : Supabase Auth, PostgreSQL 17, RPC/migrations et Edge Functions.
- Hébergement : Worker Cloudflare `cash-zone` configuré par `wrangler.jsonc`; GitHub Pages reste également présent comme workflow.
- Bot/mini-app : script Telegram chargé dans `index.html`, fonction `telegram-auth` active côté Supabase.
- Dépendances : npm avec `package-lock.json`, Node >=22.12.0.
- Contrôles npm déclarés : build Vite, smoke UX, vérification des migrations, audit npm. Pas de framework de tests unitaires/intégration standard déclaré dans `package.json`.

## État distant revérifié
- Supabase : `ACTIVE_HEALTHY`, PostgreSQL 17.12, région `eu-west-3`.
- Migrations appliquées visibles : 26.
- Migrations SQL locales : 29.
- Trois migrations locales supplémentaires à tester/revoir avant production :
  1. `20261202234000_owner_agent_atomic_task_leases.sql`
  2. `20261202234500_add_foreign_key_indexes.sql`
  3. `20261202235000_owner_architecture_inspector.sql`
- Six Edge Functions actives vues dans le projet : `prediction-agent` v14, `telegram-auth` v12, `integration-control-agent` v9, `private-chat` v16, `owner-control-agent` v16, `ayet-rewards` v11. Deux fonctions déclarées dans la configuration locale (`owner-agent-worker`, `owner-architecture-inspector`) ne figuraient pas dans cet inventaire distant : vérifier leur statut et leur dépendance avant déploiement.
- Cloudflare : Worker `cash-zone` présent ; dernier déploiement inspecté à 100 % du trafic, version 26, le 2 décembre 2026 à 23:08 UTC. Réglages lus : `logpush=false`, `observability=null`. Il faut évaluer la télémétrie sans pousser de changement de production non testé.

## Contrôles CI
Sur la PR #83, au dernier relevé :
- Workflow qualité : succès.
- Déploiement Pages workflow : succès, sans que cela prouve une recette utilisateur complète.
- Replay complet des 29 migrations dans la stack Supabase locale : succès, run GitHub Actions #46993206302.
- Trois suites pgTAP (index FK, verrous OWNER, inspecteur d'architecture) : toutes réussies, run #46994028460.
- Les contrôles qualité de la PR #82 ont réussi sur le commit 75a6103508f1d58386e957c05d89ce11dcfe6f85, y compris Deno check des huit Edge Functions, npm audit, build Vite et smoke UX. Une mise à jour documentaire est en cours de revalidation.
- Ces résultats ne remplacent pas un test de restauration ni les contrôles d'accès multi-utilisateurs. La vérification des noms/version ne vérifie pas les checksums SQL ni la restauration des données.

## Corrections sûres fusionnées dans main via PR #82
- Documentation README : distingue les 26 migrations distantes des 3 migrations locales en attente.
- Command hub : vérifie le fichier de configuration réellement actif `supabase/config.jsonc` au lieu du TOML historique.
- Carte projet : ajoute un état daté, les écarts de fonctions et les validations encore manquantes.

## Plan anti-régression — ordre obligatoire
1. Conserver le replay local complet déjà réussi ; le relancer après chaque modification de migration.
2. Exécuter et faire réussir les assertions pgTAP ajoutées pour les privilèges, le RLS, les contraintes et les index.
3. Vérifier les Edge Functions locales contre les versions distantes sans les déployer.
4. Mettre en place des comptes de test dédiés et vérifier l'isolation RLS/OWNER sans toucher aux comptes réels.
5. Obtenir une sauvegarde et démontrer sa restauration sur une base isolée.
6. Lancer un dry-run distant seulement après réconciliation documentée ; ne pas appliquer.
7. Construire une prévisualisation isolée, tester les parcours Web/iPhone/Telegram et vérifier les journaux.
8. Déployer progressivement le Worker uniquement après approbation, smoke tests, vérification du trafic et procédure de rollback.
9. Après chaque livraison, vérifier les missions, vidéos, parrainage, roue, cadeaux, portefeuille, profil, espace OWNER et authentification.

## Garde-fous
- Ne pas modifier les profils, rôles OWNER, soldes, transactions, retraits, KYC ou données personnelles.
- Ne pas activer les paiements ou le poker en argent réel.
- Ne pas lancer `supabase db push`, `apply_migration`, `setup.sql` ou `verify-repair.sql` sur la production.
- Ne pas déployer toutes les Edge Functions en bloc : deux fonctions configurées ne sont pas présentes dans l'inventaire distant observé.
- Ne pas fusionner automatiquement les PR ni supprimer des fichiers pour « nettoyer ».
- Tout test non exécuté doit rester marqué « à faire ».

## Décision
**NO-GO pour le déploiement global en production à cette date.** Les contrôles de construction sont encourageants, mais les trois migrations locales, la sauvegarde restaurable, les accès multi-comptes et les parcours réels ne sont pas encore validés.


## Avis Supabase complémentaires en lecture seule
Relevés Advisor observés le 2 décembre 2026 à 23:22 UTC :
- 6 tables RLS sans politique (ayet_reward_events, integration_admin_audit, integration_admin_operations, prediction_agent_usage, private_chat_usage, telegram_accounts). Vérifier que les grants les réservent réellement aux fonctions serveur.
- 27 fonctions SECURITY DEFINER exécutables par authenticated. Revue fonction par fonction obligatoire ; plusieurs sont des RPC métier légitimes et ne doivent pas être révoquées en bloc.
- Protection contre les mots de passe compromis désactivée.
- 24 clés étrangères sans index couvrant. La migration locale 20261202234500_add_foreign_key_indexes.sql propose 24 index, mais elle reste non appliquée en production.
- 19 groupes de politiques RLS permissives multiples à examiner pour optimiser sans élargir ni restreindre accidentellement l'accès.
- 5 index signalés inutilisés ; aucune suppression proposée sans données d'usage plus longues.

Aucune modification de privilège, politique, mot de passe, compte ou donnée n'a été appliquée pendant ces vérifications.


## État de fusion
Les corrections racine de ce rapport sont maintenant fusionnées dans main via PR #82 (commit f081b24eefb4ad40ef6b597c42a994ad467f0edb). La PR #83 porte le workflow local Supabase et les suites pgTAP rebasés. Aucun changement de schéma distant n'a été appliqué.
