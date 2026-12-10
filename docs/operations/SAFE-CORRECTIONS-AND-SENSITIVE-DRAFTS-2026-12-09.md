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



## Vérifications complémentaires — 9 décembre 2026, passe suivante

### CENTRAL BLOMP — invitation OWNER

La fonction privée `blump_private.claim_owner_invite(uuid)` a été relue. Elle :
- récupère uniquement l'e-mail d'un utilisateur Auth confirmé et non supprimé;
- cherche une invitation préexistante dont l'e-mail correspond et dont le statut est `pending`;
- verrouille l'invitation (`FOR UPDATE SKIP LOCKED`), la marque `claimed`, puis active l'appartenance OWNER avec le rôle stocké dans l'invitation;
- n'est exécutable que par `postgres` et `service_role`.

La demande `request_blump_owner_access()` crée seulement une ligne au statut `invited`; elle ne crée pas une invitation `owner_invites` en attente et ne l'active pas. Contrôle positif sur le chemin d'activation observé. Restent à vérifier l'origine des invitations en base et le contrôle AAL2 du point d'émission des invitations.

### CASH ZONE — fonctions financières supplémentaires

Revue ciblée en lecture seule :
- `owner_adjust_wallet`, `owner_review_withdrawal`, `owner_set_user_role`, `owner_set_user_suspended` et `configure_wheel` exigent `is_owner()` dans leur corps. Le contrôle OWNER/AAL2 de cette fonction avait été vérifié dans la passe précédente.
- `apply_ayet_reward` est exécutable uniquement par `service_role` et `postgres`, contrôle le rôle serveur, l'identifiant de transaction, le type de source et les montants; les doublons sont ignorés.
- `record_referral_commission` et `set_user_jurisdiction` s'appuient sur `is_privileged()`; ACL observée limitée à `service_role` et `postgres` pour la première, et grant authenticated présent pour la seconde. La seconde doit rester dans la revue d'appels indirects, mais son corps exige le contrôle privilégié.
- `verify_ad_view` est limité à `service_role` et `postgres` dans l'ACL observée.
- **Point à clarifier avant activation de tout poker échangeable :** `simulate_poker_deposit(numeric)` est exécutable par `authenticated` et crédite le portefeuille POKER de l'utilisateur connecté avec 100, 500 ou 1000 unités. L'écriture est étiquetée `SIMULATED_DEPOSIT`, avec `simulation=true` et `payment_processed=false`, mais elle reste un crédit réel dans la table wallet. Confirmer que le portefeuille POKER est strictement un bac à sable non retirable/non convertible et que cette RPC n'est jamais présentée comme un dépôt réel. Avant tout partenaire poker ou toute valeur échangeable, isoler/supprimer ce parcours de démonstration via une PR et tests dédiés; aucune modification n'a été effectuée.

### GitHub — état PR et contrôles

- PR #390 revérifiée : ouverte, brouillon, non fusionnée; branche `audit/safe-corrections-and-sensitive-drafts-2026-12-09`; commit intermédiaire après ajout de la proposition AAL2 : `da5d799de37f12d2df2405aa28412b59bd2d5cf2`; dernier commit documentaire de cette passe : `acac233d27c721a62b7723aea1a1e82c56bb617f`.
- Pour le commit précédent `15a861302eb6701915faf0d55a73d1f6a84c0213`, les quatre workflows sont désormais terminés : Secret scan = success; Quality checks = success; Deploy Cash Zone to GitHub Pages = success; PR Review Agent = skipped. Le workflow Pages a terminé avec succès, mais la publication du site était explicitement ignorée dans le détail d'exécution consulté précédemment.
- Pour les commits `da5d799...` puis `acac233...`, aucun workflow PR n'était encore retourné au moment du contrôle. Ne pas étendre le statut CI du commit précédent au nouveau commit.
- PR #390 contient maintenant deux documents; elle reste en brouillon. Ne pas fusionner automatiquement.

### Vercel — source Git

Le déploiement en erreur `dpl_7rNSviTkLgDKikYU7RQQadXwZLZP` confirme le dépôt GitHub `lekmask/Cash-zone`, branche `main`, commit `57b621b470c776ba66cacc00302eefe2ea4d4242`, projet Vercel `cash-zone` (framework Vite), cible production, état `ERROR`, code `git_info_fail`. La lecture des événements de build retourne une liste vide : aucun log exploitable n'est disponible pour ce déploiement.
Le contexte Git Vercel actuellement retourné ne liste aucun projet lié dans l'équipe Hobby. Préparation manuelle recommandée dans le tableau de bord : vérifier l'intégration GitHub installée pour le bon compte/organisation, l'accès du connecteur au dépôt `lekmask/Cash-zone`, la liaison du projet `cash-zone`, la branche de production `main` et les permissions de l'application GitHub. Ne pas cliquer sur redeploy, ne pas recréer le projet, ne pas changer les variables d'environnement et ne pas promouvoir un ancien déploiement pendant ce diagnostic.

### CI — état de validation

La proposition AAL2 CENTRAL BLOMP a été ajoutée dans `docs/operations/CENTRAL-BLOMP-AAL2-PATCH-PROPOSAL-2026-12-09.md`. Aucun workflow n'était encore associé à son commit au dernier contrôle. Les documents ne sont donc pas déclarés validés par CI sur ce commit.



## Réconciliation AAL2 avec le dépôt CENTRAL-BLUMP — 9 décembre 2026

