# CASH ZONE — Registre unique des partenaires et prestataires

Dernière vérification technique : **10 décembre 2026**  
Dépôt de référence : `lekmask/Cash-zone`, branche `main`.  
Projet lié : **La Central Blomp** — composant du même chantier global, avec dépôt, base et secrets techniquement distincts.  
Périmètre produit : [décision validée du 5 décembre 2026](../PERIMETRE-VALIDÉ-2026-12-05.md).

Ce registre distingue systématiquement le code présent, le service distant, la configuration, les tests de bout en bout et l'activité réelle. Un fournisseur cité ou une fonction déployée n'est pas automatiquement un partenaire opérationnel.

## 1. Statuts

- **Dans le code** : composants, adaptateurs, migrations ou workflows présents dans Git.
- **Déployé** : service ou fonction visible dans le compte distant.
- **Configuré** : paramètres et identifiants présents, sans jamais lire ni publier les valeurs secrètes.
- **Recetté** : scénario réel de bout en bout validé avec un compte et des événements de test.
- **Actif** : contrat et conformité validés, configuration vérifiée, recette réussie et rapprochement comptable opérationnel.
- **Bloqué / à confirmer** : une ou plusieurs preuves indispensables manquent.

## 2. Dépôts, CI et hébergement

| Prestataire | État vérifié au 10/12/2026 | Suite |
|---|---|---|
| GitHub | Dépôts canoniques `lekmask/Cash-zone` et `lekmask/CENTRAL-BLUMP`, branche `main`. L'installation GitHub connectée voit les deux dépôts avec droits admin/push. Instructions Copilot présentes dans les deux dépôts. | Continuer la revue des PR ; ne pas fusionner automatiquement les branches de test. |
| CASH ZONE — GitHub Actions | PR #405 fusionnée : le workflow Pages vérifie désormais chaque push sur `main`. Build, smoke tests, analyse des dépendances et scan de secrets réussis sur le commit de fusion. Le job de publication Pages est resté **skipped** : aucun déploiement n'a été lancé. | Conserver la publication manuelle tant que l'URL de référence et le contenu ne sont pas validés. |
| CENTRAL BLUMP — GitHub Actions | PR #27 fusionnée : publication Pages manuelle uniquement. Le dépôt a précédemment échoué à publier car GitHub Pages n'était pas activé/configuré pour ce dépôt. | Ne pas activer la publication sans décision de mise en ligne. |
| Render — CASH ZONE | Service `cash-zone` actif, région Frankfurt, URL `https://cash-zone-gn32.onrender.com`. Il pointe encore vers **`krs93bangbang-lab/Cash-zone`**, pas le dépôt canonique. Branche `main`, auto-deploy sur commit. Commandes actuelles : `npm install` puis `npm start`. | Changer la source vers `https://github.com/lekmask/Cash-zone`, runtime Node, build `npm ci && npm run build`, start `npm start`. Le changement de source déclenche un déploiement Render : vérifier la fenêtre et le résultat avant de l'effectuer. |
| Vercel — CASH ZONE | Projet `cash-zone` existant ; paramètres de build corrigés : Vite, Node 22.x, `npm ci`, `npm run build`, sortie `dist`. Dernier déploiement observé en erreur `git_info_fail`. Aucun namespace GitHub n'est visible depuis l'intégration Vercel connectée. | Autoriser l'application GitHub de Vercel sur le compte `lekmask`, puis relier le dépôt existant dans Settings → Git. Ne pas créer un doublon de projet. |
| Vercel — CENTRAL BLUMP | Projet `central-blump` existant ; mêmes paramètres Vite/Node 22/build/dist configurés. Déploiement en erreur `git_info_fail`, aucun namespace GitHub visible. | Même autorisation GitHub puis relier `lekmask/CENTRAL-BLUMP`. |
| Cloudflare Workers | Worker `cash-zone` déployé et sous-domaine Workers activé ; aucun domaine personnalisé ni binding/secret binding déclaré au relevé. Un second Worker `spring-forest-a369` existe mais son rôle n'est pas confirmé. Aucun projet Cloudflare Pages actif n'a été confirmé. | Identifier le second Worker, vérifier le code et les connexions, choisir le domaine cible et effectuer la recette avant tout changement. |
| Google Cloud | Terraform et workflows d'audit présents dans Git. | Ressources, IAM et facturation réels non confirmés ; ne pas présenter comme connecté. |
| Bolt.new / Blink / Replit / Codespaces | Outils utilisés ou évalués au cours du développement. | Historique de développement, pas source de vérité ni hébergement de production confirmé. |

