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


## Analyse approfondie des chemins sensibles — relevé complémentaire

### Contrôles de fonctions SQL vérifiés

Les définitions et ACL de onze RPC prioritaires ont été lues en lecture seule. Les contrôles internes suivants sont présents dans les définitions observées :

- `is_owner()` vérifie simultanément l'identité authentifiée, le rôle OWNER, l'appartenance `owner_account_members` et le claim AAL2 signé.
- `owner_adjust_wallet`, `owner_review_withdrawal`, `owner_review_mission`, `owner_set_user_role`, `owner_set_user_suspended` et `configure_wheel` appellent `is_owner()`. Leurs effets de bord sont donc derrière ce contrôle OWNER/AAL2 dans la définition observée.
- `request_withdrawal` exige une juridiction déclarée, une ligne de configuration de conformité, l'absence de verrouillage juridique et les vérifications d'âge/KYC configurées avant de débiter le portefeuille REWARD.
- `convert_free_to_poker` vérifie l'utilisateur authentifié, le montant positif et le solde FREE; le ratio codé est 2 FREE pour 1 POKER.
- `purchase_gift_card` vérifie l'authentification, la carte active, le catalogue actif, le stock et le solde correspondant au catalogue.
- `spin_wheel` vérifie la limite quotidienne et le total de probabilité à 100; le tirage utilise des octets cryptographiquement aléatoires.
- `submit_mission` empêche la re-soumission d'une mission déjà approuvée.
- `apply_ayet_reward` exige `service_role`, protège contre les doublons par transaction_id et journalise les variations de portefeuille; son exécution n'est accordée qu'à `service_role` et `postgres`.
- `owner_agent_claim_task` exige `service_role`, limite la durée du bail et le nombre de tâches concurrentes, vérifie le rôle OWNER du propriétaire et verrouille les ressources.

**Conclusion provisoire :** la présence d'un grant `authenticated` sur une fonction SECURITY DEFINER ne suffit pas à conclure à une faille. Les vérifications métier doivent être rapprochées des tests, des policies RLS et de toutes les fonctions appelées. Aucune ACL n'a été modifiée.

### Fonctions Edge exposées sans vérification JWT automatique

Les fonctions suivantes ont `verify_jwt=false` dans le relevé Supabase. Ce réglage n'est pas une faille à lui seul si la fonction authentifie autrement chaque requête :

- `telegram-auth` v20 : valide la signature Telegram `initData`, son horodatage (fenêtre de 5 minutes), et utilise un jeton bot côté serveur. Pas de preuve de test anti-rejeu ou de limitation de débit dans ce contrôle de code ciblé; à tester avant ouverture publique.
- `link-owner-telegram` v6 : valide explicitement le token Supabase avec `auth.getUser`, contrôle le rôle OWNER et AAL2, puis vérifie les données Telegram signées. Contrôle positif dans le code inspecté.
- `owner-architecture-inspector` v10 : contrôle le token via `auth.getUser`, le rôle OWNER et AAL2, ou une clé d'ingestion CI dédiée. L'accès CI et la gestion de cette clé restent à vérifier sans afficher le secret.
- `ayet-rewards` v15 : vérifie la signature HMAC du callback, l'adslot autorisé, le format des identifiants et passe par une RPC réservée à `service_role`; vérifier en test la tolérance aux callbacks répétés et aux chargebacks.

### État runtime agrégé

- `owner_agent_tasks` contient une tâche au statut `REQUESTED` au moment de la lecture.
- `owner_agent_runtime_settings` contient zéro ligne.
- `owner_agent_specialists` ne renvoie aucune ligne.
- Le worker `owner-agent-worker` v7 est déployé et exige OWNER/AAL2, permission `workflow.run`, une inspection d'architecture préalable et le paramètre serveur `OWNER_AGENT_ENABLED=true`. La valeur de ce paramètre n'a pas été lue. Un déploiement actif ne prouve donc pas que le worker traite effectivement la file.

### Diagnostic Vercel affiné

Le dernier déploiement `dpl_7rNSviTkLgDKikYU7RQQadXwZLZP` est en erreur avec le code explicite `git_info_fail`; Vercel ne fournit aucun événement de build consultable pour ce déploiement. Le projet Vercel rapporte `live=false`. Ce constat oriente d'abord vers une vérification de l'intégration Git et de l'état de la liaison dépôt/commit, et non vers une modification arbitraire du code applicatif. Aucun build, redéploiement, alias ou rollback n'a été déclenché.

### Points à vérifier avant toute mise en service