Une recherche des PR GitHub a retrouvé un correctif technique déjà existant : [CENTRAL-BLUMP PR #12](https://github.com/lekmask/CENTRAL-BLUMP/pull/12), branche `fix/central-assistant-aal2-rpc-guard-2026-12-05`, commit `7c36c24c3837b0710724ba7f393808a41236ba90`. Il couvre le contrôle AAL2 de `central-assistant`, des trois RPC de conversation et de `claim-owner-invite`. La CI de ce commit est terminée avec succès : tests Node, type-check Deno et build web.

La revue a confirmé les gardes prévues et l'absence de fils de revue GitHub au moment du contrôle. La CI n'inclut toutefois pas un replay PostgreSQL réel ni une recette MFA TOTP complète : ces tests restent obligatoires sur environnement isolé.

Une PR dépendante existe aussi : [CENTRAL-BLUMP PR #22](https://github.com/lekmask/CENTRAL-BLUMP/pull/22), parcours d'enrôlement/challenge TOTP côté interface. Sa CI est également réussie sur le commit consulté, mais la recette manuelle TOTP et la réclamation d'invitation restent à effectuer. Sa description interdit explicitement de la fusionner/activer avant validation et intégration de la PR #12.

**Décision de coordination :** ne pas créer un deuxième patch AAL2 ni une PR concurrente. Le document de proposition de ce registre a été réécrit pour référencer les PR #12 et #22, leurs dépendances et les tests restants. Les deux PR CENTRAL-BLUMP sont toujours en brouillon et non fusionnées au dernier contrôle.



## Mise à jour des contrôles — dernier passage

### CENTRAL BLUMP — tests AAL2

- Le plan de recette d'intégration PostgreSQL/TOTP sur base jetable a été ajouté dans le dépôt CENTRAL-BLUMP : `docs/20261209_aal2_disposable_database_integration_test_plan.md`, sur la branche de la PR #12.
- La description de la PR #12 référence désormais cette recette et précise que la CI statique ne remplace pas un test PostgreSQL réel ni une recette TOTP manuelle.
- La PR #12 est toujours ouverte, brouillon et non fusionnée. Le commit documentaire courant `918c1d300f3d21de7c9d3443c2126695b4918706` a déclenché une CI encore `in_progress` au dernier contrôle.
- La PR #22 reste ouverte, brouillon et non fusionnée; sa CI sur le commit `5e1fa8d02dc9e864d0717ae24e7ab40328136f2c` est terminée avec succès.
- La revue des changements a confirmé que le bouton de réclamation dans `AssistantPanel.jsx` appelle bien l'Edge Function `claim-owner-invite`, qui vérifie AAL2 côté serveur avant l'appel privilégié.
- Les tests actuels restent principalement structurels. Aucun replay PostgreSQL, test de JWT AAL1/AAL2 réel ni enrôlement TOTP manuel n'a été exécuté. Aucun projet Supabase jetable n'a été créé afin d'éviter une création de ressource potentiellement facturable sans approbation.

### CASH ZONE — sécurité poker démonstration

- Le plan de sécurité du portefeuille POKER de démonstration a été ajouté : `docs/operations/POKER-DEMO-WALLET-SAFETY-PLAN-2026-12-09.md`.
- La fonction de crédit simulé accepte seulement 100/500/1000, exige l'authentification, crédite le portefeuille POKER de l'utilisateur et journalise `SIMULATED_DEPOSIT`, `simulation=true`, `payment_processed=false`.
- Le code ne définit pas de plafond cumulatif ni de quota serveur. L'interface qualifie toutefois les jetons de fictifs, non retirables et non convertibles en récompenses; le retrait vérifié utilise le portefeuille REWARD, et la conversion vérifiée va de FREE vers POKER.
- Le cahier des charges consolidé mentionne le poker gratuit et maintient l'argent réel désactivé. Le correctif prudent est de conserver les portefeuilles séparés et d'ajouter un garde-fou serveur/quotas avant toute évolution. Aucune fonction ni solde n'a été modifié.
- Recherche des PR ouvertes : aucune PR dédiée au durcissement de `simulate_poker_deposit` n'a été retrouvée. Ne pas modifier le comportement avant d'avoir défini le plafond de démonstration et la politique d'activation.

### CASH ZONE — CI du registre

Pour le head courant de PR #390 `0a5bfe38d9b4fb421def4b4c7dab23ff8b9d7c11`, les workflows sont terminés :
- Quality checks : SUCCESS.
- Secret scan : SUCCESS.
- Build/UX/wallet safety/Offerwall checks et artefact Pages : SUCCESS.
- Publication GitHub Pages : SKIPPED (aucune publication déclenchée).
- PR Review Agent : SKIPPED.

La PR #390 est ouverte, brouillon, non fusionnée. Son head est désormais mis à jour par le présent commit documentaire; relancer/consulter la CI de ce nouveau head avant de déclarer ce commit validé.

### Vercel — statut inchangé

Le déploiement `dpl_7rNSviTkLgDKikYU7RQQadXwZLZP` demeure le dernier déploiement diagnostiqué : `git_info_fail`, aucun événement de build exploitable. Aucun projet Git lié n'était listé par le contexte Vercel consulté. Aucune correction de liaison, aucun redéploiement et aucune modification de variables n'ont été faits. Le diagnostic reste une vérification manuelle de l'installation GitHub App, de l'accès au dépôt et du lien du projet.



## Dernière correction MFA — 9 décembre 2026

La revue de la PR #22 CENTRAL-BLUMP a identifié un cas UX : un OWNER déjà actif avec une session AAL1 pouvait afficher l'interface de discussion sans voir le parcours MFA. Les RPC et l'Edge Function refusaient néanmoins l'accès AAL1 côté serveur; il s'agissait donc d'un blocage de parcours, pas d'un accès aux données démontré.

Correction préparée dans la branche brouillon de la PR #22 :
- l'initialisation de conversation est désormais conditionnée à `mfaState === "verified"`;
- le composant de discussion reste masqué tant que la session n'est pas AAL2;
- l'effet d'initialisation se relance après le challenge AAL2 et le renouvellement du token;
- un message spécifique est affiché à l'OWNER actif en AAL1;
- un test Node dédié couvre le garde-fou, la dépendance de l'effet et l'appel serveur `claim-owner-invite`.

Nouveau commit PR #22 : `3975ce54b40ba78d2cbb8b39559a967e64acc144`. La CI correspondante était en file d'attente au dernier contrôle; aucune validation CI n'est revendiquée pour ce nouveau correctif avant résultat.

Pour la PR #12, le commit `918c1d300f3d21de7c9d3443c2126695b4918706` (ajout du plan d'intégration isolé et mise à jour de la description) a terminé sa CI avec succès. Cela valide les tests existants, le type-check Deno et le build; pas un test PostgreSQL réel.

Pour la PR #390 CASH ZONE, le commit courant `043c7a67c0ac88a219bc6bada8d3b72175df69ee` a son Secret scan réussi, le PR Review Agent ignoré, le build Pages/artefact terminé sans publication, et Quality checks encore en cours au dernier contrôle.

Les trois PR restent ouvertes et en brouillon. Aucune fusion, migration, modification Auth/ACL, invitation, facteur MFA ou déploiement n'a été exécuté.



## Derniers résultats — 9 décembre 2026, 04:37 UTC

### CENTRAL BLUMP

- PR #12 : CI SUCCESS sur le commit `918c1d300f3d21de7c9d3443c2126695b4918706`.
- PR #22 : CI SUCCESS sur le commit `3975ce54b40ba78d2cbb8b39559a967e64acc144`, y compris le nouveau test Node de verrouillage AAL2 pour les OWNER déjà actifs.
- Les PR #12 et #22 restent ouvertes, brouillon, non fusionnées.
- Les tests PostgreSQL sur base jetable et la recette MFA TOTP manuelle ne sont pas exécutés.

### CASH ZONE — Vercel

Le projet existant `cash-zone` a été retrouvé dans l'équipe Vercel Hobby : projet `prj_fkoLDwVH4hB2LoyXoZl8YvuyIOfS`, framework Vite, `live=false`, dernier déploiement production toujours en erreur `git_info_fail`. Ses domaines de déploiement Vercel existent encore.

Une recherche Vercel filtrée sur le dépôt GitHub `lekmask/Cash-zone` retourne zéro projet lié. Le projet Vercel existe donc, mais la connexion Git au dépôt n'est pas confirmée et apparaît absente dans la liste des projets filtrés. Ne pas créer un deuxième projet ni utiliser l'outil de création de projet pour contourner ce problème : le projet existant doit être reconnecté manuellement depuis ses réglages Git dans le tableau de bord Vercel, après vérification de l'accès GitHub App. Aucun changement de liaison n'a été exécuté.

### CASH ZONE — CI PR #390

Sur le commit `50e76b92209c418d76cd7ed0d63496ccdec9468a` :
- Secret scan : SUCCESS.
- Build Pages / artefact : SUCCESS, publication : SKIPPED.
- PR Review Agent : SKIPPED.
- Quality checks : encore IN_PROGRESS au dernier contrôle.

Ne pas déclarer le head PR #390 entièrement validé avant la fin de Quality checks.



## Point d'avancement confirmé — 9 décembre 2026, 07:08 UTC

### PR et CI

- CASH ZONE PR #390, head `0824831dbb4cecfc5a6380c6da611bd425e1f338` : Quality checks SUCCESS, Secret scan SUCCESS, build GitHub Pages SUCCESS. Le job de publication n'implique pas que le site a été publié; aucune publication n'a été effectuée. PR Review Agent SKIPPED.
- CENTRAL-BLUMP PR #12, head `918c1d300f3d21de7c9d3443c2126695b4918706` : CI SUCCESS.
- CENTRAL-BLUMP PR #22, head `3975ce54b40ba78d2cbb8b39559a967e64acc144` : CI SUCCESS, incluant le test ajouté pour bloquer un OWNER actif en AAL1 avant MFA.
- Les trois PR sont toujours ouvertes, en brouillon et non fusionnées.

### Environnements Supabase

La liste actualisée des projets Supabase retourne seulement :
- `cash-zone` — `gsybqmxspsuvtypmhtwr`, `ACTIVE_HEALTHY`.
- `central-blump` — `mudinaanjnmzsnqeqfvo`, `ACTIVE_HEALTHY`.

Aucun projet de test jetable n'existe dans le compte consulté. Ces deux projets sont les environnements actifs des applications : ils ne seront pas utilisés pour les tests AAL2. Aucun nouveau projet n'a été créé, car cela peut entraîner des coûts et nécessite l'autorisation de l'OWNER.

### Vercel

Recontrôle confirmé :
- Projet `cash-zone`, ID `prj_fkoLDwVH4hB2LoyXoZl8YvuyIOfS`, `live=false`.
- Dernier déploiement `dpl_7rNSviTkLgDKikYU7RQQadXwZLZP`, état `ERROR`, code `git_info_fail`.
- Le contexte Git Vercel ne liste aucun projet lié au dépôt; l'équipe Hobby renvoie `linkedProjects=[]`.
- Le déploiement contient bien les métadonnées du dépôt `lekmask/Cash-zone`, branche `main`, commit `57b621b470c776ba66cacc00302eefe2ea4d4242`, mais cela ne prouve pas une liaison Git opérationnelle actuelle.

Action restante : reconnecter le dépôt depuis les réglages Git du projet Vercel, après contrôle de l'installation GitHub App et des permissions. Aucun changement de liaison, déploiement, variable ou domaine n'a été exécuté.

### Opérations restantes

1. Autorisation OWNER pour créer un projet Supabase temporaire potentiellement facturable, ou mise en place d'un environnement local Supabase CLI sans accès aux projets actifs.
2. Exécuter les tests PostgreSQL T01–T20 et la recette MFA TOTP avec utilisateurs synthétiques.
3. Revue indépendante des PR #12 et #22, puis approbation explicite avant fusion.
4. Décider du plafond et du feature flag de crédits POKER de démonstration; aucune fonction/solde modifié.
5. Reconnecter le projet Vercel au dépôt GitHub et seulement ensuite préparer un déploiement distinct, avec approbation.

Aucun changement de production, migration, fusion, activation d'argent réel, transfert de solde, secret ou permission n'a été effectué.



## Solution Supabase locale engagée — 9 décembre 2026

Pour éviter la création d'un projet hébergé potentiellement facturable, un environnement de test local/éphémère a été préparé dans CENTRAL-BLUMP.

- PR #23 brouillon : https://github.com/lekmask/CENTRAL-BLUMP/pull/23
- Branche : `test/central-blump-local-supabase-2026-12-09`
- Base de la PR : branche prérequise de la PR #12, afin d'éviter de dupliquer ses commits.
- Migration AAL2 candidate copiée dans `supabase/migrations/20261205220000_require_aal2_blump_assistant_rpcs.sql` sur la branche de test uniquement.
- Test pgTAP : `supabase/tests/database/aal2_assistant_rpc.test.sql` — 14 assertions sur AAL1, AAL2, membership OWNER, ACL anon, propriété de conversation et idempotence.
- Guide iPhone/Codespaces : `docs/20261209_local_supabase_test_setup.md`.
- Workflow éphémère : `.github/workflows/supabase-local-tests.yml`, Supabase CLI 3.4.0, stack locale Docker, reset local et pgTAP.
- Le workflow local a démarré : installation du CLI et initialisation locale réussies; étape `supabase start` encore `in_progress` au dernier contrôle. Le replay migrations et pgTAP n'ont donc pas encore de résultat confirmé.
- CI générale de la PR #23 : SUCCESS.
- La PR #23 reste en brouillon et non fusionnée.

La branche prérequise PR #12 a reçu le workflow local pour que la PR #23 puisse déclencher le contrôle. Son head est désormais `8a85865921e0c0080f46304233ba78963eaa3c75`; PR #12 reste en brouillon et non fusionnée.

Aucun `supabase link`, aucun `--remote`, aucune connexion aux projets hébergés, aucune création de projet Supabase payant, aucune migration distante ni donnée de production n'ont été utilisés. Les tests simulent les claims JWT au niveau SQL; ils ne remplacent pas encore une session Auth/TOTP réelle ni la recette HTTP des Edge Functions.


## Résultat final des tests AAL2 locaux — 9 décembre 2026

Le workflow de la PR #23 CENTRAL-BLUMP s'est terminé avec succès :
- Supabase CLI 3.4.0 installé et vérifié.
- Stack Supabase éphémère démarrée.
- Toutes les migrations de la branche de test rejouées sur PostgreSQL local.
- pgTAP : 1 fichier, 14 tests, tous réussis (`Result: PASS`).
- Stack locale arrêtée proprement.
- CI générale de la PR #23 : SUCCESS.

Une exécution déclenchée sur la branche PR #12 a retourné `NOTESTS` car cette branche ne contenait pas le fichier de test pgTAP (0 test découvert). Ce n'était pas un échec d'une assertion AAL2. Pour éviter ce contrôle vide, le workflow local a été retiré de la branche PR #12 et reste défini sur la branche PR #23 qui porte les tests. La CI générale de PR #12 est SUCCESS sur son nouveau head `70509aae9b43af55ff94a086f4751d656028d532`.

La CI générale CASH ZONE sur le commit du registre `42df1863c30b99acab3537c4f22bad474b255309` est SUCCESS : Quality checks, Secret scan et build/artifact GitHub Pages. L'étape de publication GitHub Pages a été SKIPPED : aucun déploiement n'a été réalisé. L'agent de revue PR est également SKIPPED.

Portée et limites : les 14 tests SQL vérifient des claims JWT synthétiques, ACL, rôles, accès aux conversations et idempotence. Ils ne valident pas encore l'authentification HTTP réelle des Edge Functions, l'enrôlement TOTP dans un navigateur, ni les scénarios réels d'invitation OWNER. Aucun projet hébergé, aucune base distante, aucun compte ni secret réel n'a été utilisé.


## Clôture de la passe CI — 9 décembre 2026

Contrôles revérifiés après la séparation du workflow pgTAP :
- CENTRAL-BLUMP PR #12 : CI générale SUCCESS sur le nouveau head `70509aae9b43af55ff94a086f4751d656028d532`.
- CENTRAL-BLUMP PR #22 : CI générale SUCCESS sur le head `3975ce54b40ba78d2cbb8b39559a967e64acc144`.
- CENTRAL-BLUMP PR #23 : CI générale SUCCESS et test Supabase local SUCCESS (14/14).
- CASH ZONE PR #390 : sur le commit `998728c5dc9883f66faf9d1d3dd6ff49a7ab1c34`, Quality checks SUCCESS, Secret scan SUCCESS, build GitHub Pages SUCCESS; l'étape Publish GitHub Pages est SKIPPED, donc aucun site n'a été publié. PR Review Agent SKIPPED.

Les quatre PR restent ouvertes, brouillon et non fusionnées. Les points non réalisables sans accès/autorisation sensible restent : test TOTP manuel avec compte synthétique dans un navigateur, recette HTTP réelle des Edge Functions, revue finale humaine des changements et décision explicite de sortie du mode brouillon. Aucun changement de production ou financier.


Le commit de registre `f8e52905a2d04c2a1878e09fae05907df839d61b` a également passé le build GitHub Pages : SUCCESS; la publication reste SKIPPED. Aucun déploiement n'a eu lieu.



## Clôture de la passe — résultat final vérifié, 9 décembre 2026

### CENTRAL-BLUMP — validation SQL locale

Workflow GitHub Actions : https://github.com/lekmask/CENTRAL-BLUMP/actions/runs/48249859848

Le job `local-postgres` est `success`. Les logs confirment :
- Supabase CLI 3.4.0 installé et vérifié.
- Stack Supabase éphémère démarrée.
- `supabase db reset` a ciblé explicitement `127.0.0.1:54322`.
- Les six migrations du dépôt de test ont été rejouées, y compris `20261205220000_require_aal2_blump_assistant_rpcs.sql`.
- pgTAP : `Files=1, Tests=14`, `All tests successful`, `Result: PASS`.
- La stack locale a été arrêtée proprement.

La migration candidate a donc été exercée en base PostgreSQL isolée avec 14 assertions réussies. Ce n'est pas une validation complète du parcours MFA : les tests SQL simulent des claims JWT et ne couvrent pas les appels HTTP Edge Functions, le flux Auth/TOTP réel, ni l'acceptation d'invitation OWNER via navigateur.

### CASH ZONE — CI et preview

Sur le commit courant `e21c9ae20a42b30b8b5bc0027e86425c3de4c937` :
- Quality checks : SUCCESS.
- Secret scan : SUCCESS.
- Build GitHub Pages : SUCCESS.
- Publication GitHub Pages : le workflow de build est vert; aucune mise en production GitHub Pages n'est revendiquée.
- PR Review Agent : SKIPPED.

Le bot Cloudflare signale un déploiement de preview de PR du Worker `cash-zone` pour ce commit : https://d96802d7-cash-zone.krs93bangbang.workers.dev . C'est une preview, pas une publication de production. Le rendu HTTP n'a pas été vérifié avec succès par l'outil de consultation disponible; l'URL ne doit donc pas être considérée comme validée fonctionnellement.

### État des PR

- CENTRAL-BLUMP #12 : ouverte, brouillon, non fusionnée.
- CENTRAL-BLUMP #22 : ouverte, brouillon, non fusionnée.
- CENTRAL-BLUMP #23 : ouverte, brouillon, non fusionnée.
- CASH ZONE #390 : ouverte, brouillon, non fusionnée.

### Actions qui restent réellement manuelles ou sensibles

1. Revue indépendante et approbation OWNER des quatre PR avant toute sortie du brouillon ou fusion.
2. Recette TOTP réelle avec compte synthétique dans un navigateur, puis tests HTTP des Edge Functions sur un environnement jetable.
3. Reconnexion du dépôt GitHub dans le projet Vercel existant depuis son tableau de bord; le connecteur Vercel ne propose pas de mutation pour reconnecter ce projet existant non lié. Ne pas créer un projet en double.
4. Vérification humaine de la preview Cloudflare et validation de la cible d'hébergement attendue.
5. Pour CASH ZONE, validation séparée de la conformité, des partenaires de poker, paiements et retraits avant toute fonctionnalité en argent réel.

Aucun projet Supabase hébergé n'a été créé. Aucun `supabase link`, `--remote`, migration distante, déploiement de production, fusion, modification de comptes/roles/ACL, secret, invitation, facteur MFA ou solde financier n'a été effectué.



## Résultat détaillé et durcissement des tests — 9 décembre 2026

### CENTRAL-BLUMP PR #23

Le premier run du workflow local est terminé avec succès :
- Supabase CLI 3.4.0 installé.
- Stack éphémère locale démarrée.
- Toutes les migrations de la branche rejouées sur PostgreSQL local.
- pgTAP : 1 fichier, 14 tests, 0 échec, `Result: PASS`.
- Stack locale arrêtée à la fin du job.
- CI générale de la PR #23 : SUCCESS.

Revue complémentaire : les logs de démarrage du CLI affichaient les clés de développement générées par la stack locale. Il ne s'agissait pas de clés des projets hébergés; la stack a été arrêtée. Pour éviter cette exposition de clés temporaires dans les prochains logs, le workflow a été modifié pour rediriger la sortie brute du démarrage vers un fichier temporaire non publié et n'émettre qu'un message de succès générique. Ce correctif doit encore passer son run CI.

La couverture pgTAP a été élargie à 21 assertions : absence de JWT, OWNER suspendu en AAL2, privilèges du rôle authenticated sous garde interne et assistant distinct. Le head `01c02e044c17da8ac6cc40972f60c3f775039fab` n'a pas encore un résultat CI confirmé; ne pas annoncer les 21 tests comme réussis avant le nouveau passage.

### Revue indépendante des PR #12 et #22

- PR #12 : diff inspecté; aucun commentaire de revue inline ouvert détecté. Le garde AAL2 est ajouté après validation de la session Auth et avant l'appel service_role dans claim-owner-invite; les trois RPC vérifient également le claim AAL2. La migration candidate reste en docs sur cette PR et n'est pas appliquée à une base hébergée.
- PR #22 : diff inspecté; aucun commentaire de revue inline ouvert détecté. Le chat reste masqué tant que le MFA n'est pas vérifié. La recette TOTP réelle n'a pas été exécutée.
- Les deux PR restent en brouillon, non fusionnées. La revue automatique ou l'absence de commentaires ne remplace pas l'approbation indépendante humaine/OWNER.

Aucun facteur MFA, invitation réelle, rôle, ACL ou donnée de production n'a été modifié.


## Mise à jour CI après durcissement — 9 décembre 2026

### CASH ZONE PR #390 — head `90924e5263c6dbb801ca445a8d32de93f3a9981a`

- Quality checks : SUCCESS, y compris les contrôles OWNER/AAL2/Telegram, mémoire IA, callbacks partenaires sans écriture de portefeuille, validation Supabase CLI v3, vulnérabilités npm, build et contrôles UX/navigation.
- Secret scan : SUCCESS.
- Build GitHub Pages et upload artefact : SUCCESS.
- Job de publication : SKIPPED. Aucun déploiement Pages n'a été publié.
- Revue automatique : SKIPPED.
- PR toujours ouverte et brouillon.

### CENTRAL-BLUMP PR #23

- Premier passage : 14/14 tests pgTAP PASS, migrations rejouées sur Supabase local et stack arrêtée.
- Correctif de masquage des clés locales : le démarrage de la stack a réussi et le job poursuit le reset local.
- Couverture étendue à 21 assertions : workflow en cours; résultat final pas encore disponible au dernier relevé.
- Ne pas déclarer les 21 assertions validées avant le résultat final.

Les tests SQL sont uniquement locaux avec identités synthétiques. Le parcours TOTP navigateur réel, les appels HTTP Edge Functions et la liaison Vercel restent des étapes non terminées.


## Correction de la suite pgTAP étendue — 9 décembre 2026

La revue statique des 21 assertions supplémentaires de CENTRAL-BLUMP PR #23 a repéré une délimitation dollar-quote incorrecte dans quatre nouveaux cas avant validation. Elle a été corrigée dans le commit `511835d438002efe2afc328faa1a1f847cd94928`. Le résultat 14/14 du jeu initial reste valide. La nouvelle suite de 21 assertions doit encore passer le workflow local; aucun succès n'est revendiqué pour ce nouveau jeu avant résultat CI.


## Actualisation factuelle — 10 décembre 2026

Cette section complète le relevé du 9 décembre. Contrôles effectués en lecture seule; aucune publication, migration, modification de secret, changement de rôle, portefeuille ou donnée utilisateur.

### GitHub et CI

- Dépôt canonique : `lekmask/Cash-zone`; le commit récent observé sur `main` est `03f06322b3e2a4c1dc3d09e9865936a956f1e0c7` (9 décembre).
- Contrôle qualité du commit filtré : SUCCESS (build Vite, tests OWNER/AAL2, garde-fous IA, portefeuille, UX et audit des dépendances).
- Secret scan : SUCCESS.
- Des exécutions qualité ultérieures sont CANCELLED; elles ne remplacent pas le résultat SUCCESS précédent.
- La PR #393 « Supporter les deux bots Telegram CASH ZONE » est ouverte en brouillon, sans revue enregistrée. Elle ajoute le résolveur strict de tokens, ses tests et la prise en charge de `@Agent_cashbot` + `@Czfr65bot`. Elle n'est ni fusionnée ni déployée. Les tests de cette PR et sa CI restent à confirmer.

### Publication et hébergement

- Cloudflare Worker `cash-zone` : version 184 observée, publiée le 9 décembre à 04:00 UTC, avec 100 % du trafic dirigé vers cette version. Le Worker contient des assets statiques, aucun binding déclaré et aucun domaine personnalisé attaché. L'URL `https://cash-zone.krs93bangbang.workers.dev/` rend la page CASH ZONE.
- GitHub Pages `https://lekmask.github.io/Cash-zone/` rend la même page. Les deux environnements sont accessibles; cette vérification de contenu ne valide pas les parcours authentifiés ou financiers.
- Vercel : projet `cash-zone` toujours `live=false`; aucun projet Git lié dans le contexte Vercel consulté. Le dernier déploiement connu utilise un commit du 5 décembre, échoue avec `git_info_fail`, et l'URL de déploiement affiche « Deployment has failed ». Aucun build, alias, rollback ou reconnexion n'a été tenté.
- Render : service `Cash-zone` répond HTTP 503. Il pointe vers `krs93bangbang-lab/Cash-zone`, dépôt non retrouvé dans les dépôts accessibles à l'intégration GitHub; son dernier déploiement « live » observé date du 28 novembre. Ne pas reconnecter ni remplacer le dépôt sans vérifier sa propriété.
- Railway : aucun projet accessible dans le compte connecté.
- Le compte Cloudflare consulté n'impose pas le 2FA au niveau du compte (`enforce_twofactor=false`). Aucun réglage de sécurité n'a été changé.

### Telegram — décision BOTH

- Les pages publiques des deux bots existent : `@Agent_cashbot` et `@Czfr65bot`.
- La fonction Supabase actuellement déployée `telegram-auth` v20 lit encore le seul secret historique `TELEGRAM_BOT_TOKEN`; `link-owner-telegram` v6 utilise également ce token unique.
- La PR #393 prépare le routage séparé vers `TELEGRAM_BOT_TOKEN_AGENT_CASHBOT` et `TELEGRAM_BOT_TOKEN_CZFR65BOT`, avec fallback historique limité à `czfr65bot`. Les secrets et les URLs Mini App BotFather ne sont pas vérifiés et ne doivent pas être lus ou affichés dans les journaux.
- Tant que la PR n'est pas validée/fusionnée, les deux bots ne doivent pas être déclarés opérationnels ensemble.

### Supabase CASH ZONE — migrations et alertes

- L'historique distant courant retourne 62 migrations.
- Le snapshot de réconciliation du 6 décembre décrit 11 fichiers SQL locaux non représentés dans l'historique distant. Ils restent à examiner et à rejouer sur une base isolée; aucun push distant n'est autorisé.
- Les contrôles Supabase actuels ne remontent aucune finding CRITICAL. Les avertissements observés comprennent 35 fonctions `SECURITY DEFINER` exécutables par `authenticated`, 17 cas de policies permissives multiples et la protection contre les mots de passe compromis désactivée.
- Plusieurs RPC sensibles consultées utilisent `is_owner()`, qui vérifie le rôle OWNER, l'appartenance au compte OWNER et le claim AAL2. Cela confirme qu'un avertissement de grant ne suffit pas à prouver une vulnérabilité; poursuivre la revue fonction par fonction. Aucun `REVOKE` global et aucune modification Auth/RLS/ACL.

### CENTRAL BLUMP

- Le projet Supabase indépendant `central-blump` est `ACTIVE_HEALTHY`; neuf migrations distantes et trois Edge Functions actives ont été observées. Le dépôt GitHub reste distinct de CASH ZONE.
- La PR #23 contient le test AAL2 sur Supabase local éphémère. Le run #12 est SUCCESS : migrations locales rejouées, pgTAP 21/21 PASS, stack arrêtée. Aucune base hébergée n'a été ciblée.
- La PR #23 reste en brouillon et non fusionnée; la recette HTTP réelle des Edge Functions et la recette manuelle TOTP restent séparées.

### Archivage des conversations CASH ZONE

- La fonction `conversation-archive-guarded` v2 est déployée. Elle archive une conversation OWNER/Contremaître à la fois, exige une session OWNER AAL2 et `memory_storage_settings.writes_enabled=true`, puis chiffre le fichier avant stockage dans l'espace Blomp `DATA_ARCHIVES`.
- Elle ne supprime pas les messages source. Elle n'offre pas d'archivage global de toutes les conversations en une seule opération.
- Les tables de configuration/comptes/objets Blomp observées sont vides; la configuration de stockage n'est donc pas démontrée. Aucun archivage n'a été exécuté. Cette fonction concerne les conversations CASH ZONE, pas les conversations ChatGPT.

### Décisions de sécurité conservées

- Aucun déploiement en production, aucune migration distante, aucun changement de secret ou de compte, aucun mouvement de portefeuille et aucune suppression.
- Conserver Cloudflare Worker et GitHub Pages comme environnements accessibles; traiter Vercel et Render comme des environnements défaillants/anciens tant que leur rôle n'est pas clarifié.
- Garder la PR #393 en brouillon jusqu'à validation CI, secrets par présence seulement, configuration BotFather et recette d'identité commune.
- Garder les migrations locales en attente jusqu'au replay isolé, sauvegarde restaurable et approbation OWNER.


## Vérification parallèle — résultats CI et dépendances (10 décembre 2026)

### CASH ZONE PR #393 — Telegram BOTH

- Head contrôlé : `ae6d95552faa7eed3879a56a41e592e552ab0e2d`.
- Quality checks : SUCCESS; les étapes Deno type-check, tests OWNER/AAL2/Telegram, audits, build Vite, UX et contrôles d'intégration sont réussies.
- Secret scan Gitleaks : SUCCESS.
- Build GitHub Pages et smoke checks : SUCCESS; artefact préparé.
- Job « Publish to GitHub Pages » : SKIPPED. Aucun déploiement.
- Revue automatisée : SKIPPED; aucun avis/review GitHub indépendant.
- PR #393 toujours ouverte, brouillon, non fusionnée. Pas de revue demandée/enregistrée.
- Revue statique du diff : le frontend transmet `botId` à `telegram-auth`; le résolveur refuse les identifiants inconnus et n'autorise le fallback historique que pour `czfr65bot`; `agent_cashbot` exige son token dédié. Les tests unitaires couvrent ces cas.
- La fonction de liaison OWNER conserve la vérification de session, rôle OWNER et AAL2. Le parcours UI de liaison n'est pas ajouté à cette PR.
- Bloquants avant activation : présence des deux secrets vérifiée sans lecture de leurs valeurs, URLs BotFather, propriété des bots, tests réels de signature par bot, compte commun/portefeuilles identiques, liens de parrainage, iOS/Android et inspection des logs. Aucun de ces réglages n'a été changé.

### CENTRAL BLUMP — tests AAL2

- PR #23 head `961d7659ede98e1c3dab34d7238576e183a98787`; workflow local isolé #12 : SUCCESS.
- Logs du job : Supabase CLI 3.4.0, stack locale éphémère, migrations de la branche rejouées sur `127.0.0.1:54322`, pgTAP `Files=1, Tests=21`, `Result: PASS`, puis arrêt de la stack.
- Aucun projet hébergé ni aucune base distante utilisés.
- PR #23 reste en brouillon et non fusionnée. La recette HTTP des Edge Functions et le TOTP réel au navigateur ne sont pas couverts par ce test.
- PR #12 (garde AAL2 côté serveur) reste ouverte et en brouillon; PR #22 (parcours TOTP UI) dépend explicitement de #12. La CI de #22 est SUCCESS, mais ne suffit pas à autoriser sa fusion/activation. Conserver l'ordre #12 -> tests d'intégration -> #22 et la recette manuelle.

### CASH ZONE — migrations : état clarifié

- La réconciliation fusionnée via PR #337 confirme 62 versions distantes, 9 alias conservés et 73 fichiers SQL locaux.
- Les 11 migrations en attente de revue ont déjà été rejouées avec succès sur une stack Supabase locale jetable, avec l'ensemble des 73 fichiers : 17 fichiers pgTAP, 191 assertions, 0 échec.
- Cette validation locale n'est pas une autorisation d'appliquer les 11 migrations à la base hébergée. Garder la base distante inchangée jusqu'à comparaison de chaque migration, sauvegarde restaurable et approbation OWNER explicite.

### Registre documentaire

- Commit du présent registre : `63ee521cb732e3e105be895ef221b6759b15c411`.
- Workflow Quality checks : SUCCESS.
- Ce commit reste sur la branche documentaire de PR #390; PR #390 reste ouverte, en brouillon et non fusionnée.
- Aucun workflow de publication ne doit être déclenché depuis cette PR.


## Nouvelle passe d'audit — 10 décembre 2026 (contrôles en lecture seule)

### Supabase CASH ZONE — advisories actuels

- Le contrôle complet des problèmes critiques renvoie zéro finding CRITICAL; les checks sécurité, performance et santé sont marqués complets.
- Le contrôle sécurité remonte toujours 35 fonctions `SECURITY DEFINER` exécutables par `authenticated` et la protection des mots de passe compromis désactivée.
- Exemples présents dans les 35 fonctions : `owner_adjust_wallet`, `configure_wheel`, `owner_delete_mission`, `owner_delete_gift_card`, `is_owner`, `is_owner_aal2`, `convert_free_to_poker`, `join_poker_table`, `open_free_poker_session`, `append_assistant_messages`.
- Ces éléments sont des avertissements de linter, pas la preuve d'une exploitation. Plusieurs RPC sont conçues pour être appelées par les utilisateurs authentifiés et/ou contiennent des contrôles OWNER/AAL2. Aucune révocation globale, modification de fonction, de policy ou de paramètre Auth n'a été effectuée.
- Étape suivante obligatoire : examiner les 35 définitions SQL et leurs privilèges individuellement, classer les RPC en utilisateur, OWNER/AAL2 et service-only, puis tester le refus/autorisation sur une base jetable avant toute migration.

### CENTRAL BLUMP — advisories actuels

- Le contrôle sécurité remonte 5 fonctions `SECURITY DEFINER` exposées à `authenticated` : `append_blump_assistant_messages`, `get_blump_agent_prompt`, `get_or_create_blump_assistant_conversation`, `is_blump_owner`, `request_blump_owner_access`.
- 15 tables du schéma privé `blump_private` ont RLS activé sans policy explicite. Ce schéma privé sans policy peut être intentionnel et bloquant par défaut; confirmer les privilèges et l'accès API plutôt que créer des policies larges.
- Aucune modification de privilèges, policy, rôle ou migration sur la base hébergée.

### Telegram BOTH — revue technique additionnelle

- Une revue GitHub COMMENT a été déposée sur la PR #393 (review ID `6272557226`).
- Point à résoudre : les deux fonctions serveur acceptent désormais un `botId`, mais la PR ne contient pas de changement du parcours d'association OWNER qui appelle `link-owner-telegram`. Le parcours OWNER peut donc rester sur le bot historique par défaut tant que son appelant ne transmet pas le bot choisi.
- Demande complémentaire : test d'intégration croisé (initData bot A refusée avec bot B), contrôle des logs sans initData/token, et confirmation du périmètre de la liaison OWNER.
- Aucun changement de code/production déclenché par cette revue.

### Vercel — accès équipe à réautoriser

- Le projet `cash-zone` est listé, mais les appels de détail et d'historique de déploiement échouent en 403 sur le scope `cashzone1`.
- La création du lien de consentement pour l'équipe retournée par l'erreur a échoué en 404 « Team not found ». L'accès Vercel n'est donc pas réparé; ne pas basculer vers un autre scope ni reconnecter un dépôt au hasard.
- Vercel reste non canonique tant que Cloudflare Worker + GitHub Pages constituent les cibles officielles; aucune modification de projet ou déploiement effectué.

### Render — propriété Git à clarifier

- Le service `Cash-zone` existe et est configuré en auto-deploy sur `main`, mais son dépôt source déclaré est `krs93bangbang-lab/Cash-zone`, différent du dépôt GitHub connecté et audité `lekmask/Cash-zone`.
- Ne pas changer le dépôt ni déclencher un déploiement tant que la propriété et l'intention de cette configuration ne sont pas confirmées. Le service reste en HTTP 503 au dernier test connu.


## Vérification SQL ciblée des fonctions sensibles — lecture seule

- Requête catalogues PostgreSQL sur les 35 fonctions `SECURITY DEFINER` exécutables par `authenticated` : les 35 ont un `search_path` explicitement fixé et aucune n'est exécutable par le rôle `anon`.
- Les RPC OWNER contrôlées dans cette passe (`is_owner`, `is_owner_aal2`, `configure_wheel`, `owner_adjust_wallet`) vérifient l'identité OWNER et le claim AAL2 avant l'opération privilégiée. `owner_adjust_wallet` refuse les comptes OWNER/ADMIN/SYSTEM, les corrections du portefeuille OWNER et les soldes négatifs, et écrit une trace transactionnelle/audit.
- `convert_free_to_poker` vérifie l'identité, le montant et le solde FREE, applique le ratio 2:1, verrouille les deux lignes de portefeuille et écrit les transactions correspondantes. Vérifier encore sur base jetable le cas d'un portefeuille POKER absent avant de considérer la recette complète.
- `join_poker_table` vérifie la juridiction, le drapeau `real_money_poker_enabled`, `legal_review_required`, l'autorisation de la table, et les vérifications d'âge/KYC lorsqu'elles sont requises par la configuration. Cela ne démontre pas à lui seul l'existence d'une licence/autorisation du partenaire, d'un contrat ni d'une validation juridique française. Le poker réel reste désactivé tant que ces preuves et les contrôles d'intégration ne sont pas établis.
- Ces vérifications sont des lectures de définitions/catalogues SQL uniquement. Aucun appel de fonction financière, aucune écriture wallet, aucune modification SQL ou Auth n'a été exécutée.

### Vercel — consentement d'équipe prêt

- La liste des équipes accessibles confirme l'équipe `krs93bangbang-8237` (ID `team_y4VErCDL5eAUwwCXARmwhmhK`).
- Un lien de consentement valide 10 minutes a été généré pour cette équipe. L'approbation doit être faite par l'utilisateur dans le navigateur; l'accès n'est pas encore accordé et l'audit des déploiements reste en attente.


## Audit approfondi — sécurité SQL et portefeuille (10 décembre 2026)

### CASH ZONE — fonctions SECURITY DEFINER

- Relecture des définitions SQL et des privilèges : les 35 fonctions `SECURITY DEFINER` exécutables par `authenticated` ont un `search_path` fixé et ne sont pas exécutables par `anon`.
- `is_owner()` vérifie le membre OWNER actif et le claim JWT `aal2`. `configure_wheel` et `owner_adjust_wallet` appellent ce garde-fou; la vérification AAL2 est donc indirecte mais présente.
- Les RPC de conversion FREE/POKER et d'entrée aux tables Poker ne sont pas des RPC OWNER; elles vérifient la session utilisateur. Les protections de juridiction/KYC/âge s'appliquent à l'entrée Poker réel.
- Le contrôle des tables de portefeuille confirme une contrainte unique `(user_id,wallet_type)`, un solde non négatif et les trois types FREE/POKER/REWARD. Le trigger `handle_new_user` crée les trois portefeuilles à la création d'un compte.

### Défaut fail-closed potentiel identifié — conversion FREE vers POKER

- La fonction déployée verrouille FREE puis recherche POKER, mais ne vérifie pas explicitement que la ligne POKER existe avant de débiter FREE.
- Si une ligne POKER manque (état incohérent/historique), l'UPDATE POKER peut toucher zéro ligne tandis que le journal est inséré; `transactions.balance_after` est nullable. Le trigger crée normalement cette ligne, mais le cas anormal doit échouer sans mouvement.
- Proposition préparée dans `docs/proposals/convert-free-to-poker-fail-closed/` (README + SQL candidat). Le SQL candidat vérifie la destination avant toute écriture. Il est volontairement hors de `supabase/migrations/`.
- La précision de conversion doit encore être décidée : `numeric(20,6)` peut arrondir la moitié d'un nombre impair de micro-unités (ex. 0.000001 FREE). Ne pas choisir un arrondi métier sans validation OWNER.
- Tests isolés obligatoires : portefeuille cible absent, source absente, solde insuffisant, conversion valide, concurrence et montants limites. Aucune fonction appelée, aucun solde lu individuellement/modifié et aucun changement distant.

### CENTRAL BLUMP — isolement du schéma privé

- Lecture des privilèges de schéma : `blump_private` ne donne USAGE ni à `anon` ni à `authenticated`; le schéma `public` reste utilisable par les rôles API.
- Les seuls droits de table directs observés pour `authenticated` concernent SELECT sur `blump_assistant_conversations` et `blump_assistant_messages`; aucune attribution directe de table à `anon` n'a été retournée.
- Les 5 avertissements `SECURITY DEFINER` doivent rester évalués fonction par fonction; ne pas créer de policies larges sur le schéma privé.

### CI du registre — nouveau head

- Head PR #390 : `ff313f1b399c0ddcf193831c5fcbc201a9d622a7`.
- Les workflows Quality checks, Secret scan, build d'artefact Pages et revue automatisée ont été déclenchés et sont encore en cours au relevé.
- L'étape de publication Pages ne doit pas être exécutée pour cette PR documentaire.
- PR #390 reste ouverte, en brouillon et non fusionnée.


## Vercel — accès rétabli au bon périmètre et cause confirmée (10 décembre 2026)

- Le projet `cash-zone` est accessible dans l'équipe `krs93bangbang-8237` (ID `team_y4VErCDL5eAUwwCXARmwhmhK`). L'erreur 403 précédente venait d'une requête sur un autre scope (`cashzone1` / équipe différente); aucun changement de permission n'a été nécessaire pour consulter le bon projet.
- Le projet est Vite, `live=false`, et le dernier déploiement production `dpl_7rNSviTkLgDKikYU7RQQadXwZLZP` est en `ERROR`, code `git_info_fail`, sur le commit ancien `57b621b470c776ba66cacc00302eefe2ea4d4242`.
- Les événements de build disponibles pour ce déploiement sont vides; la cause technique détaillée n'est pas fournie par les logs accessibles.
- Le contexte Vercel confirme `linkedProjects=[]` pour l'équipe : aucun projet Git lié n'est enregistré actuellement.
- Plusieurs déploiements historiques `READY` sont présents, dont un rollback candidate avec métadonnées Git absentes. Aucun rollback, alias change, Git reconnect, ou déploiement ne doit être tenté sur cette base insuffisante.
- Le périmètre accessible étant le bon, aucune action de consentement supplémentaire n'est requise pour lire les déploiements. Les tentatives sur l'autre équipe ont retourné Team not found et ne sont pas pertinentes pour le projet accessible.



## Vérification de l'état réellement déployé — Telegram et CENTRAL BLUMP

- Supabase CASH ZONE `telegram-auth` est toujours en version 20 et lit uniquement `TELEGRAM_BOT_TOKEN`; il ne sélectionne pas encore de token distinct par bot.
- Supabase CASH ZONE `link-owner-telegram` est toujours en version 6 et lit également le token historique unique.
- Le code multi-bot de la PR #393 n'est donc pas actif en production. La PR a passé Quality checks, Secret scan et build/artefact Pages; l'étape de publication Pages est SKIPPED sur son workflow. PR #393 reste brouillon/non fusionnée.
- Le commentaire de revue sur le parcours de liaison OWNER est enregistré, mais aucune revue indépendante n'est présente et aucun fil inline n'a été ouvert.
- CENTRAL-BLUMP : PR #12 (garde serveur AAL2), PR #22 (parcours TOTP UI) et PR #23 (tests Supabase locaux) restent toutes ouvertes, en brouillon et non fusionnées. CI de #12 et #22 SUCCESS; le workflow local de #23 SUCCESS (pgTAP 21/21 selon le job étendu validé). Aucun facteur TOTP réel ni Edge Function hébergée modifiés.
- L'état déployé et les PR restent séparés : ne pas annoncer BOTH Telegram ou MFA CENTRAL BLUMP comme activés avant intégration, secrets/URLs configurés par OWNER et recette réelle.


## Correction de la réconciliation portefeuille — migration canonique retrouvée

- Le dépôt principal contient déjà la migration locale `supabase/migrations/20261205270000_guard_missing_poker_wallet.sql`. Elle verrouille FREE et POKER, vérifie explicitement l'existence de POKER avant les UPDATE et lève une exception sinon. Elle ne touche aucune ligne de portefeuille lors de son application (remplacement de définition RPC seulement).
- Cette migration est l'une des 11 migrations locales absentes de l'historique distant. La fonction distante lue en lecture seule ne contient pas encore le garde-fou. L'écart est donc une migration en attente, pas un correctif inexistant.
- Le test `supabase/tests/p0_owner_security_regressions.sql` contient déjà une assertion statique pour ce garde-fou.
- Ajout complémentaire sur la branche de PR #390 : `supabase/tests/wallet_conversion_fail_closed.sql`, test pgTAP runtime isolé couvrant POKER absent, FREE absent, solde insuffisant et conversion 2:1. Le workflow `Supabase local migration test` est déclenché par les changements sous `supabase/tests/**`.
- L'ancien SQL candidat dans `docs/proposals/convert-free-to-poker-fail-closed/` est marqué supersédé et interdit d'application pour éviter toute duplication de migration.
- Le ratio 2:1 sur une précision à six décimales peut arrondir les fractions de micro-unité ; aucune nouvelle règle métier n'est imposée. L'arrondi doit être explicitement revu avant évolution de la précision.
- Aucun changement sur la base hébergée, aucun solde touché, aucune migration appliquée.

## Telegram BOTH — tests croisés ajoutés

- Sur la branche de PR #393, le sélecteur frontend conserve désormais les valeurs `botId` inconnues afin que le serveur les refuse au lieu de les convertir silencieusement en bot historique.
- Ajout d'un test HMAC : initData signée par le bot A acceptée par A et rejetée par le bot B.
- Le nouveau head PR #393 est `157290c476454be03a009a6e5022afa2a6391bd6`. Quality checks et Secret scan SUCCESS ; build de vérification Pages SUCCESS ; job Publish Pages SKIPPED. PR toujours brouillon, non fusionnée et non déployée.
- Les secrets BotFather/Supabase et la recette sur les deux applications Telegram restent à la charge de l'OWNER ; aucun secret n'a été lu ou modifié.

## Render — diagnostic complémentaire

- Le service démarre bien `npm start` puis `node server.js` et journalise `CASH ZONE lancé sur le port 10000`.
- Le déploiement actuellement live est toujours celui du 28 novembre, commit `759bd05c` (« Delete Public/Public.html »).
- Aucun log de requête HTTP 503 ni événement d'échec n'est retourné dans la fenêtre consultée. Le dépôt Render configuré reste `krs93bangbang-lab/Cash-zone`, non retrouvé dans les dépôts accessibles à l'intégration GitHub. Ne pas reconnecter ni modifier ce service sans confirmer la propriété du dépôt.


## CI finale — test runtime portefeuille validé (10 décembre 2026)

- La PR #390 a ajouté `supabase/tests/wallet_conversion_fail_closed.sql`.
- Le workflow `Supabase local migration test` a rejoué les migrations dans une stack Supabase jetable et exécuté tous les tests pgTAP.
- Journal GitHub : `Files=19, Tests=215, Result: PASS`. Le nouveau fichier `wallet_conversion_fail_closed.sql` est listé `ok`.
- Le workflow qualité est SUCCESS ; le scan des secrets est SUCCESS ; la vérification/build GitHub Pages est SUCCESS et le job de publication reste SKIPPED.
- PR #390 reste ouverte, en brouillon et non fusionnée. Le test valide le code/migrations locaux de la branche, pas la base Supabase hébergée.
- La migration `20261205270000_guard_missing_poker_wallet.sql` reste en attente de réconciliation distante. Aucun déploiement SQL n'a été exécuté.


## Préflight de données — 11 migrations en attente (lecture seule)

- `owner_agent_tasks` contient actuellement 1 ligne et sa catégorie est `FONCTIONNALITE`, valeur autorisée par la migration d'alignement. La colonne `source_device` n'existe pas encore dans la base hébergée ; la table `owner_agent_task_events`, les tables de recherche/ordonnancement/runtime et les tables Offerwall.GG visées par les migrations en attente n'existent pas encore. Leurs créations sont donc des ajouts de schéma, pas des modifications de données existantes dans l'état observé.
- `ayet_reward_events` contient actuellement 0 ligne ; sa clé primaire distante est encore `(transaction_id)`, et les colonnes `recovery_due` / `recovered_amount` sont absentes. Le backfill de dette AYET de la migration `20261206010000_ayet_chargeback_idempotency.sql` porterait sur zéro ligne à la date du contrôle. La modification de clé primaire et les nouvelles colonnes restent néanmoins des changements de schéma à valider avec une sauvegarde.
- Un seul profil OWNER existe dans le projet hébergé. Les six rôles ajoutés par `20261205280000_reconcile_agent_manifest_registry.sql` ne sont pas encore présents. La migration les insère en `CONFIGURED` (et `enabled=true`), mais la RPC `owner_can_agent_perform` exige explicitement le statut `ACTIVE` avant exécution. Ne pas interpréter leur insertion comme une activation.
- Le test local de migration complet reste SUCCESS (73 migrations, 19 fichiers pgTAP, 215 assertions PASS). Ce succès n'applique aucune migration à la base distante.
- Aucun préflight n'a écrit de donnée ; les requêtes ont été limitées aux métadonnées et agrégats.



## CENTRAL BLUMP — écart AAL2 confirmé sur les fonctions hébergées

- La base Supabase CENTRAL BLUMP conserve 9 migrations ; la migration AAL2 de la PR #23 n'est pas appliquée.
- L'Edge Function hébergée `central-assistant v3` valide le JWT avec `auth.getUser` et appelle `is_blump_owner`, mais son code déployé ne lit pas le claim `aal2`.
- L'Edge Function hébergée `claim-owner-invite v3` valide l'utilisateur et l'e-mail confirmé, mais ne vérifie pas AAL2 avant l'appel RPC service_role.
- Les PR #12 (Edge Functions + SQL de revue), #22 (garde UI) et #23 (migration + tests DB locaux) sont toutes brouillon/non fusionnées. CI #12/#22 SUCCESS et pgTAP #23 21/21 PASS.
- Les commentaires de revue ont été ajoutés aux PR #12 et #23 pour signaler cet écart hébergé. Pas d'activation, de migration, d'invitation ou de facteur TOTP réel.
- Tant que ces PR ne sont pas validées et déployées dans le bon ordre, CENTRAL BLUMP ne doit pas être présenté comme protégé AAL2 en production.



## Résultats CI consolidés — 10 décembre 2026 (dernier relevé)

### CASH ZONE — PR #390

- Head au relevé initial de cette recette : `e704c9dbd34d012d886e46ad66c67956f363c445`.
- Quality checks : SUCCESS.
- Secret scan : SUCCESS.
- Build/UX/Pages artifact : SUCCESS ; job `Publish to GitHub Pages` : SKIPPED.
- Supabase local : SUCCESS — job `Replay migrations in disposable local Supabase`.
- Le log confirme 62 migrations distantes, 9 alias, 73 fichiers SQL locaux et 11 migrations en attente.
- Les 73 fichiers SQL locaux ont été rejoués dans une stack Supabase jetable.
- 19 fichiers pgTAP et 215 assertions : `Result: PASS`, incluant le test runtime `wallet_conversion_fail_closed.sql`.
- La stack jetable a été arrêtée. Aucune migration n'a été appliquée à la base hébergée.
- La migration `20261205270000_guard_missing_poker_wallet.sql` reste l'une des 11 migrations en attente de réconciliation distante.

### CASH ZONE — PR #393 Telegram BOTH

- Test croisé ajouté : initData signée par bot A acceptée par token A et refusée par token B.
- Les deux Edge Functions n'écrivent plus l'objet d'exception de validation dans les journaux ; elles n'émettent qu'un message fixe.
- Les tests CI du head précédent étaient verts ; les changements de journalisation viennent d'être commités sur la branche et leur nouvelle CI est en cours.
- Le document OWNER confirme que la liaison Telegram OWNER est une action séparée à auditer, distincte du login général ; aucun appel UI à `link-owner-telegram` n'est attendu dans le parcours d'authentification standard.
- PR #393 reste brouillon, non fusionnée. Secrets BotFather/Supabase et recette réelle restent bloquants.

### Environnements de test

- Aucune branche Supabase de développement n'existe actuellement pour CASH ZONE.
- Le tarif de branche annoncé est de 0,01344 USD/heure ; aucune branche payante n'a été créée.


## Cibles de publication et Render — vérification publique (10 décembre 2026)

- Cloudflare Worker `https://cash-zone.krs93bangbang.workers.dev/` : page accessible, titre CASH ZONE, interface responsive détectée.
- GitHub Pages `https://lekmask.github.io/Cash-zone/` : page accessible, même contenu/titre que le Worker.
- Les deux cibles présentent encore une interface d'accueil/aperçu avec « Tes portefeuilles » et « À découvrir » ; ce contrôle HTTP ne prouve pas l'authentification, les transactions ou les intégrations métier en fonctionnement.
- Render `https://cash-zone-gn32.onrender.com/` : toujours HTTP 503 à la vérification publique.
- Render indique un déploiement `live` historique du 28 novembre sur commit `759bd05c4d6c6741ebeeed42f87bcd1a6c758e6f`; le service redémarre `npm start` et journalise « CASH ZONE lancé sur le port 10000 », mais l'URL renvoie encore 503.
- Le service Render est configuré en auto-deploy sur `main`, depuis `krs93bangbang-lab/Cash-zone`, dépôt distinct du dépôt GitHub principal accessible `lekmask/Cash-zone`. Le dépôt source Render n'est pas accessible par l'intégration GitHub; ne pas reconnecter ni remplacer le dépôt sans vérifier le propriétaire et l'intention.
- Les journaux Render filtrés ne montrent pas d'erreur exploitable; le diagnostic reste bloqué par l'absence d'accès au dépôt source et de logs applicatifs détaillés.
- Vercel : projet consultable, mais `live=false`, dernier déploiement production `ERROR/git_info_fail`, aucun projet Git lié. Pas de rollback/reconnexion/déploiement.



## Analyse financière ciblée — AYET et Offerwall.GG (10 décembre 2026)

### AYET — écart entre Edge Function active et RPC SQL hébergée

- Edge Function `ayet-rewards` est ACTIVE, version 15. Elle vérifie une signature HMAC, l'UUID du compte, les adslots autorisés et appelle `public.apply_ayet_reward(...)`.
- La fonction SQL actuellement hébergée a été lue en lecture seule. Elle utilise encore `ON CONFLICT (transaction_id) DO NOTHING` et calcule le nouveau solde avec `greatest(0, balance + p_amount)`.
- Conséquence : une rétrofacturation utilisant le même `transaction_id` que la conversion initiale peut être traitée comme doublon ; si le solde est insuffisant, le débit est limité au solde disponible et le reliquat n'est pas conservé comme dette à récupérer.
- La migration locale en attente `20261206010000_ayet_chargeback_idempotency.sql` introduit une clé primaire composite `(transaction_id, callback_type)`, les champs `recovery_due` / `recovered_amount` et une récupération progressive sur les conversions suivantes.
- Cette migration contient un UPDATE de lignes historiques `ayet_reward_events` pour recalculer `recovery_due`. Elle ne modifie pas directement les soldes lors de son application, mais modifie le registre financier historique.
- Les chargebacks déjà rejetés par l'ancienne clé primaire ne peuvent pas être reconstruits par SQL seul : rapprochement obligatoire avec les rapports fournisseur AYET avant correction des événements manquants.
- La fonction SQL en production et la migration candidate ont la même signature d'appel, mais leur sémantique de chargeback diffère. Ne pas annoncer la protection corrigée tant que la migration n'est pas réconciliée et appliquée avec sauvegarde restaurable et approbation OWNER.
- Les secrets et le volume de callbacks réels n'ont pas été lus ; l'activité effective du partenaire n'est donc pas établie.

### Offerwall.GG — intégration partielle, pas de backend hébergé confirmé

- Le frontend et le code source Edge Function `offerwall-gg-rewards` existent dans le dépôt principal.
- L'appel `get_edge_function` sur Supabase hébergé retourne NotFound pour `offerwall-gg-rewards`.
- La RPC SQL `apply_offerwall_gg_reward(...)` n'existe pas dans la base hébergée au contrôle en lecture seule.
- Les tables et RPC sont préparées dans la migration locale `20261203120000_offerwall_gg_rewards.sql`, parmi les 11 migrations en attente.
- Les tests de CI valident le code et les garde-fous de signature HMAC, le mode test sans crédit, l'idempotence et les récupérations ; cela ne signifie pas que le fournisseur est connecté ou que le callback est opérationnel.
- Ne pas configurer le partenaire, publier l'Edge Function ni appliquer cette migration avant confirmation du compte éditeur, du secret côté coffre, de l'URL de callback et d'une recette sandbox.

### Classement des 11 migrations en attente

- **Changements de sécurité OWNER** : `20261204170000_owner_rpc_require_aal2.sql` remplace les contrôles de 16 RPC sensibles et les politiques OWNER ; tests locaux réussis, mais recette réelle AAL2 toujours nécessaire.
- **Écritures de configuration IA** : `20261205280000_reconcile_agent_manifest_registry.sql` insère six rôles, leurs permissions et liens d'assistant pour le compte OWNER, avec statut CONFIGURED et permissions prévues en lecture seule. Cela reste une mutation de configuration et nécessite une approbation explicite.
- **Registre financier AYET** : `20261206010000_ayet_chargeback_idempotency.sql` modifie la clé primaire et les champs/valeurs historiques de suivi de rétrofacturation ; rapprochement fournisseur requis.
- **Nouvelles fonctions de récompenses** : `20261203120000_offerwall_gg_rewards.sql` crée les tables et RPC de crédits/retours FREE ; intégration backend non déployée.
- **Orchestration OWNER** : les migrations research worker, scheduler ledger, catégories, leases, runtime et transitions créent des tables/RPC et modifient des contrats de tâches ; replay local réussi, vérifier les consommateurs et droits de rôle avant toute application.
- **Correction portefeuille** : `20261205270000_guard_missing_poker_wallet.sql` est testée en runtime dans la stack jetable ; ne pas isoler son application du reste de l'historique.

**Décision de sécurité :** les 11 migrations restent en attente. Le replay local complet prouve la cohérence de la séquence sur une base vierge ; il ne prouve pas l'absence de conflit avec les données et objets déjà présents sur Supabase hébergé. Exiger sauvegarde restaurable, comparaison objet par objet, rapprochement AYET et approbation OWNER explicite avant tout `db push`.


## Réconciliation inter-prestataires — 10 décembre 2026 (lecture seule)

### Dépôts, CI et publication

- Dépôts canoniques accessibles : `lekmask/Cash-zone` et `lekmask/CENTRAL-BLUMP`. Les deux restent séparés ; CASH ZONE utilise son projet Supabase et CENTRAL-BLUMP son propre projet Supabase.
- Vercel expose deux projets homonymes (`cash-zone`, `central-blump`). Les deux sont `live=false`; leur dernier déploiement de production est en `ERROR` avec `git_info_fail`. Des déploiements antérieurs sont `READY`, mais aucun rollback, rattachement Git ou nouveau déploiement n'a été tenté.
- La CI de la PR documentaire #390 sur le head `3e5902f` est terminée : Quality checks, Secret scan, build/artefact Pages et test local des migrations SUCCESS. L'événement est `pull_request`; le job de publication Pages est conditionné à un lancement manuel sur `main`, donc cette exécution n'a pas publié le site.
- Cloudflare : le Worker `cash-zone` existe. Le relevé de déploiement le plus récent est daté du 9 décembre et affecte 100 % du trafic à une version. Aucun domaine personnalisé n'est attaché dans la carte projet ; les réglages Worker lus ne montrent pas d'observabilité/logpush configurée.
- Le compte Cloudflare indique toujours que l'obligation 2FA n'est pas activée. À faire par le propriétaire dans les paramètres de sécurité avant les opérations d'administration sensibles ; aucun réglage de compte n'a été modifié ici.

### Render — cause de panne plus précise

- Le service `Cash-zone` est configuré en auto-déploiement sur `main`, mais pointe vers `krs93bangbang-lab/Cash-zone`, distinct du dépôt canonique `lekmask/Cash-zone`.
- La lecture GitHub de ce dépôt configuré retourne `404 Not Found` avec l'identité GitHub connectée.
- Les journaux Render du 10 décembre montrent que `npm start` démarre le serveur sur le port 10000, puis échoue à répétition sur `ENOENT: no such file or directory, stat '/opt/render/project/src/public/index.html'`.
- Ne pas remplacer le dépôt, changer le root directory, ni déclencher un nouveau déploiement avant d'avoir confirmé l'origine voulue et comparé les fichiers. Le service n'a pas été modifié.

### Supabase CASH ZONE — relevé distant actualisé

- Projet `cash-zone` : `ACTIVE_HEALTHY`, région `eu-west-3`.
- Schéma `public` : 61 tables ; historique distant : 62 migrations ; 16 Edge Functions en état ACTIVE.
- Le snapshot `supabase/migrations/remote-history.json` décrit 73 fichiers SQL locaux : 62 reliés aux 62 versions distantes (dont neuf alias de nommage et trois sources récupérées), et **11 migrations locales en attente**. La comparaison par simple préfixe de nom produit de faux écarts pour les alias ; utiliser le snapshot et ses correspondances, pas une comparaison naïve des timestamps.
- Contrôles Supabase : protection contre les mots de passe compromis désactivée ; 35 fonctions `SECURITY DEFINER` appelables par `authenticated` ; 17 alertes de politiques RLS permissives multiples. Les avertissements SECURITY DEFINER nécessitent une revue fonction par fonction : plusieurs fonctions sensibles échantillonnées contiennent déjà des contrôles OWNER ou une restriction à `auth.uid()`. Ne pas révoquer en bloc les droits.
- Les 11 migrations en attente restent gelées. Aucun `db push`, aucune migration distante, aucun changement de solde, de profil, de rôle, d'ACL ou de secret n'a été exécuté.

### Supabase CENTRAL-BLUMP et MFA OWNER

- Projet `central-blump` : `ACTIVE_HEALTHY`, région `eu-west-3`, neuf migrations applicatives distantes.
- Le schéma privé contient neuf agents et sept assistants planifiés ; `owner_memberships` ne contient aucun membre OWNER actif et `owner_invites` contient une invitation en attente au relevé.
- Les PR #12 (garde serveur AAL2), #22 (parcours TOTP UI) et #23 (tests PostgreSQL local isolé) restent ouvertes et en brouillon. Le workflow local de la PR #23 a terminé avec succès sur une stack éphémère, migrations rejouées puis pgTAP exécuté ; cela ne valide pas les appels HTTP Edge Functions ni l'enrôlement TOTP réel.
- Ne pas réclamer l'invitation réelle, enrôler un facteur MFA sur le compte réel, fusionner les PR en bloc ou toucher à la base hébergée pendant la recette.

### Telegram — décision OWNER « both »

- La PR #393 porte la décision de prendre en charge les deux bots `@Agent_cashbot` et `@Czfr65bot` pour une seule application et les mêmes comptes/portefeuilles. Elle reste en brouillon et non fusionnée.
- La PR #399 contient le correctif de routage strict basé sur la branche de #393 ; la PR #398 est une variante antérieure du même chantier. Ne pas fusionner plusieurs variantes sans comparaison finale des diffs.
- Les secrets serveur des deux bots et les deux URLs Mini App BotFather restent à configurer et tester manuellement par OWNER. Aucun token, webhook, secret Supabase ou paramètre BotFather n'a été lu ou modifié.

### Actions expressément non exécutées

Aucune fusion de PR, fermeture de branche, suppression de ressource, reconnexion Vercel/Render, modification de secret, changement de compte, migration distante, activation de fournisseur de récompenses/paiement/poker, ni publication en production. Ce relevé met à jour le diagnostic et les preuves ; il ne transforme pas les intégrations préparées en intégrations actives.


## Contrôle de suivi — 10 décembre 2026, 03:10 UTC

- Le commit documentaire `0da2f6c30a4b02b6644d83314feb5ecb3ab76ae8` a passé le workflow CASH ZONE Quality checks : SUCCESS. Le Secret scan et le build Pages du même commit ont également été vérifiés SUCCESS. Le job Pages de publication est SKIPPED : aucun site n'a été publié. La PR #390 reste ouverte, en brouillon et non fusionnée.
- Render : le service `Cash-zone` et son dernier déploiement `dep-dc5jdjr3t69s73aff4e0` sont déclarés `live` par l'API Render. Cela corrige le diagnostic précédent qui présentait le service comme simplement cassé. En revanche, la configuration du service pointe toujours sur `krs93bangbang-lab/Cash-zone`, et non sur le dépôt canonique `lekmask/Cash-zone`. Le journal antérieur indiquait une erreur ENOENT sur `src/public/index.html`; il ne suffit pas à prouver que le déploiement live actuel est fonctionnel. URL Render connue : https://cash-zone-gn32.onrender.com. Vérification HTTP et choix de la source canonique restent à faire avant toute modification.
- Vercel : les deux projets ont encore un déploiement de production le plus récent en état ERROR (CASH ZONE : `dpl_7rNSviTkLgDKikYU7RQQadXwZLZP`; CENTRAL-BLUMP : `dpl_J8ZjmQtBXL7GrNt7EnDPny1Vrt1S`). Des déploiements antérieurs sont READY. Aucun rollback, reconnexion Git ou redéploiement effectué.
- Supabase CASH ZONE : la liste actuelle de l'API renvoie 61 migrations distantes, versions de `20261130193623` à `20261206000122`. Les anciens totaux de 62/73 doivent être considérés comme un relevé antérieur et ne pas servir de référence actuelle sans réconciliation des alias et du snapshot. Aucune migration distante exécutée.
- Les checks de statut simples pour les commits des PR Telegram #393 et #399 ne renvoient pas de statuts classiques attachés (0 status). Cela ne signifie pas que les workflows GitHub Actions sont passés ; il faut consulter les runs Actions par SHA avant revue.
- Les PR #393 et #399 restent des brouillons séparés; #399 cible la branche de #393. Ne pas fusionner dans `main` ni configurer BotFather/secrets à distance.
- Les PR CENTRAL-BLUMP #12, #22 et #23 restent des brouillons. La réussite de tests locaux SQL n'autorise pas une migration distante ni l'activation d'un OWNER réel.

### Garde-fous inchangés

Pas de fusion de PR, suppression, modification de branche principale, déploiement, rollback, migration Supabase distante, changement de secret, changement de rôle/ACL, modification de portefeuille, ni activation de paiement/poker. Les actions restantes qui nécessitent un choix de source, une authentification réelle ou une approbation de production sont conservées comme étapes manuelles explicites.


## Vérification HTTP Render — 10 décembre 2026, 03:11 UTC

- L'URL publique du service Render `https://cash-zone-gn32.onrender.com` a été interrogée sans authentification ni interaction : réponse HTTP **503**. Le déploiement est donc marqué `live` dans les métadonnées Render mais le point d'entrée public ne sert pas actuellement une réponse exploitable.
- Cause probable à confirmer dans les logs/runtime : mauvais dépôt configuré (`krs93bangbang-lab/Cash-zone`) et erreur antérieure `ENOENT src/public/index.html`. La correction sûre consiste à comparer le dépôt configuré avec le dépôt canonique et préparer un correctif isolé ; ne pas changer le dépôt lié ni déclencher un nouveau déploiement sans approbation explicite.


## Mise à jour du diagnostic Render après redémarrage — 10 décembre 2026, 03:12 UTC

- Une nouvelle interrogation de l'URL Render a renvoyé HTTP **404** (la vérification précédente, avant le redémarrage de l'instance, avait renvoyé 503). Le journal le plus récent montre un nouveau processus `npm start -> node server.js` qui annonce son écoute sur le port 10000 à 03:09:32 UTC; aucun message d'erreur n'est présent dans l'extrait postérieur à ce redémarrage.
- Les erreurs `ENOENT /opt/render/project/src/public/index.html` sont confirmées sur l'instance précédente (02:45–02:46 UTC). L'état exact est donc : service Render déclaré live, nouvelle instance démarrée, endpoint public non validé (404), et configuration de dépôt toujours incohérente. Ne pas conclure à une réparation ni lancer un déploiement.
- Pour réparer proprement, comparer l'ancienne source Render et le dépôt canonique, puis choisir explicitement une seule stratégie : soit restaurer le dépôt attendu par le service, soit préparer un nouveau service depuis le dépôt canonique avec commandes Vite adaptées. Aucune des deux opérations n'est faite.


## Vérification parallèle des PR et de la CI — 10 décembre 2026, 03:15 UTC

### CASH ZONE — double bot Telegram
- PR #393 head `8e30903aeb7b563f3743b3dda8bbbbf80c89e767` : job qualité SUCCESS (installation, tests de politique, type-check Deno, tests Telegram, audit dépendances, build, smoke tests navigation/accessibilité). Le contrôle Cloudflare Worker de preview est SUCCESS; scan de secrets SUCCESS. Publication GitHub Pages SKIPPED et Supabase Preview SKIPPED. Aucun déploiement de production ni migration distante.
- PR #399 head `31fd8ead072b31502230c4e3f11cc10b58b8f976` : job qualité SUCCESS, y compris le nouveau test Node de routage strict; scan de secrets SUCCESS; Cloudflare Worker preview SUCCESS. Les deux PR restent ouvertes, brouillon et non fusionnées.
- La revue des fichiers confirme que le sélecteur `botId` est une indication de routage publique seulement; le serveur choisit un token secret propre au bot et vérifie HMAC de `initData`. Le token historique ne sert de repli que pour `czfr65bot`; `agent_cashbot` exige son token dédié. La recette BotFather et la présence des secrets restent manuelles.

### CENTRAL-BLUMP — MFA OWNER
- PR #12 : head `70509aae9b43af55ff94a086f4751d656028d532`, CI complète SUCCESS (tests Node, type-check Deno, build).
- PR #22 : head `3975ce54b40ba78d2cbb8b39559a967e64acc144`, CI SUCCESS (tests UI MFA, type-check Edge Functions, build). La revue du diff confirme que l'initialisation et l'affichage du chat sont bloqués tant que le niveau MFA n'est pas vérifié.
- PR #23 : head `961d7659ede98e1c3dab34d7238576e183a98787`, job PostgreSQL local éphémère SUCCESS : stack démarrée, migrations rejouées, pgTAP exécuté, stack arrêtée. Aucune base distante utilisée. Le nombre précis de tests doit être lu dans le log détaillé avant d'être revendiqué; la CI confirme le succès du job.
- Les trois PR restent brouillons/non fusionnées. Le parcours TOTP réel et la recette HTTP Edge Functions ne sont pas validés.

### CASH ZONE — réconciliation des migrations
- Sur le head documentaire `0a020bb3cba13ddf3949502f6363368f2aeebda9`, les jobs Build/Smoke, Quality, Secret scan, et build/artefact Pages sont SUCCESS. Publication Pages et Supabase Preview sont SKIPPED. Le Worker Cloudflare de preview est SUCCESS.
- Un nouveau job de replay des migrations sur Supabase local jetable a été ajouté à la CI; au dernier relevé, il est encore `in_progress` après validation du snapshot de migration. Les étapes de démarrage, replay complet, assertions de sécurité, historique et arrêt ne sont pas encore terminées. Aucun résultat de migration ne doit être annoncé avant la fin du job.
- Aucun `db push`, aucune migration distante ni modification des deux projets Supabase actifs.

### Render — source canonique et incompatibilité de démarrage
- Le dépôt Render configuré `krs93bangbang-lab/Cash-zone` est distinct du dépôt canonique et son URL GitHub ne se résout pas sous l'identité connectée.
- Le dépôt canonique `lekmask/Cash-zone` ne contient pas `server.js` et son `package.json` ne définit pas de script `start`; il s'agit d'une application Vite (scripts `dev`, `build`, `preview`). Le service Render actuel est configuré en Node avec `npm install` puis `npm start`. Changer simplement le dépôt ne suffirait donc pas et risquerait un déploiement cassé.
- Une migration vers un hébergement statique Render nécessiterait une modification du type/configuration du service, les variables de build publiques Supabase (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` ou `VITE_SUPABASE_ANON_KEY`) et une règle SPA. Ces valeurs doivent être configurées via le tableau de bord; ne pas les copier dans ce dépôt.
- Aucune configuration Render modifiée et aucun nouveau service créé. Décision d'hébergement et approbation de changement requises avant toute modification.

### Vercel
- Les déploiements de production les plus récents des projets CASH ZONE et CENTRAL-BLUMP restent ERROR; les anciens déploiements READY sont conservés. Le rattachement Git et les logs de build nécessitent une correction dans le tableau de bord Vercel; aucune action de déploiement/rollback effectuée.

### Garde-fous
Toutes les PR restent des propositions de revue. Pas de fusion, modification de production, déploiement, rollback, migration distante, changement de secrets, changement OWNER/MFA réel, solde, portefeuille, paiement ou fournisseur de poker.


## Suite de contrôle — 10 décembre 2026, 03:16 UTC

### Statut des PR et contrôles
- PR #393 (deux bots) : Verify/build SUCCESS, build/smoke SUCCESS, secret scan SUCCESS, preview Cloudflare Worker SUCCESS. GitHub Pages publication SKIPPED et Supabase Preview SKIPPED. Toujours brouillon/non fusionnée.
- PR #399 (routage strict) : build/smoke SUCCESS, secret scan SUCCESS, preview Worker SUCCESS; Supabase Preview SKIPPED. Toujours brouillon/non fusionnée.
- PR #390 (ce registre) sur head `b8db31d088e47c58a309855fa6c41f7ebac473cb` : Verify/build SUCCESS, build/smoke SUCCESS, secret scan SUCCESS, Worker preview SUCCESS; Pages publication et Supabase Preview SKIPPED. Le replay local Supabase du nouveau head est encore IN_PROGRESS au dernier contrôle. Le replay précédent a terminé avec 19 fichiers pgTAP / 215 tests / PASS; ne pas attribuer ce résultat au nouveau head avant fin de son job.
- Aucune PR n'a été fusionnée. Les previews Worker sont des environnements de branche, pas la production.

### Vercel — cause précise
Les deux déploiements de production les plus récents ont le code d'erreur explicite `git_info_fail` :
- CASH ZONE : `dpl_7rNSviTkLgDKikYU7RQQadXwZLZP`, commit `57b621b470c776ba66cacc00302eefe2ea4d4242`, projet framework Vite.
- CENTRAL-BLUMP : `dpl_J8ZjmQtBXL7GrNt7EnDPny1Vrt1S`, commit `1b350f3f677ffd6dcf03a2db65d29810579ff199`, projet framework Vite.
Le code d'erreur indique un échec d'obtention des informations Git avant une publication exploitable; ce n'est pas un défaut prouvé du code Vite. Conserver les anciens déploiements READY. Reconnexion/autorisation de l'intégration Git à effectuer dans les paramètres Vercel, puis lancer une preview seulement après confirmation. Aucune reconnexion ni redéploiement effectué.

### Render — panne toujours reproductible
La configuration distante est encore un Web Service Node sur le dépôt `krs93bangbang-lab/Cash-zone`, branche `main`, build `npm install`, start `npm start`, URL `https://cash-zone-gn32.onrender.com`. Les logs les plus récents montrent de nouveau `node server.js`, puis `ENOENT: no such file or directory, stat '/opt/render/project/src/public/index.html'`. Le message « CASH ZONE lancé sur le port 10000 » n'est donc pas une preuve de santé HTTP. Le dépôt canonique `lekmask/Cash-zone` est une app Vite sans serveur Node `server.js` ni script `start`; un simple changement de dépôt n'est pas une correction valide.
Option recommandée à préparer (pas à exécuter) : nouveau service Render Static Site séparé, lié au dépôt canonique, build `npm ci && npm run build`, répertoire publié `dist`, fallback SPA `/* -> /index.html`. Vérifier le lockfile et les variables Vite publiques avant création; ne pas recopier de secret côté navigateur. Conserver l'ancien service jusqu'à recette du nouveau et décision OWNER. Aucun service créé, modifié ou supprimé.

### Sécurité Supabase — alertes à traiter sans correction aveugle
- CASH ZONE : alertes Auth sur la protection contre les mots de passe compromis désactivée; 35 fonctions `SECURITY DEFINER` exécutables par `authenticated`.
- CENTRAL-BLUMP : 5 fonctions `SECURITY DEFINER` exécutables par `authenticated`.
Ces alertes de lint ne prouvent pas à elles seules une vulnérabilité exploitable : certaines fonctions sont conçues pour l'usage authentifié et doivent vérifier explicitement `auth.uid()`, le rôle OWNER, AAL2, les droits sur la ressource et les paramètres. Étape sûre suivante : inventorier signature, définition, ACL, appels frontend/Edge Function et tests de chaque fonction; classer « intended / overbroad / unsafe »; préparer des révocations ciblées et tests négatifs sur Supabase local. Ne pas révoquer en masse.
- La protection des mots de passe compromis doit être activée dans Auth après vérification des conséquences pour l'inscription et la réinitialisation, avec plan de retour arrière. Aucun paramètre Auth distant modifié.

### Prestataires historiques et intégrations — clarification
Le registre `docs/integrations/README.md` est la source de statut à jour. Bolt.new est bien conservé comme ancien environnement de développement, mais sa connexion de compte et ses autorisations ne sont pas confirmées. Google Cloud n'a que du code Terraform/workflows à ce stade. AYET a une fonction distante, mais aucun callback de test réel ni événement crédité; la logique de chargeback a un reliquat non reporté. Offerwall.GG, Monetag, AdsGram, Telegram Ads, WhiteCasino, Blomp/Memory Cloud, les fournisseurs cartes cadeaux, paiement/virement et poker restent non recettés/non opérationnels ou à choisir. Les noms de fournisseurs IA supplémentaires (OpenRouter, Groq, Cerebras, Gemini, Anthropic, Mistral, DeepSeek, Together AI, Workers AI) restent une proposition non fusionnée; OpenAI côté serveur est le seul fournisseur courant déclaré dans le registre. Aucun prestataire ne doit être qualifié d'actif sur la seule présence de code.

### Garde-fous maintenus
Aucune modification de service Render/Vercel/Cloudflare, aucune bascule de DNS/domaine, aucune migration distante, aucun changement ACL/RLS/Auth, aucun secret lu ou écrit, aucune fusion, aucun déploiement de production, aucun changement d'identité OWNER, portefeuille, paiement ou fournisseur de jeu.


## Vérification ciblée des fonctions SECURITY DEFINER et CENTRAL-BLUMP — 10 décembre 2026, 03:17 UTC

### CASH ZONE
- Requête PostgreSQL en lecture seule sur les définitions et ACL : 35 fonctions `SECURITY DEFINER` exécutables par `authenticated`; les 35 contiennent un contrôle explicite de session, d'identité, de privilège ou de rôle OWNER dans leur définition.
- Les helpers `is_owner()` et `is_owner_aal2()` exigent l'identité `auth.uid()`, le rôle OWNER dans `owner_account_members`/profiles, et le claim AAL2. `is_privileged()` délègue à `is_owner()`.
- Exemple de fonction de configuration sensible : `configure_wheel` vérifie `is_owner()` avant toute écriture. `owner_adjust_wallet`, `owner_set_user_role` et `owner_review_withdrawal` font aussi leur garde OWNER dans le corps SQL.
- Cette inspection explique une partie des alertes de lint : elles détectent les fonctions SECURITY DEFINER exposées à authenticated, mais ne prouvent pas à elles seules que la fonction est sans contrôle d'accès. Il reste à faire une revue sémantique complète des entrées, autorisations, effets de bord, contraintes d'idempotence et tests négatifs; aucune révocation globale n'est justifiée.
- Protection des mots de passe compromis toujours désactivée; changement Auth distant non effectué.

### CENTRAL-BLUMP — risque RPC direct identifié et correctif testé
- Base hébergée lue sans mutation : 0 membership OWNER et 1 invitation OWNER en attente.
- Les trois RPC assistant actuellement déployées (`append_blump_assistant_messages`, `get_blump_agent_prompt`, `get_or_create_blump_assistant_conversation`) sont exécutables par `authenticated`; leur définition appelle `is_blump_owner()`, mais ce helper ne vérifie que le membership actif, pas le claim AAL2. Ainsi, si l'invitation OWNER était activée avant déploiement du correctif, une session AAL1 pourrait satisfaire la garde SQL directe, même si l'interface et l'Edge Function bloquent déjà AAL1. Risque conditionnel confirmé par inspection des définitions, pas par exploitation.
- PR #12 propose de vérifier explicitement le claim AAL2 dans chacune des trois RPC et de retirer l'exécution à `public/anon`, en gardant `authenticated` avec garde interne.
- PR #23 est basée sur la branche de PR #12; log CI confirmé : migration AAL2 appliquée sur Supabase local jetable, pgTAP 1 fichier / 21 tests / PASS, stack arrêtée.
- Commentaire technique ajouté à PR #12 pour rendre explicite le risque RPC direct et la séquence de validation. PR #12 et #23 restent ouvertes/brouillons; aucune migration distante ni activation OWNER réelle.
- Étape suivante : revue indépendante du SQL, tests HTTP réels Edge Function sur environnement jetable, TOTP synthétique, puis seulement décision OWNER de fusion et déploiement.

### CASH ZONE — replay local du head précédent
Le workflow `Replay migrations in disposable local Supabase` du commit `b8db31d088e47c58a309855fa6c41f7ebac473cb` s'est terminé SUCCESS : démarrage, replay de toutes les migrations, assertions sécurité/schéma, vérification historique et arrêt de la stack ont réussi. Ce replay est isolé et n'a touché aucun projet hébergé. Le nouveau commit documentaire déclenche une nouvelle CI distincte.


## Réconciliation exacte de l'historique des migrations — 10 décembre 2026, 03:18 UTC

Une comparaison fraîche a été faite entre l'API Supabase distante, le snapshot `supabase/migrations/remote-history.json` et les noms des fichiers locaux :
- Historique distant actuel : 62 versions.
- Snapshot versionné : 62 versions.
- Différence entre les ensembles de versions distantes et snapshot : aucune.
- Fichiers SQL locaux : 73.
- Correspondances attendues : 62 versions distantes, dont neuf alias explicites de nom/timestamp; trois sources SQL historiques avaient été récupérées depuis une branche antérieure et leur checksum distant n'est pas disponible.
- Fichiers locaux non présents dans l'historique distant : 11, conservés en attente de revue isolée : `20261203080000_owner_research_worker.sql`, `20261203120000_offerwall_gg_rewards.sql`, `20261204170000_owner_rpc_require_aal2.sql`, `20261204193000_owner_agent_scheduler_run_ledger.sql`, `20261205200000_align_owner_task_categories.sql`, `20261205210000_harden_owner_agent_lease_nulls.sql`, `20261205240000_owner_agent_orchestration_runtime.sql`, `20261205250000_owner_task_transitions.sql`, `20261205270000_guard_missing_poker_wallet.sql`, `20261205280000_reconcile_agent_manifest_registry.sql`, `20261206010000_ayet_chargeback_idempotency.sql`.

La validation CI de noms/versions et le replay complet des 73 fichiers sur Supabase local jetable sont réussis. Cela ne compare pas le contenu SQL local à la définition réellement appliquée sur l'hébergé et ne rend pas les 11 migrations « appliquées ». Les alias et sources récupérées nécessitent encore une comparaison SQL sémantique; les 11 fichiers en attente nécessitent revue indépendante, sauvegarde vérifiable et approbation OWNER avant toute action distante. Aucun `db push` ni migration hébergée effectué.


## Recontrôle transversal — 10 décembre 2026, 22:00 UTC

### CI et branches
- Le head du registre d48ae2278ed983f4079cf8e33466974c6d7c7f14 a terminé ses workflows : Quality checks SUCCESS, Secret scan SUCCESS, Supabase local migration test SUCCESS et workflow de préparation GitHub Pages SUCCESS. Le job de publication Pages est distinct et reste SKIPPED : aucune publication Pages n'est revendiquée.
- CASH ZONE PR #393 reste ouverte, en brouillon et non fusionnée; son head a Quality checks et Secret scan SUCCESS. PR #399 reste ouverte, en brouillon et non fusionnée; Secret scan PR SUCCESS. La vérification push de son head est suivie séparément.
- CENTRAL-BLUMP PR #12 et #22 restent ouvertes, en brouillon et non fusionnées; CI SUCCESS. PR #23 conserve le replay local isolé avec 21 tests pgTAP PASS.
- L'installation GitHub du connecteur est présente sur le compte utilisateur et sélectionne tous les dépôts. Cela ne prouve pas une connexion Git Vercel. La liste des espaces GitHub exposés par Vercel est vide dans le contexte consulté; les deux projets Vercel existent mais restent live=false, avec dernier déploiement de production ERROR (git_info_fail). La reconnexion Git Vercel doit donc être faite depuis le tableau de bord; ne pas créer un projet Vercel parallèle ni déclencher un déploiement pour contourner ce blocage.

### Supabase — état hébergé relu en lecture seule
- Les deux projets sont ACTIVE_HEALTHY en région eu-west-3.
- CASH ZONE : 62 migrations hébergées, 16 Edge Functions actives. Les 11 migrations locales hors historique distant restent non appliquées et en attente de revue.
- CENTRAL-BLUMP : 9 migrations hébergées, 3 Edge Functions actives. Les tables OWNER sont dans le schéma privé blump_private : 0 membership OWNER et 1 invitation avec statut pending au contrôle. Ne pas réclamer l'invitation avant validation complète de AAL2/TOTP.
- Security Advisor CASH ZONE : avertissements (pas de finding critique remonté) pour protection des mots de passe compromis désactivée (1), fonctions SECURITY DEFINER appelables par authenticated (35) et politiques permissives multiples (17 tables/actions). CENTRAL-BLUMP : 5 fonctions SECURITY DEFINER appelables par authenticated. Ces alertes ne démontrent pas à elles seules une exploitation; chaque fonction doit être évaluée selon son garde-fou et son usage. Pas de révocation globale.
- L'Edge Function Telegram hébergée telegram-auth est toujours en version 20 et son code référence le secret serveur TELEGRAM_BOT_TOKEN unique. Le routage strict des deux bots reste candidat dans les PR #393/#399, non fusionnées. Donc le mode produit both n'est pas encore confirmé en production.
- ayet-rewards est active (version 15). Les valeurs des secrets n'ont pas été lues. L'intégration Offerwall.GG n'apparaît pas dans les Edge Functions hébergées; elle n'est pas déployée sur ce projet au contrôle. Les callbacks et comptes partenaires restent à confirmer.

### Hébergement
- Render CASH ZONE reste un service Node relié au dépôt historique krs93bangbang-lab/Cash-zone, avec npm install / npm start; ce n'est pas le dépôt Vite canonique lekmask/Cash-zone. Ne pas modifier le service actuel en place; une cible Static Site séparée doit être préparée et contrôlée avant tout basculement.
- Cloudflare Worker cash-zone : les commentaires CI attestent de previews de branches réussies; ce ne sont pas des validations fonctionnelles de bout en bout ni des changements de production.

Aucune fusion, publication, migration distante, modification de secret, rôle, invitation OWNER, portefeuille, paiement ou configuration de production n'a été exécutée durant ce recontrôle.


### Configuration navigateur et disponibilité réelle — contrôle complémentaire
- Le README de main indique que l'accès actuellement pris en charge est uniquement la Telegram Mini App @Czfr65bot; le site web autonome est explicitement reporté. Le besoin produit « both » (Telegram + navigateur) n'est donc pas encore livré en production.
- Le client navigateur lit VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY (avec compatibilité legacy VITE_SUPABASE_ANON_KEY). Le fichier .env.example les documente; il refuse explicitement les clés service_role / sb_secret_ dans les variables VITE_.
- Le service Render actuel ne déclare que SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL et TELEGRAM_BOT_TOKEN. Les variables publiques VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY n'y figurent pas. Une future Static Site devra recevoir uniquement l'URL et la clé publishable/anon publique, jamais les secrets serveur. Le service existant ne doit pas être converti en site statique sans plan de transition et recette.
