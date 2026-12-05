# CASH ZONE — Plan d'exécution des 6 chantiers et fournisseurs alternatifs

Date : 2 décembre 2026  
Dépôt : lekmask/Cash-zone  
Branche : audit/six-workstreams-provider-alternatives

## Résultat de l'audit initial

Le dépôt contient déjà un frontend React/Vite, Supabase JS, une Edge Function d'authentification Telegram, une fonction d'assistant OWNER, une fonction de pronostics et 19 migrations SQL. Le code comporte des portefeuilles FREE / POKER / REWARD, des écrans de missions, retraits, roue, cadeaux, OWNER et pronostics.

Ce constat ne prouve pas que ces parcours fonctionnent de bout en bout : aucun accès au projet Supabase de production ni aux comptes partenaires n'a été utilisé pendant cet audit. Les workflows de build précédemment passés ne valident pas les intégrations partenaires, l'auth réelle ou les paiements.

## Les six chantiers

### 1. Connexion et espace utilisateur

État constaté :
- Supabase Auth est initialisé depuis `src/supabase.js`.
- Les variables attendues sont `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` (ou ancien nom anon).
- Le frontend contient une initialisation de session et une gestion de connexion Telegram.
- Le comportement réel dépend de l'URL/clé publique du bon projet Supabase, des migrations appliquées et des URL de redirection Auth.

Actions à réaliser :
- Vérifier les variables Vercel Preview et Production sans jamais les copier dans Git.
- Vérifier les URL de redirection, la confirmation e-mail et la récupération de mot de passe dans Supabase Auth.
- Tester inscription, connexion, déconnexion, rechargement, session expirée et compte existant.
- Vérifier les requêtes profil/portefeuille et les politiques RLS avant toute modification de données.

Alternative si le flux e-mail actuel est indisponible : conserver Supabase Auth et utiliser le lien magique e-mail. Ne pas remplacer le backend par un fournisseur d'identité supplémentaire sans raison.

### 2. Telegram Mini App

État constaté :
- Le SDK Telegram est chargé dans `index.html`.
- Le frontend transmet `Telegram.WebApp.initData` à la fonction `telegram-auth`.
- La fonction côté serveur doit rester l'unique autorité de validation de la signature et de la fraîcheur des données.

Actions à réaliser :
- Utiliser un domaine HTTPS définitif appartenant au propriétaire.
- Ajouter ce domaine et le bouton Mini App dans BotFather pour `@Agent_cashbot`.
- Définir le secret du bot uniquement dans les secrets Supabase Edge Functions.
- Tester iOS, Android et Desktop, puis les erreurs d'expiration et les comptes déjà existants.

Alternative si le lancement Mini App est bloqué : ouvrir le site HTTPS dans le navigateur Telegram via un bouton URL du bot. Cela reste une web app, pas une authentification Telegram automatique ; ne pas créditer un utilisateur sur la seule base d'un pseudo Telegram.

### 3. Application iOS et Android

État constaté :
- Le frontend React/Vite peut servir de base commune.
- Aucun paquet/configuration Capacitor ni répertoire natif iOS/Android n'a été trouvé dans le dépôt audité.

Action cible :
- Ajouter Capacitor et ses paquets iOS/Android avec versions cohérentes, générer et versionner le lockfile, créer `capacitor.config.ts`, puis générer les projets natifs.
- Tester liens profonds, clavier, safe areas, navigation et reprise de session.
- Produire les builds signés seulement après configuration des comptes développeur Apple/Google.

Alternative à court terme : PWA installable depuis Safari/Chrome. Elle permet une icône et une expérience web installée, mais ne remplace pas une application native publiée sur App Store/Google Play.

### 4. Missions rémunérées et vidéos

Fournisseurs à évaluer, sans annoncer d'intégration avant approbation éditeur :

- **Offerwall.GG — premier candidat alternatif pour les missions** : documentation publique indiquant un wall hébergé ou API, support des sites de récompenses et Telegram Mini Apps, callbacks signés, aucun frais d'installation affiché. La vérification du domaine est nécessaire. Conditions publiées : seuil de 30 USD et NET30 ; les paiements FaucetPay sont annoncés comme rapides une fois envoyés, mais les revenus ne deviennent payables qu'après la période NET30.
- **ayeT-Studios — candidat principal existant** : offre offerwall, surveys et rewarded video HTML5. L'API et les placements sont soumis à approbation ; les termes éditeur indiquent un règlement mensuel, pas un paiement instantané garanti.
- **Lootably — deuxième alternative missions/offers** : propose wall/API et webhooks de conversions, mais l'accès éditeur est soumis à approbation. Obtenir les termes de paiement directement avant choix.
- **BitLabs / CPX Research — alternatives orientées sondages**, pas des remplaçants complets d'une offre vidéo. BitLabs publie NET30 et un minimum de 100 USD.
- **AppLixir — candidat spécialisé vidéo web** : SDK vidéo récompensée pour navigateur/React. Sa documentation indique un seuil de 5 000 utilisateurs actifs quotidiens ; probablement non adapté au lancement si CASH ZONE n'atteint pas ce volume.
- **AdinPlay — piste vidéo supplémentaire** : propose des formats vidéo récompensée pour éditeurs de jeux navigateur ; l'adéquation à un site de récompenses non-jeu et les critères d'admission doivent être confirmés directement.

