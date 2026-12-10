# CASH ZONE — Registre unique des partenaires et prestataires

Dernière vérification technique : **4 décembre 2026**  
Périmètre produit : [décision validée du 5 décembre 2026](../PERIMETRE-VALIDÉ-2026-12-05.md) — les catalogues cadeaux sont sortis du périmètre ; leurs tables et dépendances restent préservées jusqu'à audit complet.  
Source de vérité : branche `main` du dépôt `lekmask/Cash-zone` et relevés en lecture seule du projet Supabase / Cloudflare.

## 1. Règle de statut

- **Dans le code** : composants, adaptateurs ou migrations présents dans Git.
- **Déployé** : fonction ou Worker présent dans le compte distant.
- **Configuré** : compte partenaire, identifiants et paramètres vérifiés sans exposer leurs valeurs.
- **Recetté** : scénario réel de bout en bout testé avec un compte de test.
- **Actif** : les étapes précédentes sont validées, les conditions contractuelles et réglementaires sont acceptées et le rapprochement fonctionne.

Un fournisseur ne devient pas « actif » simplement parce que son nom apparaît dans une page ou dans une variable attendue. Aucune valeur secrète ne doit être inscrite dans ce registre.

## 2. Plateforme et hébergement

| Prestataire | Rôle | Preuve vérifiée | État |
|---|---|---|---|
| Bolt.new | Environnement de développement assisté ; connecteur GitHub complémentaire | Interface et procédure OWNER documentées ; compte Bolt et autorisations à vérifier | Préparé, connexion réelle non confirmée |
| GitHub | Code, branches, PR, CI | Dépôt public `lekmask/Cash-zone`, branche `main` | Référence canonique |
| GitHub Pages | Publication web de secours | Workflow `deploy-pages.yml` et publication de `main` | Déployé ; recette utilisateur complète à poursuivre |
| Cloudflare Workers | Hébergement cible | Worker `cash-zone` présent ; sous-domaine Workers activé ; déploiement du 4 décembre | Déployé, mais pas de domaine personnalisé |
| Supabase | Auth, PostgreSQL, fonctions serveur | Projet `cash-zone` actif, `eu-west-3`, PostgreSQL 17 | Déployé ; 35 migrations distantes |
| Google Cloud | Infrastructure potentielle | Terraform et workflows d'audit dans `infra/google-cloud/` | Code IaC présent ; ressources et IAM réels non confirmés |

Cloudflare n'a actuellement aucun domaine personnalisé attaché au Worker. Le réglage du compte indique que l'exigence 2FA au niveau du compte n'est pas activée. La configuration des variables de build et la recette de connexion sur le Worker restent à faire.

## 3. Partenaires de récompenses, publicité et missions

| Partenaire | Usage envisagé | Présence vérifiée | État et blocage |
|---|---|---|---|
| AYET Studios | Offerwall / vidéos récompensées | Edge Function `ayet-rewards` v11 active ; table `ayet_reward_events` présente ; callback HMAC et garde-fous statiques vérifiés | Compte éditeur, clé, adslots et test callback non confirmés ; zéro événement observé. Attention : les chargebacks AYET sont plafonnés au solde FREE disponible ; le reliquat n'est pas encore reporté sur les récompenses futures. Ne pas activer les reversal callbacks avant correction comptable et test. |
| Offerwall.GG | Missions externes et récompenses FREE | `src/OfferwallGG.jsx`, `supabase/functions/offerwall-gg-rewards/index.ts`, migration locale `20261203120000_offerwall_gg_rewards.sql`, vérification CI présentes | Fonction distante `offerwall-gg-rewards` absente des 10 fonctions actives ; migration non enregistrée à distance ; clé de placement et approbation du domaine non confirmées. **Désactivé / non opérationnel** |
| Monetag | Publicité / monétisation | Mentionné comme candidat dans le cahier des charges | Aucun compte, placement ou callback confirmé |
| AdsGram | Publicité Telegram | Mentionné comme candidat dans le cahier des charges | Aucun compte, placement ou callback confirmé |
| Telegram Ads | Acquisition / publicité | Mentionné comme candidat | Aucun compte de campagne ni intégration de revenu confirmé |

La fonction AYET active ne prouve pas que le compte éditeur est configuré. Le compteur d'événements AYET observé est à zéro. Les publicités statiques de l'interface sont explicitement désactivées et ne génèrent aucun revenu.

## 4. Cartes cadeaux, paiements et retraits

