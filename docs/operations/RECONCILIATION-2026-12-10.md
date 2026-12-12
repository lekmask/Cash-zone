# CASH ZONE — Rapport de réconciliation technique

**Date du relevé :** 10 décembre 2026  
**Branche source :** `main`  
**Branche de travail :** `audit/reconciliation-2026-12-10`  
**Portée :** contrôles en lecture seule des connexions GitHub, Vercel, Render, Cloudflare et Supabase.  
**Règle :** aucun déploiement, aucune migration, aucun changement de données ou de secret n'a été effectué pendant cet audit.

## 1. Nommage et périmètre

Le nom produit confirmé par OWNER est **CENTRAL BLOMP**. Les dépôts, projets Vercel, identifiants Supabase, fonctions et schémas portent encore des identifiants historiques en `BLUMP` / `blump`. Ces identifiants techniques ne doivent pas être renommés en masse : ils peuvent être référencés par les déploiements, secrets, URLs, migrations et appels interservices. Une migration de nom doit être préparée avec inventaire des dépendances, alias de compatibilité et plan de retour arrière.

CENTRAL BLOMP fait partie du périmètre global CASH ZONE en tant que composante centrale de stockage, mémoire et coordination. Cela ne signifie pas fusionner les deux bases ou les identités : CASH ZONE conserve ses données produit et financières ; CENTRAL BLOMP conserve ses données internes, agents et stockage. La communication reste limitée à une passerelle serveur authentifiée, autorisée et auditée.

Ne pas confondre CENTRAL BLOMP avec le fournisseur de stockage Blomp FTP/S3 : ce sont deux éléments distincts.

## 2. GitHub