Décision technique :
- Prévoir un adaptateur par fournisseur ; ne jamais mélanger leurs clés ou leurs callbacks.
- Chaque callback doit être validé côté serveur, signé, idempotent et enregistré avec l'identifiant de transaction fournisseur.
- Créditer uniquement après confirmation serveur d'une conversion approuvée ; traiter les annulations/chargebacks.
- Un clic, un retour de page ou un événement JavaScript du navigateur ne doit jamais créditer un portefeuille.
- Ne pas promettre aux utilisateurs un paiement instantané : les réseaux cités règlent généralement les éditeurs en différé.

### 5. Portefeuilles, récompenses et retraits

État constaté :
- Le frontend distingue FREE, POKER et REWARD.
- Des migrations existent pour verrouiller les mutations client, valider les montants et encadrer les retraits.
- Le dépôt contient des fonctionnalités de retrait et de commandes cadeaux.

Actions à réaliser :
- Vérifier que les soldes sont calculés depuis un grand livre serveur non modifiable par le navigateur.
- Vérifier les transactions en double, les reversals fournisseurs, les demandes de retrait concurrentes et les refus.
- Tester avec un environnement de test et des montants fictifs clairement marqués.
- Maintenir les retraits réels en attente de vérification des prestataires de paiement, du KYC/AML et du cadre légal applicable.

Alternative de retrait : pour une première version, utiliser un traitement manuel des demandes approuvées par l'OWNER avec journal d'audit, plutôt qu'une promesse de paiement automatique non connectée. Ne jamais afficher un retrait comme payé avant confirmation réelle.

### 6. Espace OWNER et assistant IA

État constaté :
- Le frontend contient un espace OWNER, des tâches d'agent, des tableaux de suivi et un assistant privé.
- Une Edge Function `owner-control-agent` existe.
- Une fonction `prediction-agent` existe pour les pronostics.
- Le rôle OWNER doit être autorisé côté serveur/PostgreSQL ; masquer un bouton dans React ne suffit pas.

Actions à réaliser :
- Tester les fonctions OWNER avec un compte non-OWNER et le compte propriétaire, en vérifiant les refus côté base et Edge Functions.
- Vérifier journaux, limites de quota, erreurs et absence de clés dans le frontend.
- Faire produire à l'agent des propositions et rapports en premier lieu ; toute action financière, changement de rôle ou modification de solde doit demander confirmation explicite et rester auditée.
- Pour les pronostics, afficher sources, horodatage, incertitude et résultats réels ; ne jamais promettre de gains.

Alternative si l'agent IA ne peut pas agir de manière sûre : tableau de bord OWNER avec actions manuelles contrôlées et journalisées, puis automatisation progressive.

## Architecture fournisseur recommandée

- Garder Supabase comme source unique de vérité.
- Utiliser un module d'intégration séparé par partenaire.
- Ne jamais placer de secret partenaire, token Telegram ou clé Supabase privilégiée dans `VITE_*`, le frontend, les fichiers publics ou les archives.
- Stocker le brut fournisseur, la conversion normalisée, le statut, l'identifiant externe et le statut de reversal.
- Ne pas fusionner des points gratuits, points de jeu démo et argent retirable.

## Bloqueurs qui exigent le propriétaire

1. Choisir et relier le domaine HTTPS final.
2. Configurer BotFather et le secret du bot dans Supabase.
3. Vérifier les variables Vercel/Supabase dans les tableaux de bord privés.
4. Créer et faire approuver les placements chez les fournisseurs.
5. Fournir les comptes Apple Developer / Google Play si publication native souhaitée.

Aucun secret, mot de passe ou fichier de clés ne doit être transmis dans le chat.

## Ordre de livraison proposé

1. Corriger et tester l'authentification / espace utilisateur.
2. Tester Telegram sur domaine définitif.
3. Finaliser les parcours missions et vidéos avec un fournisseur approuvé.
4. Tester le grand livre, les récompenses et retraits en sandbox.
5. Vérifier l'espace OWNER et les fonctions IA.
6. Ajouter Capacitor et préparer les builds natifs.

Cette note est un audit et un plan d'exécution, pas une déclaration que les six parcours sont déjà fonctionnels.