| Domaine | État observé | Action nécessaire |
|---|---|---|
| Catalogues cadeaux | Tables présentes ; zéro catalogue et zéro carte enregistrés | Choisir le fournisseur, le contrat, le catalogue et le mode de livraison ; conserver les deux catalogues distincts souhaités |
| Commandes cadeaux | Structure SQL et parcours OWNER présents | Tester le stock, l'idempotence, la livraison et les remboursements avec un fournisseur de test |
| Paiements entrants | Aucun prestataire de paiement confirmé dans le code courant | Choisir un prestataire autorisé, étudier ses frais, sa disponibilité en France et ses exigences KYC |
| Retraits / virements | Modèle de demandes et contrôle de conformité présents ; pas de prestataire de virement confirmé | Définir les modalités, les seuils, les preuves, la réconciliation et les contrôles antifraude |
| Bonus OWNER / commissions | Tables de revenus et bonus présentes | La règle souhaitée de 30 % sur les revenus bruts éligibles doit être validée par une recette comptable ; le taux parrain reste à définir |

Aucun paiement automatique ne doit être annoncé ou déclenché sans prestataire contractuellement connecté, rapprochement et validation réglementaire. Les tables de revenus et de commandes observées sont vides ; cela ne prouve pas l'absence de code, mais confirme l'absence d'activité enregistrée au moment du relevé.

## 5. Poker et jeux

| Élément | État observé |
|---|---|
| Adaptateur frontend | `src/pokerProvider.js` indique `provider: not_configured` |
| Paramètres Supabase | `provider_name=not_configured`, environnement `sandbox` |
| Jeu gratuit | Le réglage de base permet le mode FREE, mais aucun fournisseur réel n'est configuré dans l'adaptateur |
| Argent réel | `real_money_enabled=false` |
| KYC et wallet réel | `kyc_enabled=false`, `wallet_enabled=false` |
| WhiteCasino | Candidat nommé dans le code, aucun contrat ou branchement confirmé |

Le poker en argent réel reste désactivé. Il faut un opérateur légalement autorisé, un avis juridique français, la géolocalisation, le KYC/AML, le jeu responsable et un prestataire de paiement compatible avant toute activation.

## 6. Fournisseurs IA

### Dans la version principale

Les fonctions `owner-control-agent`, `private-chat` et `prediction-agent` sont déployées. Le code courant utilise la configuration OpenAI côté serveur. La présence d'une fonction ne confirme ni la présence de la clé, ni le quota, ni le modèle disponible : ces valeurs ne sont pas exposées ni vérifiées ici.

### Propositions non fusionnées

Le PR #108 propose un routeur multi-fournisseurs et un catalogue comprenant OpenAI, OpenRouter, Groq, Cerebras, Google Gemini, Anthropic, Mistral, DeepSeek, Together AI et Cloudflare Workers AI. Ce PR a un conflit de fusion et n'est pas dans `main`. Son Edge Function `ai-gateway` n'est pas dans la liste des fonctions Supabase actives. Aucun de ces fournisseurs supplémentaires ne doit être affiché comme connecté ou opérationnel.

La règle produit reste **gratuit en priorité**. Les modèles payants doivent rester désactivés par défaut et nécessiter une autorisation OWNER explicite, un plafond de dépense et une journalisation.

## 7. Identité, messagerie et stockage

| Service | État observé |
|---|---|
| Telegram `@Czfr65bot` | `telegram-auth` v14 et `link-owner-telegram` v1 actifs ; configuration BotFather / Main Mini App à confirmer |
| Liaison OWNER Telegram | Table `owner_telegram_links` présente mais zéro liaison ; le propriétaire doit terminer l'association depuis une session authentifiée |
| Google OAuth | Bouton conditionné à `VITE_AUTH_GOOGLE_ENABLED` ; fournisseur et identifiants non confirmés |
| Apple OAuth | Bouton conditionné à `VITE_AUTH_APPLE_ENABLED` ; fournisseur et identifiants non confirmés |
| E-mail transactionnel | CASH ZONE Mail est une messagerie interne ; SMTP, domaine d'envoi et délivrabilité non confirmés |
| Mémoire Cloud | `MemoryCloud.jsx` existe mais le service distant n'est pas déployé ; migrations locales en attente |
| Stockage de fichiers | Contradiction documentaire entre Blomp S3 et le choix FTP/SFTP. Le choix final et le serveur ne sont pas confirmés ; aucun stockage mémoire ne doit être activé |

## 8. Sécurité et approbations requises

- Les secrets API, jetons Telegram, clés Supabase privilégiées et clés fournisseurs restent côté serveur. Le frontend ne reçoit que des clés explicitement publiques.
- Le gestionnaire d'intégrations impose un rôle OWNER, une session récente et MFA AAL2 pour les opérations sensibles. Les secrets ne sont pas affichés en clair.
- Le compte Cloudflare doit activer l'authentification à deux facteurs au niveau du compte.
- Les comptes partenaires doivent être au nom de l'entité opératrice, leurs contrats et règles de trafic relus, les traitements RGPD et transferts internationaux évalués.
- Les tests de callback doivent commencer avec des événements `test` qui ne créditent jamais les portefeuilles.
- Les paiements, retraits monétaires et jeux d'argent restent verrouillés tant que les validations légales et contractuelles ne sont pas réunies.