- Dépôt canonique CASH ZONE : [lekmask/Cash-zone](https://github.com/lekmask/Cash-zone), branche `main`.
- Dépôt historique de la composante centrale : [lekmask/CENTRAL-BLUMP](https://github.com/lekmask/CENTRAL-BLUMP). Son nom technique reste historique en attendant la revue des dépendances.
- Le dépôt référencé par Render, `krs93bangbang-lab/Cash-zone`, renvoie 404 avec la connexion GitHub utilisée pendant ce contrôle. Il peut être privé, supprimé ou inaccessible à cette connexion ; son état exact n'est pas établi.
- Les contrôles GitHub observés sur le dernier commit vérifié de CASH ZONE ont réussi pour qualité, scan de secrets et file de tâches. Cela ne remplace pas un contrôle complet de chaque pipeline ni une recette fonctionnelle.

## 3. Vercel — anomalie de publication

Deux projets sont présents dans l'équipe :

| Projet | Dernier déploiement de production | État | Erreur |
|---|---|---|---|
| `cash-zone` | `dpl_7rNSviTkLgDKikYU7RQQadXwZLZP` | ERROR | `git_info_fail` |
| `central-blump` (nom historique) | `dpl_J8ZjmQtBXL7GrNt7EnDPny1Vrt1S` | ERROR | `git_info_fail` |

Les métadonnées des déploiements pointent vers les dépôts `lekmask/Cash-zone` et `lekmask/CENTRAL-BLUMP`, branche `main`. Des déploiements antérieurs READY existent. Les derniers déploiements ne doivent donc pas être présentés comme une livraison réussie.

**Action préparatoire :** vérifier l'installation GitHub de Vercel, les autorisations de l'application sur les deux dépôts, l'accès à la branche et les paramètres de projet. Puis relancer un déploiement de prévisualisation contrôlé, pas une promotion en production. Les journaux de build récupérés par l'API ne contenaient pas d'événements ; l'erreur `git_info_fail` est le signal exploitable actuel.

## 4. Render — dépôt source incohérent

Le service Render `Cash-zone` est configuré ainsi :

- Dépôt : `https://github.com/krs93bangbang-lab/Cash-zone`
- Branche : `main`
- Déploiement automatique sur commit : activé
- URL Render : `https://cash-zone-gn32.onrender.com`
- Service non suspendu.

Le dépôt configuré ne correspond pas au dépôt canonique actuellement accessible, `lekmask/Cash-zone`. Comme le dépôt source Render n'est pas accessible avec la connexion GitHub courante, ne pas basculer le service avant d'avoir confirmé l'accès, comparé les branches/commits et vérifié les variables d'environnement sans afficher leurs valeurs. Préparer d'abord une modification contrôlée du dépôt source et une prévisualisation.

## 5. Cloudflare

Le compte contient le Worker `cash-zone`. Son dernier déploiement observé date du 10 décembre 2026 à 04:43:42 UTC et distribue une version à 100 % du trafic. Le sous-domaine Workers est activé.

Les réglages consultés indiquent :
- aucun binding déclaré dans les paramètres retournés ;
- aucun domaine personnalisé attaché dans les informations consultées ;
- un autre Worker `spring-forest-a369` est également présent.

La présence du Worker ne prouve pas que le parcours applicatif complet, les variables publiques attendues, Telegram, l'authentification et les fonctions métier sont validés sur son URL. Ne pas remplacer le Worker par GitHub Pages ou inversement sans décision d'architecture et test de bout en bout.

## 6. Supabase — état et sécurité

Les deux projets sont actifs et leurs migrations distantes ont été listées :

| Projet | Identifiant technique | Migrations distantes | Edge Functions actives observées |
|---|---|---:|---:|
| CASH ZONE | `gsybqmxspsuvtypmhtwr` | 63 | 16 |
| CENTRAL BLOMP (slug historique `central-blump`) | `mudinaanjnmzsnqeqfvo` | 9 | 3 |

### Avis de sécurité — CASH ZONE

Le contrôle Supabase du 10 décembre remonte :
- 27 tables avec RLS activé mais sans politique explicite ;
- 35 fonctions `SECURITY DEFINER` exécutables par le rôle `authenticated` ;
- protection contre les mots de passe compromis désactivée.

Ces constats ne prouvent pas tous une vulnérabilité exploitable : certaines tables peuvent être volontairement réservées au serveur. Chaque fonction et table doit être examinée selon son usage réel, ses grants, son schéma, son appelant et ses contrôles internes. **Ne pas révoquer les droits en bloc et ne pas désactiver les fonctions en masse.**

### Avis de sécurité — CENTRAL BLOMP

Le contrôle Supabase remonte :
- 15 tables du schéma privé `blump_private` avec RLS activé mais sans politique explicite ;
- 5 fonctions `SECURITY DEFINER` accessibles à `authenticated`.

Le caractère privé du schéma et les privilèges SQL doivent être vérifiés avant toute conclusion. Garder les données et les secrets inaccessibles au navigateur.

### Performance

- CASH ZONE : 13 clés étrangères signalées sans index couvrant. Le linter signale également des tables d'archives sans clé primaire ; ne pas ajouter ou supprimer des clés sans vérifier le rôle de ces archives.
- CENTRAL BLOMP : 3 clés étrangères sans index couvrant et 10 index signalés comme inutilisés. Un index « inutilisé » peut simplement ne pas avoir encore été sollicité ; ne pas le supprimer sans mesures.

### Verrou migrations

Ne pas pousser de migration, réinitialiser une base, rejouer une version ou modifier l'historique pour faire disparaître un écart. Faire correspondre chaque migration distante à son fichier source, examiner les SQL et tester toute correction sur une base isolée avec sauvegarde restaurable.

## 7. Agents et intégrations

### Fonctions serveur observées

CASH ZONE : `owner-control-agent`, `owner-agent-worker`, `integration-control-agent`, `ai-permission-control`, `owner-architecture-config`, `owner-architecture-inspector`, `private-chat`, `user-assistant`, `prediction-agent`, `ai-memory`, `memory-cloud`, `blomp-account-manager`, `telegram-auth`, `link-owner-telegram`, `ayet-rewards` et `conversation-archive-guarded`.

CENTRAL BLOMP : `central-assistant`, `blomp-storage-manager` et `claim-owner-invite`.

Une fonction ACTIVE n'est pas la preuve que les secrets fournisseurs, comptes, quotas, approbations OWNER ou parcours bout en bout sont configurés. La séparation des permissions et des données doit être testée.

### Registre des prestataires à conserver

- Plateforme et développement : GitHub, Bolt.new, Vercel, Render, Cloudflare, Railway.
- Backend : Supabase (deux projets séparés).
- Récompenses : AYET Studios (fonction présente, compte/événements non confirmés), Offerwall.GG (fonction distante absente, désactivé).
- Publicité / acquisition : Monetag, AdsGram et Telegram Ads restent des candidats, sans intégration active confirmée.
- IA : OpenAI côté serveur dans le code courant ; routeur multi-fournisseurs proposé dans une PR non fusionnée (OpenRouter, Groq, Cerebras, Gemini, Anthropic, Mistral, DeepSeek, Together AI, Cloudflare Workers AI) — ne pas les déclarer connectés.
- Poker : adaptateur non configuré, sandbox ; argent réel désactivé. WhiteCasino reste un candidat non contracté.
- Paiements et virements : aucun prestataire confirmé.
- Stockage : Blomp FTP/S3 à distinguer de CENTRAL BLOMP ; comptes et tests aller-retour à confirmer.
- Telegram : décision OWNER du 12 décembre 2026 — bot officiel CASH ZONE confirmé : `@Czfr65bot`. `@Agent_cashbot` est conservé comme ancienne référence historique, non canonique. Aucun changement de token, webhook, BotFather, secret Supabase ou déploiement n'est effectué par cette décision ; ces éléments nécessitent une vérification distincte.

## 8. Plan de correction sans risque

1. Rétablir l'accès GitHub/Vercel aux dépôts canoniques et comprendre `git_info_fail`.
2. Réconcilier le dépôt source Render ; vérifier l'équivalence des commits et variables avant toute bascule.
3. Auditer les fonctions `SECURITY DEFINER` et les tables RLS sans politique, une par une, sans changement global.
4. Comparer les 63 et 9 migrations distantes aux sources Git ; tester les écarts sur des bases isolées.
5. Formaliser la passerelle CASH ZONE ↔ CENTRAL BLOMP, ses permissions, son audit et la gestion des secrets ; ne pas fusionner les bases.
6. Tester les agents OWNER et assistants avec des tâches non financières et sans accès inutile aux secrets.
7. Réactiver les partenaires uniquement après validation des comptes, contrats, callbacks signés, tests sans crédit réel et rapprochement.
8. Tester missions, vidéos, roue, portefeuilles, parrainages, retraits et parcours Telegram avec comptes de test.
9. Maintenir poker en argent réel, retraits monétaires et autres jeux d'argent désactivés tant que les conditions juridiques, contractuelles, KYC/AML et territoriales ne sont pas réunies.

## 9. État de cette livraison documentaire

Ce rapport est une photographie d'audit en lecture seule. Il ne modifie aucun service, aucun secret, aucune donnée utilisateur, aucun solde, aucune transaction, aucun rôle OWNER, aucune migration et aucun déploiement. Les corrections opérationnelles nécessitent une PR dédiée, une revue, des tests isolés et une approbation explicite avant toute action de production.


## 10. Vérifications approfondies — 10 décembre 2026

### Résultats CI de la PR documentaire

La PR #406 a déclenché :
- scan Gitleaks : succès ;
- qualité/build : succès, dont build npm, tests de navigation OWNER, contrôles des callbacks partenaires sans écriture de portefeuille, contrôle du worker OWNER, protections Telegram et contrôle des migrations ;
- préparation de l'artefact GitHub Pages : succès ;
- publication GitHub Pages : **skipped**. Aucun déploiement Pages de production n'a été exécuté par ce workflow.

La PR reste une proposition documentaire non fusionnée.

### RLS et privilèges — CASH ZONE

Le relevé SQL détaillé confirme 61 tables dans `public`, 58 politiques, et 27 tables RLS sans politique. Pour les 27 tables sans politique, les privilèges directs SELECT/INSERT/UPDATE/DELETE sont absents à la fois pour `anon` et `authenticated`. Elles sont donc fermées aux accès directs de ces rôles dans le relevé réalisé ; le compteur Supabase Advisor ne doit pas être interprété comme 27 fuites de données.

Les 35 fonctions `SECURITY DEFINER` exécutables par `authenticated` ne sont pas automatiquement des vulnérabilités. L'échantillon de fonctions critiques contrôlé montre des vérifications explicites :
- `is_owner()` vérifie le membre OWNER et le niveau AAL2 dans le JWT ;
- `owner_adjust_wallet`, `owner_review_withdrawal`, `owner_review_mission`, `owner_list_users`, `owner_list_withdrawals`, `owner_delete_mission` et `owner_delete_gift_card` appellent `is_owner()` ;
- `convert_free_to_poker` agit uniquement sur les portefeuilles de l'utilisateur authentifié, verrouille les deux lignes, applique le ratio 2 FREE pour 1 POKER et journalise les deux mouvements ;
- `join_poker_table` vérifie les paramètres de conformité de la juridiction avant de permettre une table en mode réel.

Cela constitue un contrôle statique ciblé, pas un test d'intrusion ni une validation exhaustive des 35 fonctions. Le reste des fonctions doit être revu par lots, en priorité celles qui modifient les portefeuilles, les retraits, les paramètres OWNER, les missions et les accès.

### RLS et privilèges — CENTRAL BLOMP

Le schéma `blump_private` contient 15 tables RLS sans politique. Le contrôle SQL montre que `anon` et `authenticated` n'ont pas USAGE sur ce schéma et aucun accès SELECT direct sur ces tables ; `service_role` ne dispose lui-même que des grants de lecture observés sur certaines tables. Le schéma privé n'est donc pas directement exposé aux clients dans l'état relevé.

Les cinq fonctions `SECURITY DEFINER` accessibles à `authenticated` sont dans le schéma `public`, pas dans `blump_private` :
- `append_blump_assistant_messages`
- `get_blump_agent_prompt`
- `get_or_create_blump_assistant_conversation`
- `is_blump_owner`
- `request_blump_owner_access`

Les trois fonctions assistant vérifient l'appartenance OWNER active avant d'accéder aux instructions privées ou d'écrire l'historique. `request_blump_owner_access` crée une demande au statut `invited`, pas un accès actif. **Point de durcissement à examiner :** `is_blump_owner()` vérifie actuellement le statut actif et le rôle OWNER, mais ne vérifie pas le claim AAL2, contrairement à `is_owner()` dans CASH ZONE. Ajouter une exigence AAL2 aux opérations OWNER de CENTRAL BLOMP doit être préparé comme migration/test distinct, sans changement direct en production.

### Priorités opérationnelles confirmées

1. Vercel : diagnostiquer `git_info_fail` et vérifier l'installation GitHub/permissions pour les deux projets. Des déploiements READY antérieurs existent ; le dernier de chaque projet est ERROR.
2. Render : le service en ligne pointe vers un dépôt inaccessible dans la connexion GitHub actuelle. Son dernier déploiement live est ancien (commit du 28 novembre) et l'auto-deploy reste activé. Ne pas basculer le dépôt avant comparaison des commits et vérification des variables.
3. CENTRAL BLOMP : durcir l'authentification OWNER AAL2, puis tester le flux d'invitation, la passerelle, les messages d'assistant et le stockage.
4. CASH ZONE : terminer la revue des fonctions SECURITY DEFINER restantes et tester les rôles et parcours en environnement isolé.
5. Les validations GitHub réussies ne certifient pas les connexions fournisseurs, les secrets, les comptes partenaires ou les tests utilisateur de bout en bout.


## 11. Résultats de réparation préparatoire — 10 décembre 2026

### Render : cause racine et correctif préparé

La configuration actuelle du service Render a été relue :
- dépôt configuré : `krs93bangbang-lab/Cash-zone` ;
- commande de build : `npm install` ;
- commande de démarrage : `npm start` ;
- health check : aucun ;
- auto-deploy : activé sur `main`.

Les journaux contiennent des erreurs répétées `ENOENT` pour `/opt/render/project/src/public/index.html`. Le dépôt canonique `lekmask/Cash-zone` est une application Vite : `index.html` se trouve à la racine, le build produit `dist/index.html`, il n'existe pas de `public/index.html` et le `package.json` d'origine n'avait pas de script `start`.

Le service Render expose les noms de variables `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL` et `TELEGRAM_BOT_TOKEN`. Seuls les noms ont été lus ; aucune valeur n'a été récupérée.

Un correctif est préparé dans [PR #407](https://github.com/lekmask/Cash-zone/pull/407) :
- serveur Node minimal pour servir `dist/`, routes SPA et endpoint `/healthz` ;
- ajout de `npm start` ;
- test de fumée du serveur ajouté à la CI.

La première exécution CI a révélé un défaut de normalisation du chemin racine ; il a été corrigé. La dernière exécution qualité #48476085289 est passée, y compris le nouveau test Render.

**Configuration Render à appliquer ultérieurement, après revue/approbation :** dépôt `lekmask/Cash-zone`, branche `main`, build `npm ci && npm run build`, start `npm start`, health check `/healthz`. Rien n'a été modifié dans Render et aucun déploiement n'a été déclenché.

### CASH ZONE : écart de versions des migrations

Le dépôt canonique contient 73 fichiers SQL locaux ; l'historique distant du projet Supabase CASH ZONE contient 63 versions. La comparaison par numéro de version révèle :
- 10 migrations distantes ont un numéro de version différent de leur fichier local correspondant (les noms sont proches ou identiques, mais les horodatages divergent) ;
- 10 fichiers locaux supplémentaires ne figurent pas dans l'historique distant : `owner_research_worker`, `offerwall_gg_rewards`, `owner_rpc_require_aal2`, `owner_agent_scheduler_run_ledger`, `align_owner_task_categories`, `harden_owner_agent_lease_nulls`, `owner_agent_orchestration_runtime`, `owner_task_transitions`, `reconcile_agent_manifest_registry` et `ayet_chargeback_idempotency`.

Cet écart interdit tout `db push` automatique ou toute réinitialisation. Il faut comparer le contenu SQL et l'historique distant migration par migration, identifier les migrations équivalentes et les migrations réellement en attente, puis construire un baseline/reconcile validé sur une copie restaurable. Les 10 fichiers locaux ne doivent pas être appliqués aveuglément.

### CENTRAL BLOMP : écart de versions des migrations

Le dépôt contient 5 fichiers SQL locaux alors que l'historique distant compte 9 versions. Les numéros de version locaux ne correspondent pas aux versions distantes ; quatre entrées distantes ne sont pas représentées comme fichiers autonomes dans le dépôt courant : `central_blump_indexes_and_agent_assistants_v1`, `central_blump_owner_identity_reservation`, `secure_owner_invites_server_only` et `add_atomic_owner_invite_claim`.

La migration AAL2 proposée dans [PR #24](https://github.com/lekmask/CENTRAL-BLUMP/pull/24) est une proposition de sécurité uniquement. Sa CI est passée. Ne pas l'appliquer avant la réconciliation des 9 versions distantes et la confirmation que le compte OWNER obtient effectivement un JWT AAL2.

### État des PR et de la production

- [PR #406](https://github.com/lekmask/Cash-zone/pull/406) : rapport de réconciliation documentaire, ouvert en brouillon.
- [PR #407](https://github.com/lekmask/Cash-zone/pull/407) : correctif serveur Render préparé, CI qualité passée, ouvert en brouillon.
- [PR #24 CENTRAL BLOMP](https://github.com/lekmask/CENTRAL-BLUMP/pull/24) : durcissement OWNER AAL2 préparé, CI passée, ouvert en brouillon.

Aucune PR n'a été fusionnée. Aucune migration n'a été appliquée. Aucun réglage Render/Vercel/Cloudflare n'a été modifié et aucun déploiement de production n'a été lancé.


## 12. Vercel — cause de liaison Git confirmée

Le contrôle Git Vercel retourne :
- aucun namespace GitHub disponible pour l'équipe ;
- aucun projet Git-linked dans le contexte de déploiement ;
- les deux projets Vercel existent mais leurs métadonnées indiquent `live: false` et leurs derniers déploiements de production sont en `ERROR`.

La cause la plus probable de `git_info_fail` est donc une liaison GitHub absente ou non autorisée dans l'équipe Vercel, et non une erreur de code de l'application. La réparation doit passer par la reconnexion/autorisation de l'intégration GitHub dans Vercel, avec accès explicite aux dépôts `lekmask/Cash-zone` et `lekmask/CENTRAL-BLUMP`, puis par un déploiement de prévisualisation contrôlé. Ne pas créer de projet Vercel doublon et ne pas promouvoir en production pour contourner ce défaut.

Aucune liaison Vercel n'a été créée ou modifiée par cet audit.


## 13. Revue des Edge Functions et des points d'entrée — 10 décembre 2026

### Inventaire à jour

Le relevé Supabase courant confirme :
- CASH ZONE : 16 Edge Functions actives.
- CENTRAL BLOMP : 3 Edge Functions actives, dont le nouveau `blomp-storage-manager` (v1), en plus de `central-assistant` et `claim-owner-invite`.

Les quatre fonctions CASH ZONE avec `verify_jwt=false` ont été contrôlées dans leur code :
- `telegram-auth` : vérifie cryptographiquement le `initData` Telegram et contrôle les associations OWNER avant de réutiliser un compte OWNER existant.
- `link-owner-telegram` : vérifie le jeton Supabase avec `getUser`, le rôle OWNER, AAL2 et le `initData` signé par Telegram.
- `ayet-rewards` : callback serveur GET, signature HMAC AYET, comparaison sûre, validation de l'adslot, de l'identifiant utilisateur et de l'idempotence déléguée à la RPC.
- `owner-architecture-inspector` : accès OWNER par session vérifiée + AAL2 ; branche CI alternative par clé d'ingestion dédiée. Le flag serveur `OWNER_AGENT_ENABLED` doit être activé pour répondre.

Ces quatre fonctions n'ont donc pas été classées comme vulnérables uniquement à cause de `verify_jwt=false` : elles appliquent leur propre mécanisme d'authentification/signature. Cela reste une revue de code ciblée, pas un audit de pénétration.

### CENTRAL BLOMP : stockage

Le nouveau `blomp-storage-manager` exige une session Supabase valide, un OWNER actif via `is_blump_owner()` et AAL2 avant les opérations de stockage. Les actions de test effectuent un aller-retour objet puis suppriment l'objet de contrôle ; elles ne doivent être lancées qu'après vérification de la configuration du compte de stockage et sur un compte/bucket de test autorisé.

### IA CENTRAL BLOMP

Le code `central-assistant` exige une configuration serveur indépendante `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` et limite actuellement les fournisseurs à Groq ou OpenRouter avec des modèles explicitement autorisés par la politique zéro dépense. La présence et la validité des valeurs de secrets n'ont pas été lues ni confirmées ; le code renvoie HTTP 503 si la configuration requise est absente ou non conforme. Le flux OWNER appelle `is_blump_owner()` ; la migration AAL2 préparée doit donc être testée avant toute activation de cette protection côté base.

### Reconciliation migration — précision

La comparaison des noms normalisés confirme, pour CASH ZONE, 63 migrations distantes : 53 correspondent exactement au couple version/nom local et 10 ont une version distante différente du fichier local correspondant. Dix fichiers locaux ne sont pas représentés par une migration distante de même nom : ils doivent être examinés séparément et ne doivent pas être appliqués automatiquement.

Pour CENTRAL BLOMP, les 9 migrations distantes correspondent à 5 fichiers locaux par thème, mais avec des versions différentes ; quatre migrations distantes supplémentaires (`central_blump_indexes_and_agent_assistants_v1`, `central_blump_owner_identity_reservation`, `secure_owner_invites_server_only`, `add_atomic_owner_invite_claim`) n'ont pas de fichier local distinct correspondant. La migration locale `owner_memberships` correspond au thème distant `central_blump_owner_memberships_v1`, mais avec une version différente.

La réconciliation correcte est donc basée sur le contenu SQL et l'historique, pas uniquement sur les horodatages ou le nombre de fichiers.


## 14. Correctifs de configuration sans déploiement — 10 décembre 2026

### Vercel — variables publiques Supabase

Les variables publiques du projet CENTRAL BLOMP étaient absentes. Elles ont été ajoutées aux environnements Production, Preview et Development :
- `VITE_SUPABASE_URL` vers le projet Supabase CENTRAL BLOMP dédié.
- `VITE_SUPABASE_ANON_KEY` avec une clé publishable Supabase.

Pour CASH ZONE, l'URL Supabase publique manquait uniquement dans Development ; elle a été ajoutée. Les valeurs Production et Preview existantes n'ont pas été remplacées.

Les valeurs ajoutées sont des variables publiques destinées au navigateur. Aucun secret serveur n'a été ajouté.

### Render — variables publiques de build

Les deux variables publiques de build Vite ont été ajoutées au service Render CASH ZONE :
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

L'opération a été enregistrée avec `deploy=false`. Vérification suivante : les deux noms apparaissent bien dans l'inventaire Render aux côtés des variables serveur déjà présentes. Aucune valeur secrète n'a été lue, remplacée ou supprimée.

**Important :** cette préparation ne corrige pas à elle seule le déploiement Render. Le service utilise toujours l'ancien dépôt/configuration relevé dans la section précédente ; le correctif du serveur Vite reste dans la PR #407, non fusionnée. Les variables Render ne seront prises en compte qu'au prochain déploiement.

### Dépôts GitHub accessibles

La liste des dépôts accessibles sous le compte GitHub connecté expose actuellement deux dépôts : `lekmask/Cash-zone` et `lekmask/CENTRAL-BLUMP`. Le dépôt historique `krs93bangbang-lab/Cash-zone` est toujours référencé par la configuration Render, mais n'apparaît pas dans la liste des dépôts du compte connecté. Son statut de propriété/accès doit être clarifié avant de modifier la liaison Render.


## 15. État d'exécution actualisé — 10 décembre 2026, 06:15 CET

### Pull requests fusionnées

Les PR #407 (serveur Render), #406 (rapport général) et CENTRAL-BLUMP #24 (contrôle OWNER AAL2) sont fermées et fusionnées dans leurs branches `main`.

### CENTRAL BLOMP — migration AAL2 appliquée et vérifiée

La migration de fonction `public.is_blump_owner()` a été appliquée directement à Supabase CENTRAL BLOMP via `apply_migration`. La définition SQL relue après application confirme :
- session utilisateur obligatoire (`auth.uid()`);
- assurance MFA `aal2` obligatoire ;
- adhésion active et rôle `owner` requis ;
- `EXECUTE` retiré à `public` et `anon`, conservé pour `authenticated`.

L'historique Supabase a enregistré la version `20261210051635_require_owner_aal2`. Le dépôt GitHub a été synchronisé sur la même version : le fichier local antérieur `20261210010000_require_owner_aal2.sql` a été remplacé par `20261210051635_require_owner_aal2.sql`, sans rejouer la migration.

**Constat bloquant :** la table `blump_private.owner_memberships` ne contient actuellement aucun OWNER actif (0 ligne active avec rôle OWNER). La règle MFA est appliquée, mais le parcours d'activation/réservation du premier OWNER doit être validé avant de déclarer l'espace OWNER opérationnel. Ne pas créer une adhésion OWNER arbitraire.

### Conseillers de sécurité Supabase

Le relevé courant conserve des alertes `SECURITY DEFINER` exécutables par `authenticated` (5 fonctions exposées sur CENTRAL BLOMP et 35 sur CASH ZONE) et des tables RLS sans policy. Ces alertes ne justifient pas une révocation globale automatique : plusieurs RPC sont des points d'entrée applicatifs intentionnels, mais chacune doit être revue avec ses contrôles internes, ses droits d'exécution et son schéma d'exposition. Aucun privilège global n'a été modifié dans ce passage.

### Render — blocage de liaison inchangé

Le service Render `Cash-zone` utilise toujours :
- dépôt `krs93bangbang-lab/Cash-zone` ;
- branche `main` ;
- build `npm install` ;
- start `npm start` ;
- aucun health check.

Le correctif #407 est fusionné dans `lekmask/Cash-zone`, mais l'outil Render actuellement disponible ne permet pas de modifier le dépôt source/les commandes du service existant. Les variables publiques de build ont été enregistrées avec `deploy=false`, sans déclencher de nouveau déploiement. Ne pas déclencher un déploiement de l'ancien dépôt.

### Vercel — statut réel

Les projets Vercel `cash-zone` et `central-blump` existent toujours, mais leurs derniers déploiements de production relevés sont en état `ERROR`. Leurs domaines de projet sont conservés. Les tentatives de prévisualisation ont été refusées par une limitation de requêtes GitHub (HTTP 429). Les connexions Git ne sont pas réparées par la simple création des variables d'environnement ; aucun changement de liaison Git n'a été confirmé.

### Actions suivantes

1. Restaurer l'accès GitHub/Vercel ou attendre la levée de la limitation avant de relancer des builds de prévisualisation.
2. Corriger la source Git et les commandes du service Render existant ; ne pas créer un doublon de service.
3. Vérifier le parcours d'inscription/activation du premier OWNER CENTRAL BLOMP et son enrôlement MFA avant toute opération OWNER.
4. Revoir individuellement les RPC SECURITY DEFINER et les tables RLS sans policy.
5. Continuer la réconciliation des migrations CASH ZONE ; aucune migration CASH ZONE supplémentaire n'a été appliquée dans ce passage.


### CENTRAL BLOMP — état de l'invitation OWNER

Après application AAL2, le contrôle agrégé confirme :
- 0 adhésion OWNER active ;
- 1 invitation OWNER en attente ;
- 1 enregistrement de paramètres OWNER.

L'invitation existante est préservée et n'a pas été consommée automatiquement. L'activation du premier OWNER doit passer par le parcours sécurisé de revendication d'invitation, puis l'enrôlement MFA ; aucune identité n'a été créée ou modifiée par ce chantier.

### Contrôles CI après synchronisation

Les derniers commits documentaires et de réalignement des migrations ont déclenché des workflows GitHub :
- CASH ZONE : quality checks en cours ; secret scan terminé avec succès.
- CENTRAL BLOMP : CI et workflow GitHub Pages en cours.

Le workflow GitHub Pages de CENTRAL BLOMP a été déclenché automatiquement par le commit sur `main`. Son résultat final reste à confirmer ; aucun déploiement Vercel ou Render n'a été déclenché dans ce passage.


## 15. État de référence actualisé — 10 décembre 2026, 06:17 CET

### Branches principales et migrations distantes

Les branches principales actuellement observées :
- CASH ZONE `main`: `cb33725820e552e5c9d3fd826720b64fdbec4c59`.
- CENTRAL BLOMP `main`: `6cb027a05d2fb41e2de77e05b2741ca5d65ea074`.

Le relevé Supabase courant renvoie 63 migrations CASH ZONE et 10 migrations CENTRAL BLOMP. Le dépôt CASH ZONE contient 73 fichiers SQL locaux ; CENTRAL BLOMP en contient 6 au relevé actuel (et non 5 comme dans l'inventaire antérieur). Cette différence de comptage est importante : les noms et versions seuls ne suffisent pas à autoriser une réconciliation. Aucun `migration repair`, `migration up` ou SQL de migration n'a été exécuté pendant cette vérification.

Dans CENTRAL BLOMP, les migrations distantes comprennent notamment `central_blump_indexes_and_agent_assistants_v1`, `central_blump_owner_identity_reservation`, `secure_owner_invites_server_only` et `add_atomic_owner_invite_claim`, sans fichiers locaux distincts portant ces noms. Le fichier local `20261205020000_owner_memberships` ne reproduit pas le nom/version distant `20261205014702_central_blump_owner_memberships_v1`. Une comparaison des contenus SQL et du schéma réel est obligatoire avant toute réparation d'historique.

### CENTRAL BLOMP — MFA AAL2

La migration distante `20261210051635_require_owner_aal2` est visible dans l'historique Supabase CENTRAL BLOMP. Elle apparaît donc comme déjà enregistrée côté base. La PR de sécurité #24 a été fusionnée auparavant ; le dépôt a depuis reçu un commit de nettoyage de nom de migration. La vérification fonctionnelle des parcours OWNER MFA (enrôlement, challenge, récupération, refus des sessions AAL1) reste à exécuter avec un compte de test OWNER.

### Render — blocage persistant

L'état Render lu à 06:17 CET confirme toujours :
- dépôt configuré : `https://github.com/krs93bangbang-lab/Cash-zone` ;
- branche : `main` ;
- build : `npm install` ;
- start : `npm start` ;
- health check : vide ;
- dernier déploiement : ancien commit `759bd05c4d6c6741ebeeed42f87bcd1a6c758e6f`, statut `live`.

Les deux variables publiques Supabase de build ont été ajoutées sans déploiement. Le service reste cependant attaché à l'ancien dépôt ; les variables ne rendent pas le code corrigé actif. L'intégration Render disponible dans cette session expose la lecture du service et la gestion des variables, mais pas de fonction de mise à jour du dépôt/commande de build/start. Ne pas créer un deuxième service ni redéployer l'ancien dépôt comme contournement.

### Vercel — blocage API GitHub

Les projets Vercel existent et leurs derniers déploiements de production sont en erreur. Deux demandes de déploiement Preview sur les SHAs actuels des dépôts ont été tentées ; les deux ont été rejetées par Vercel avec HTTP 429 `rate_limited` (limite GitHub API). Aucun nouveau déploiement n'a donc été créé. Réessayer après expiration de la limite ; ne pas prétendre que le raccordement Git est réparé.

### Contrôles de production

Les URL Render et Vercel n'ont pas pu être ouvertes par le navigateur de contrôle pendant cette passe. Le statut `live` de l'ancien déploiement Render signifie seulement que Render le considère actif, pas que l'application répond correctement. Les routes `/` et `/healthz` doivent être contrôlées depuis un client HTTP opérationnel après correction du raccordement.

### Limites d'action des connecteurs

L'outil Render connecté ne fournit pas de mutation du dépôt, de la branche, du build command, du start command ou du health-check path. L'outil Vercel de création de déploiement est actuellement bloqué par la limite API 429. Les prochaines actions sont donc conditionnées à la réouverture des permissions/API ou à une session Work avec les accès UI nécessaires. Les secrets ne doivent jamais être copiés dans un dépôt ni dans les journaux.


## 16. Passe de vérification supplémentaire — 10 décembre 2026, 06:18 CET

### CI du dernier commit documentaire

Pour le commit `77e5602c1dcd640f7e51a3d2a1c5d49ce094fab8`, les trois workflows rapportés sont terminés avec succès :
- Secret scan.
- CASH ZONE - Serialized Task Queue Agent.
- CASH ZONE - Quality checks.

### Vercel — connexion GitHub absente

`get_git_deployment_context` confirme que l'équipe Vercel `krs93bangbang-8237` ne présente aucun projet lié à Git (`linkedProjects: []`). Deux tentatives de création de projets Git-linked distincts, à partir de `lekmask/Cash-zone` et `lekmask/CENTRAL-BLUMP`, ont été rejetées en HTTP 400 : `You need to add a Login Connection to your GitHub account first`.

Aucun projet supplémentaire n'a donc été créé. La prochaine étape exige une connexion GitHub dans Vercel (Login Connection) ; ne pas multiplier les tentatives API avant cette connexion.

### Render — configuration inchangée

Lecture directe du service `srv-dc5i0u56e07s73ars7i0` confirme toujours :
- `repo=https://github.com/krs93bangbang-lab/Cash-zone`
- `branch=main`
- `buildCommand=npm install`
- `startCommand=npm start`
- `healthCheckPath=""`
- `autoDeploy=yes`.

Le connecteur Render actuellement disponible ne permet pas de modifier ces paramètres de service. Ne pas déclencher de déploiement manuel tant que le dépôt est erroné.

### Supabase — nouveaux constats du Security Advisor

CASH ZONE : le Security Advisor signale 27 tables RLS sans policy. Ces tables comprennent plusieurs registres OWNER, d'audit, de mémoire et de gestion des permissions. Il s'agit d'un signal INFO à interpréter avec les privilèges SQL et les schémas exposés ; ne pas ajouter de policies permissives en bloc.

CENTRAL BLOMP : 15 tables RLS sans policy dans le schéma privé `blump_private` (signal INFO) et 5 fonctions SECURITY DEFINER exécutables par `authenticated` (signal WARN). Les fonctions signalées incluent notamment `append_blump_assistant_messages`, `get_blump_agent_prompt`, `get_or_create_blump_assistant_conversation` et `is_blump_owner`. Avant tout REVOKE, inspecter les appels applicatifs, les contrôles internes des fonctions et les grants attendus ; une révocation hâtive peut casser l'assistant et les contrôles OWNER. Aucun grant ni privilège n'a été modifié pendant cette passe.

### État d'action

Aucune migration SQL, modification de privilège, création de service Render, création de projet Vercel ou déploiement n'a été déclenché dans cette passe. Les blocages et les erreurs exactes sont documentés pour éviter les tentatives répétées sans correction de prérequis.