### Paramètres Render attendus

Le dépôt canonique possède un script `build: vite build`, un script `start: node server.js` et le serveur attend `dist/index.html`. Il faut donc compiler avant le démarrage. Le service Render actuel ne lance pas cette compilation, ce qui explique le risque de réponse `build_missing` / écran vide.

Le connecteur Render disponible ici ne permet pas de modifier la source Git d'un service existant. La modification doit être faite dans le Dashboard Render, Settings → Build → Source → Edit. Render déclenche alors automatiquement un déploiement ; ne pas modifier la source pendant une période où une interruption serait problématique.

### Liaison Vercel attendue

Les deux projets Vercel sont déjà configurés côté build, mais l'API Vercel ne voit aucun namespace GitHub. Le connecteur GitHub de ChatGPT et l'intégration GitHub de Vercel sont deux autorisations différentes. L'installation GitHub visible dans le connecteur ChatGPT ne répare pas la liaison Vercel. Il faut connecter GitHub dans Vercel puis sélectionner le dépôt existant dans Settings → Git.

## 3. Supabase et sécurité OWNER

| Projet | État distant |
|---|---|
| CASH ZONE | Projet `gsybqmxspsuvtypmhtwr`, région `eu-west-3`, PostgreSQL 17, 68 migrations distantes au relevé du 10/12. 73 fichiers SQL locaux : 68 versions alignées et 5 migrations locales en attente de revue ; aucune version distante manquante côté production. |
| CENTRAL BLUMP | Projet `mudinaanjnmzsnqeqfvo`, région `eu-west-3`, PostgreSQL 17, 12 migrations distantes après application contrôlée de `20261210070749`. Le dépôt `main` contient 8 fichiers SQL : 3 versions correspondent exactement et 9 versions distantes / 5 fichiers locaux restent sans correspondance exacte de numéro, avec des regroupements historiques documentés dans le dépôt CENTRAL-BLUMP. Aucune réparation globale de l'historique n'a été effectuée. |

### CASH ZONE

- Les tables `owner_account_members`, `owner_telegram_links` et `telegram_accounts` contiennent chacune un enregistrement au dernier relevé. Cela ne remplace pas un test de connexion OWNER de bout en bout.
- Le contrôle Supabase Preview du commit principal `a055d6554ea2a3f72f5511f7e444a4012ba9f2b0` a échoué avec `Remote migration versions not found in local migrations directory`. Il cible le projet Preview `fgcceegdnrtdgskvwjlr`, dont l'accès est refusé à la connexion actuelle. Ne pas confondre ce contrôle avec l'historique du projet de production ci-dessus et ne pas réécrire un historique distant sans l'inspecter.
- Cinq migrations locales restent en attente et n'ont pas été appliquées : `20261203080000_owner_research_worker.sql`, `20261203120000_offerwall_gg_rewards.sql`, `20261204170000_owner_rpc_require_aal2.sql`, `20261205280000_reconcile_agent_manifest_registry.sql` et `20261206010000_ayet_chargeback_idempotency.sql`. Les deux migrations de récompenses/chargebacks exigent une revue comptable et des tests isolés avant toute application.
- Les fonctions financières sensibles ont été examinées en lecture seule. La fonction `credit_free` n'est pas directement exécutable par le rôle `authenticated` ; l'alerte initiale de crédit arbitraire n'a donc pas été confirmée.
- Les fonctions de récompense doivent continuer à être appelées par les circuits serveur validés. Aucun solde ni aucune transaction n'a été modifié pendant cet audit.

### CENTRAL BLUMP