1. Tester la résistance au rejeu et au spam de `telegram-auth` (sans token réel partagé), ainsi que les limites de génération de liens.
2. Examiner les corps complets et les appels indirects des fonctions restantes; la revue ci-dessus est ciblée, pas un audit exhaustif des 55 fonctions.
3. Vérifier les valeurs de configuration de conformité par juridiction sans afficher de données personnelles, puis faire valider les règles par un conseil compétent.
4. Confirmer si `OWNER_AGENT_ENABLED` est activé et si le compte OWNER dispose de permissions d'agent, sans changer ces valeurs.
5. Réparer d'abord la liaison Git Vercel dans le tableau de bord; ne pas relancer la production tant que la source et le commit ne sont pas confirmés.


## CENTRAL BLOMP — contrôle complémentaire

Projet Supabase `mudinaanjnmzsnqeqfvo` (eu-west-3) :
- 9 migrations distantes recensées.
- 2 tables publiques, toutes deux avec RLS activé.
- 3 Edge Functions actives : `blomp-storage-manager` v1, `central-assistant` v3, `claim-owner-invite` v3; les trois exigent la vérification JWT automatique.
- L'avis Supabase signale 5 fonctions SECURITY DEFINER accessibles à `authenticated`.

### Contrôles positifs observés

- `blomp-storage-manager` valide le token avec `auth.getUser`, contrôle AAL2 puis l'appartenance OWNER active avant les opérations de stockage. Les secrets de stockage passent par les RPC de coffre; ils n'ont pas été lus.
- `claim-owner-invite` valide un compte authentifié avec e-mail confirmé puis réclame une invitation en attente via une RPC serveur. Le code ne permet pas de choisir librement un rôle.
- Les RPC `append_blump_assistant_messages`, `get_blump_agent_prompt` et `get_or_create_blump_assistant_conversation` contrôlent l'appartenance OWNER active et, pour les conversations, l'appartenance de la conversation à l'utilisateur.

### Point de sécurité à préparer en priorité

- `central-assistant` v3 valide le JWT, puis appelle `is_blump_owner()`; la définition actuelle de `is_blump_owner()` vérifie le statut OWNER actif mais ne vérifie pas AAL2. Contrairement au gestionnaire de stockage, l'endpoint de chat ne contrôle donc pas explicitement AAL2 dans le code inspecté.
- Les trois RPC de conversation citées plus haut appellent également `is_blump_owner()` sans contrôle AAL2 dans leurs définitions actuelles. Cela peut être un choix de politique produit, mais doit être confirmé puisque les instructions globales du projet réservent les opérations OWNER sensibles à AAL2.
- Préparer un patch isolé qui impose AAL2 à l'assistant et aux RPC de lecture/écriture des conversations, avec tests d'accès AAL1/AAL2, tests de régression et vérification de l'impact sur les parcours OWNER. Ne pas l'appliquer à la base active sans revue et approbation.
- `request_blump_owner_access()` permet à tout utilisateur authentifié de créer une demande au statut `invited`; confirmer que cette demande ne confère aucun accès tant qu'une invitation OWNER préexistante et vérifiée n'est pas réclamée. Le code de la fonction d'attribution interne doit être relu avant validation finale.

## RSI — limite de vérification

Aucun identifiant de projet RSI distinct ni dépôt RSI n'a été confirmé dans les ressources inspectées pendant cette passe. RSI reste dans le registre d'architecture comme interface économique et financière unifiée, mais son état technique, ses sources de données et ses connexions ne sont pas déclarés vérifiés ici. Ne pas créer de projet ou de connexion supposés.


### Précision complémentaire — session OWNER par Telegram

La fonction `telegram-auth` v20 génère un magic link pour le compte déjà lié et retourne au client `user_id`, `email` et `token_hash`. La validation Telegram est bien faite côté serveur, mais le contrôle de cette fonction ne prouve pas à lui seul que le parcours client impose ensuite le challenge MFA. Vérifier que la session créée reste AAL1 jusqu'à la validation du second facteur, que toutes les opérations OWNER sensibles restent bloquées tant que le claim AAL2 n'est pas présent, et que l'adresse e-mail OWNER n'est ni journalisée ni exposée au-delà du parcours strictement nécessaire. Les fonctions SQL OWNER inspectées utilisent `is_owner()`, qui exige AAL2; aucune preuve d'accès aux soldes ou aux rôles par une session AAL1 n'a été trouvée dans ce contrôle ciblé. Aucun compte n'a été connecté ni modifié pendant l'audit.