## 9. Liste des confirmations externes à effectuer par le propriétaire

1. Confirmer la configuration du bot et de la Main Mini App dans BotFather.
2. Terminer l'association Telegram du compte OWNER après connexion e-mail et authentification forte.
3. Confirmer le compte AYET, les adslots, la clé éditeur et un callback de test signé.
4. Obtenir l'approbation écrite Offerwall.GG du domaine et du placement, puis configurer la clé publique et le secret dans les emplacements prévus.
5. Choisir les partenaires publicitaires éventuels et obtenir les contrats / placements.
6. Choisir le fournisseur de cartes cadeaux et obtenir les catalogues, API et règles de livraison.
7. Choisir les prestataires de paiement et de virement, après validation juridique et des frais.
8. Ne sélectionner un fournisseur poker qu'après avis juridique et preuve d'autorisation adaptée à la France.
9. Décider définitivement entre FTP/SFTP et stockage objet pour Memory Cloud ; le choix doit être unique.
10. Confirmer les fournisseurs Google / Apple OAuth et le prestataire SMTP.
11. Confirmer les clés IA côté serveur, les quotas gratuits et les plafonds ; toute dépense doit être explicitement autorisée.
12. Activer la 2FA du compte Cloudflare et décider si un domaine personnalisé doit être rattaché.

Cette liste ne peut pas être cochée à la place du propriétaire : elle exige l'accès aux comptes externes, les contrats ou les confirmations du fournisseur. Elle ne contient aucune valeur secrète.

## 10. Addendum — Render historique (vérification du 10 décembre 2026)

Le workspace Render `Carat's workspace` contient un service web `Cash-zone` (région Frankfurt, offre Free), URL `https://cash-zone-gn32.onrender.com`, associé à `https://github.com/krs93bangbang-lab/Cash-zone`, branche `main`. Le déploiement automatique sur commit est activé.

### Résultats de la réconciliation

- Le dépôt Render `krs93bangbang-lab/Cash-zone` n'est pas accessible avec le compte GitHub actuellement connecté : l'API GitHub renvoie 404 et la liste des dépôts accessibles pour cet ancien propriétaire est vide. Cela ne permet pas de conclure que le dépôt a été supprimé ; il peut être privé, déplacé ou relever d'un autre compte/autorisation.
- Le dernier déploiement Render observé est `dep-dc5jdjr3t69s73aff4e0`, état `live`, déclenché par le commit `759bd05c4d6c6741ebeeed42f87bcd1a6c758e6f` (« Delete Public/Public.html »), daté du 28 novembre 2026. Ce SHA n'existe pas dans le dépôt canonique `lekmask/Cash-zone` (la recherche de commit renvoie 422 « No commit found »).
- Le service Render utilise `npm install` comme commande de build et `npm start` comme commande de démarrage. Le `package.json` de la branche `main` canonique consultée ne définit aucun script `start` ; il définit Vite et `npm run build`. Le dépôt canonique possède un `index.html` à la racine qui charge `/src/main.jsx`.
- Les journaux Render précédemment inspectés signalent une erreur `ENOENT` sur `/opt/render/project/src/public/index.html`. Ce chemin ne correspond pas au point d'entrée racine du dépôt canonique.
- Le service Render est donc une publication historique séparée, non réconciliée avec la source de vérité actuelle. Son état Render « live » ne prouve pas que son application répond correctement.

### Garde-fous et actions en attente

1. Ne pas fusionner, copier ou pousser du code entre l'ancien dépôt et le dépôt canonique tant que l'ancien historique n'est pas récupéré et comparé.
2. Ne pas changer le dépôt lié, les commandes, les variables, l'auto-déploiement ou le service Render dans cette phase de lecture seule.
3. Récupérer l'accès à l'ancien dépôt ou une archive/export fiable (avec historique Git si possible), puis comparer les arbres, commits, migrations et éventuels secrets sans jamais afficher ces derniers.
4. Après comparaison, décider explicitement si Render doit être conservé comme environnement historique, converti en prévisualisation ou retiré. Toute modification ou désactivation d'auto-déploiement exige une procédure séparée et une validation avant exécution.

Aucune modification distante Render, aucun déploiement, aucune migration, aucune modification de secret ou de configuration n'a été effectuée pendant cet audit.