- Fonctions Edge actives : `central-assistant` v4, `claim-owner-invite` v4 et `blomp-storage-manager` v1.
- Les fonctions déployées `central-assistant` et `claim-owner-invite` vérifient la session, l'e-mail confirmé pour la réclamation d'invitation et le niveau MFA AAL2 avant l'opération OWNER privilégiée.
- La fonction SQL `is_blump_owner()` exige une identité authentifiée, `aal2` et une adhésion OWNER active.
- Les trois RPC de l'assistant vérifiées (`append_blump_assistant_messages`, `get_blump_agent_prompt`, `get_or_create_blump_assistant_conversation`) contiennent également le contrôle AAL2 et des ACL qui retirent l'accès à `public` et `anon`.
- Une invitation OWNER est en attente ; aucun membre OWNER actif n'est enregistré. Le compte invité doit confirmer son e-mail, enrôler MFA et obtenir AAL2, puis réclamer l'invitation.
- **Dérive d'historique à réconcilier (relevé du 10/12) :** Supabase enregistre 11 versions distantes ; le dépôt `main` contient 7 fichiers SQL locaux. Une seule version correspond exactement par numéro (`20261210051635`). Dix versions distantes n'ont pas de fichier local portant le même numéro : `20261205014547`, `20261205014559`, `20261205014702`, `20261205014824`, `20261205150230`, `20261205150326`, `20261205161535`, `20261205162356`, `20261205170448`, `20261210060506`. Six fichiers locaux n'ont pas de version distante portant le même numéro : `20261205010000_central_blump_core.sql`, `20261205020000_owner_memberships.sql`, `20261205170000_blump_assistant_chat.sql`, `20261205180000_blump_assistant_subagents.sql`, `20261205200000_central_blomp_vault_storage.sql`, `20261210062000_require_aal2_blump_assistant_rpcs.sql`. Certains fichiers locaux peuvent regrouper ou renuméroter des migrations distantes, mais aucune correspondance complète des corps SQL n'est établie. La version distante `20261210060506` et le fichier local `20261210062000` concernent tous deux les RPC AAL2 ; leur équivalence exacte n'est pas prouvée par le seul nom ou par l'état des fonctions. Ne pas exécuter `migration repair`, `db push`, ni rejouer une migration tant que la table de correspondance et les corps SQL n'ont pas été vérifiés.

Les requêtes effectuées pendant cet audit étaient en lecture seule. Aucune migration distante, adhésion OWNER, invitation, solde ou donnée utilisateur n'a été modifiée.

## 4. Missions, publicité et récompenses

| Partenaire | Présence / état vérifié | Blocage |
|---|---|---|
| AYET Studios | Edge Function `ayet-rewards` v11 active ; table d'événements présente ; garde HMAC et protections de callback dans le code. | Compte éditeur, clé, adslots et callback signé réel non confirmés ; aucun événement de récompense observé. Les chargebacks sont plafonnés au FREE disponible et le reliquat n'est pas reporté : ne pas activer les callbacks de reversal avant correction comptable et test. |
| Offerwall.GG | Composant, Edge Function locale, migration locale et contrôle CI présents. | Fonction distante absente de la liste des fonctions actives ; migration non confirmée à distance ; clé de placement et approbation de domaine non confirmées. Désactivé / non opérationnel. |
| Monetag | Candidat cité dans les documents. | Aucun compte, placement ou callback confirmé. |
| AdsGram | Candidat cité pour Telegram. | Aucun compte, placement ou callback confirmé. |
| Telegram Ads | Piste d'acquisition/publicité. | Aucun compte de campagne ni revenu intégré confirmé. |

Les événements de test des partenaires ne doivent jamais créditer les portefeuilles réels. Les récompenses ne sont dues qu'après validation serveur d'un événement signé, idempotent et rapproché.

## 5. Périmètre produit et paiements

Le périmètre de référence est le document du 5 décembre 2026. Les décisions ultérieures ne doivent pas être déduites d'anciens écrans ou de tables SQL.

