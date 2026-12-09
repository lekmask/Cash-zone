# Registre de corrections sûres et opérations sensibles — 9 décembre 2026

## Périmètre et garanties

Ce relevé est documentaire et en lecture seule. Aucun SQL DDL/DML, aucune migration, aucun changement Auth/RLS/ACL, aucun secret, aucun rôle, aucun solde, aucune transaction, aucune donnée utilisateur et aucun déploiement n'ont été modifiés pendant cet audit.

Toute opération sensible ci-dessous est une proposition à examiner en environnement isolé puis à soumettre à approbation explicite. Ne pas contourner les verrous existants de migration ou de déploiement.

## Relevé Supabase CASH ZONE

Projet : `gsybqmxspsuvtypmhtwr` (eu-west-3).

Contrôles SQL en lecture seule :
- 62 versions de migrations distantes.
- 61 tables du schéma `public`; RLS activé sur les 61.
- 27 tables RLS sans policy explicite : ce constat n'est pas à lui seul une vulnérabilité. Vérifier si l'absence de policy est intentionnelle (accès exclusivement serveur/service) avant tout changement.
- 55 fonctions `SECURITY DEFINER` dans `public`; 35 sont exécutables par le rôle `authenticated`. Ce constat n'autorise pas une révocation globale : certaines fonctions sont appelées par les règles RLS ou par des parcours authentifiés.
- L'avis Supabase signale aussi la protection contre les mots de passe compromis désactivée et 17 cas de policies permissives multiples à examiner pour performance et logique d'accès.

### Runtime Contremaître / agents

Sur les six tables attendues, seules trois existent :
- Présentes : `owner_agent_tasks`, `owner_agent_runtime_settings`, `owner_agent_specialists`.
- Absentes : `owner_agent_task_events`, `owner_agent_runtime_runs`, `owner_agent_scheduler_runs`.

La présence des tables de configuration et de tâches ne prouve pas qu'un worker est opérationnel. Ne pas créer les trois tables manquantes avant comparaison des migrations distantes, des branches ouvertes et des fonctions déployées.

## Dépôt GitHub

Dépôt : `lekmask/Cash-zone`, branche cible `main`.

- PR #388 « close P0 dispatch bridge and lease gaps » est fusionnée.
- PR #387 (authentification Telegram dual-bot), #386 (décision OWNER Telegram), #385 (registre de réconciliation), #384 (cahier des charges) et #383 (préparation CERVEAU 2) sont ouvertes en brouillon au relevé.
- De nombreuses PR plus anciennes restent ouvertes en brouillon. Éviter les doublons : examiner les dépendances et les branches avant de créer un correctif concurrent.
- Le README décrit plusieurs intégrations comme préparation seulement : Offerwall/AYET, paiements/retraits, poker réel, pronostics, assistant OWNER et stockage Blomp nécessitent toujours vérification des secrets, contrats, permissions et tests bout en bout.

## Opérations sensibles préparées — ne pas exécuter sans validation

1. **Migrations** : comparer les 62 versions distantes aux sources locales, identifier les écarts et alias, restaurer une sauvegarde dans une base jetable, rejouer les migrations candidates et produire un diff avant toute proposition d'application.
2. **SECURITY DEFINER / RLS** : inventorier les 35 fonctions exécutables par `authenticated`, lire chaque corps SQL, ACL, appels frontend/RPC et dépendances RLS. Préparer une matrice fonction → rôle autorisé → contrôle d'identité → contrôle OWNER/AAL2 → effets de bord. Aucun `REVOKE` global.
3. **Mots de passe compromis** : préparer l'activation dans Auth après vérification des paramètres de connexion, du parcours de récupération et des impacts utilisateurs.
4. **OWNER/MFA** : confirmer le compte OWNER et l'identité des appareils, vérifier AAL2 frais et parcours de récupération. Ne pas attribuer de rôle ni changer de facteurs MFA automatiquement.
5. **Telegram** : valider bot(s), URL BotFather, signature initData, anti-rejeu, liaison explicite de compte et tests sur environnement isolé. Ne jamais afficher ni déplacer le token du bot.
6. **Agents** : définir les migrations manquantes seulement après réconciliation; runner limité à une branche, tests automatiques et PR brouillon, sans accès direct aux données de production.
7. **Paiements/retraits/poker** : maintenir argent réel et paiements désactivés jusqu'à validation des prestataires, contrats, KYC/AML, contrôle juridictionnel et autorisations françaises applicables.
8. **Publication** : examiner les logs du dernier déploiement en erreur, comparer avec le dernier déploiement READY, vérifier les tests Web/iPhone/Telegram et obtenir une validation avant promotion ou rollback.

## Prochaines vérifications sûres

- Lire les corps SQL et privilèges des 35 fonctions signalées, en commençant par celles qui touchent aux portefeuilles, retraits, rôles, roue et poker.
- Comparer les branches des PR ouvertes et leurs tests pour éviter les doublons.
- Vérifier les journaux du déploiement Vercel en erreur sans relancer de build ni promotion.
- Tester uniquement dans un projet Supabase isolé et sans données réelles.

## État de ce registre

Document de travail créé sur une branche dédiée. Il ne constitue ni une approbation, ni une migration, ni un changement de configuration, ni une autorisation de mise en production.
