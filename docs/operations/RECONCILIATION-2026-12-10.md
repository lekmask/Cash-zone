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
- Telegram : la documentation de projet cite `@Czfr65bot`, tandis qu'un besoin antérieur cite `@Agent_cashbot`. Le bot officiel et l'URL BotFather doivent être confirmés avant changement de configuration.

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