| Domaine | Décision / état |
|---|---|
| Telegram Mini App | Produit principal ; responsive iPhone/Android. Bot officiel confirmé par OWNER le 12/12/2026 : `@Czfr65bot`. `@Agent_cashbot` est une ancienne référence documentaire, non canonique ; ne pas l'utiliser pour les nouveaux liens, sans supprimer ni révoquer l'ancien bot. La configuration BotFather, le jeton serveur et le test réel restent à vérifier séparément. |
| Missions et vidéos | À garder ; récompense uniquement après validation serveur et confirmation partenaire. |
| Portefeuilles | FREE, POKER et REWARD séparés ; grand livre traçable. Aucune modification de solde lors de l'audit. |
| Roue | Tirage et crédit côté serveur, probabilités totalisant 100 %, protection contre le rejeu. |
| Parrainage | Commission uniquement sur revenu éligible vérifié, attribué et non annulé ; taux exact encore à confirmer. |
| Bonus OWNER | 30 % des revenus bruts éligibles effectivement encaissés et rapprochés. Définition comptable, remboursements, taxes et frais à verrouiller avant activation. |
| Conversion FREE/POKER | Facteur décidé : 2. Sens, unités et limites doivent être explicités dans les paramètres OWNER ; les jetons gratuits restent sans valeur monétaire. |
| Retraits | Parcours de demande et contrôles présents ; aucun prestataire de virement confirmé. Aucun paiement réel ne doit être simulé. |
| Cartes cadeaux | Les deux catalogues sortent du périmètre utilisateur et OWNER selon la décision du 5 décembre. Tables, migrations, historiques et dépendances restent préservés jusqu'à audit complet ; aucune suppression n'est autorisée par cette décision seule. |
| Poker gratuit | Objectif conservé, jetons fictifs séparés de toute valeur monétaire ; fournisseur multijoueur non confirmé. |
| Poker argent réel | `real_money_enabled=false`, `kyc_enabled=false`, `wallet_enabled=false` dans le relevé précédent. Reste désactivé jusqu'à opérateur autorisé en France, avis juridique, géolocalisation, KYC/AML, jeu responsable et paiements compatibles. |
| Autres jeux casino | Hors activation tant que chaque jeu, fournisseur et territoire n'a pas passé une validation juridique spécifique. |
| Pronostics IA | Module conservé : sources fiables/licenciées, probabilités, explications, horodatage et mesure de précision ; aucune garantie de résultat. |
| Application Web autonome | En attente d'une nouvelle décision ; l'hébergement web nécessaire à la Mini App reste maintenu. |

Aucun fournisseur de paiement entrant ou de virement bancaire n'a été confirmé comme connecté et recetté. Mandat financier : **zéro dépense**. Aucun achat, abonnement, upgrade, création de ressource payante ou service facturé sans autorisation explicite distincte. Privilégier les quotas gratuits existants et ne pas créer de projet ou de branche Supabase susceptible d'entraîner des frais.

## 6. Fournisseurs IA et agents

- Les fonctions IA côté serveur présentes dans CASH ZONE incluent notamment `owner-control-agent`, `private-chat` et `prediction-agent`. Leur présence ne prouve pas qu'une clé, un quota ou un modèle fonctionne ; les valeurs secrètes n'ont pas été lues.
- CENTRAL BLUMP utilise une fonction indépendante `central-assistant` et une configuration serveur propre. Le code autorise une politique de modèles gratuits : Groq sur une liste restreinte avec garde de dépense zéro, ou OpenRouter uniquement avec un modèle suffixé `:free`. La configuration effective et les quotas restent à tester.
- Le PR #108 CASH ZONE propose un routeur multi-fournisseurs (OpenAI, OpenRouter, Groq, Cerebras, Gemini, Anthropic, Mistral, DeepSeek, Together AI, Cloudflare Workers AI), mais il n'est pas fusionné et comporte un conflit. Ne pas présenter ces fournisseurs comme connectés.
- Politique : gratuit en priorité ; modèles payants désactivés par défaut ; toute dépense doit être autorisée par OWNER, plafonnée et journalisée.
- Les clés API et appels fournisseurs restent côté serveur. Aucune clé secrète ne doit être mise dans une variable `VITE_*` ou dans le navigateur.

## 7. Identité, stockage, messagerie et autres intégrations

| Service | État vérifié | Action |
|---|---|---|
| Telegram | `telegram-auth` et `link-owner-telegram` sont déployées côté CASH ZONE ; une liaison OWNER et un compte Telegram sont présents dans les tables au dernier relevé. | Confirmer le bot cible et les paramètres BotFather / Mini App ; tester l'authentification réelle. |
| Google OAuth | Bouton conditionné par une variable `VITE_AUTH_GOOGLE_ENABLED`. | Fournisseur et identifiants non confirmés. |
| Apple OAuth | Bouton conditionné par une variable `VITE_AUTH_APPLE_ENABLED`. | Fournisseur et identifiants non confirmés. |
| E-mail transactionnel | CASH ZONE Mail est documenté. | SMTP, domaine d'envoi et délivrabilité non confirmés. |
| Memory Cloud | Composants et migrations présents. | Service distant et stockage non recettés ; ne pas activer avant choix du fournisseur. |
| Blomp stockage | `blomp-storage-manager` actif côté CENTRAL BLUMP. | Compte, API, politique de sauvegarde et restauration à recetter ; ne pas confondre avec la messagerie Blomp. |
| Stockage objet / FTP / SFTP | Documentation historique contradictoire. | Décider d'un seul modèle cible avant activation de la mémoire ou du stockage distant. |

## 8. Sécurité, conformité et règles de changement

- Les secrets API, jetons Telegram et clés Supabase privilégiées restent côté serveur. Le frontend ne reçoit que des clés explicitement publiques.
- Ne jamais afficher ni recopier les valeurs des variables d'environnement ; seuls les noms de variables ont été contrôlés dans Render.
- Les tests de callback utilisent des événements sans écriture de solde.
- Aucun changement de portefeuille, transaction, compte utilisateur, invitation OWNER, migration distante ou déploiement de production ne doit être effectué sans contrôle préalable, sauvegarde lorsque nécessaire et autorisation explicite.
- Le poker argent réel, les paiements et retraits monétaires restent désactivés tant que les validations réglementaires, contractuelles, KYC/AML et de rapprochement ne sont pas complètes.
- Le compte Cloudflare doit renforcer sa sécurité avec MFA/2FA ; cette option n'a pas été modifiée pendant l'audit.

## 9. Actions restantes — ordre de priorité

1. **Render :** dans Settings → Build → Source → Edit, remplacer l'ancien dépôt par `lekmask/Cash-zone`, puis confirmer Node 22, build `npm ci && npm run build`, start `npm start`. Ce changement déclenche un déploiement ; le surveiller jusqu'au health check `/healthz`.
2. **Vercel :** connecter le compte GitHub `lekmask` à Vercel, autoriser les deux dépôts et relier les projets existants depuis Settings → Git. Ne pas créer de projets doublons.
3. **CENTRAL BLUMP OWNER :** terminer la confirmation d'e-mail et l'enrôlement MFA/TOTP du compte invité, puis réclamer l'invitation et tester l'accès AAL2.
4. **Supabase CENTRAL BLUMP :** établir la correspondance des 11 versions distantes et des 7 fichiers locaux, vérifier les corps SQL d'origine, puis seulement proposer une réparation d'historique ; aucune migration ne doit être rejouée à l'aveugle.
5. **Cloudflare :** identifier le Worker secondaire, vérifier les routes, domaines et bindings, puis exécuter une recette HTTP sans secret exposé.
6. **Partenaires :** AYET callback signé de test ; corriger le reliquat de chargeback ; obtenir approbation et configuration Offerwall.GG ; garder les autres régies au statut candidat tant que les contrats et tests ne sont pas faits.
7. **Telegram :** vérifier le bot exact dans BotFather et tester la Mini App sur iPhone et Android.
8. **Finances :** définir la comptabilité des revenus bruts éligibles, le taux de parrainage, les seuils de retrait et le prestataire de virement avant toute activation.
9. **Poker et jeux :** obtenir les validations légales et le partenaire autorisé avant tout mode argent réel.
10. **Stockage / IA / OAuth / e-mail :** confirmer les fournisseurs, quotas, sauvegardes, restauration et délivrabilité.

Cette liste ne peut pas être cochée à la place du propriétaire lorsqu'elle nécessite une authentification dans un compte externe, une confirmation MFA, un contrat ou un choix réglementaire. Les éléments non confirmés restent explicitement marqués comme tels.
