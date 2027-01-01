# CASH ZONE — Architecture multiplateforme

Date de cadrage : 2 décembre 2026  
Dépôt de référence : `lekmask/Cash-zone`  
Branche de travail : `feat/telegram-web-native-foundation`

## Décision produit

CASH ZONE doit être une seule plateforme accessible par trois clients :

1. **Web responsive** : site indépendant, ouvert dans Safari, Chrome et ordinateur.
2. **Telegram Mini App** : interface ouverte depuis le bot `@Czfr65bot`.
3. **Application native iOS et Android** : application installable, construite à partir du frontend partagé avec Capacitor.

Les trois clients doivent utiliser le même backend Supabase et les mêmes règles métier. Les comptes, profils, portefeuilles, transactions, missions, vidéos, parrainages, catalogues et outils OWNER ne doivent jamais être dupliqués par plateforme.

## État constaté dans le dépôt au 2 décembre 2026

- Le frontend est déjà construit avec React et Vite.
- `index.html` charge le SDK Telegram Web App.
- `src/App.jsx` appelle `Telegram.WebApp.ready()` et `expand()`, puis transmet `initData` à l'Edge Function `telegram-auth`.
- `supabase/functions/telegram-auth/index.ts` vérifie la signature HMAC et la fraîcheur de `initData` côté serveur avant de créer ou retrouver un compte Telegram.
- La table `telegram_accounts` est protégée par RLS et réservée au rôle serveur.
- Le dépôt ne contient pas encore de configuration ni de dépendances Capacitor : les cibles iOS et Android ne sont donc pas encore des applications natives construites.
- Le Worker Cloudflare `cash-zone` existe avec des assets statiques et son sous-domaine `workers.dev` activé ; aucun domaine personnalisé n'est attaché. GitHub Pages reste l'hébergement de secours jusqu'à la recette Cloudflare.

## Architecture cible

```text
Web responsive ─────────┐
Telegram Mini App ──────┼── React + Vite partagé
iOS / Android ──────────┘       │
                                ├── Supabase Auth
                                ├── Supabase PostgreSQL + RLS
                                └── Supabase Edge Functions
                                      ├── Auth Telegram
                                      ├── Missions / postbacks partenaires
                                      ├── Portefeuilles / grand livre
                                      ├── Parrainage / récompenses
                                      └── Services OWNER
```

Le client natif Capacitor embarque le même build web et expose uniquement les capacités natives nécessaires. Il ne doit pas embarquer de clé secrète Supabase, de token Telegram ou de clé partenaire.

## Règles d'authentification

- Web : Supabase Auth standard.
- Telegram : valider cryptographiquement `initData` côté serveur. Ne jamais faire confiance au seul objet `user` fourni par JavaScript.
- Natif : utiliser Supabase Auth et les deep links de retour pour les flux de connexion et de réinitialisation.
- Liaison de comptes : une liaison Telegram vers un compte e-mail existant doit exiger une session CASH ZONE déjà authentifiée et une confirmation explicite. Ne pas rattacher automatiquement des identités sur la base d'un e-mail ou pseudonyme.
- Les autorisations OWNER doivent rester vérifiées côté serveur / PostgreSQL, indépendamment du client utilisé.

## Phases de réalisation

### Phase 0 — Audit et protection (en cours)
- Conserver `main` comme référence.
- Travailler sur une branche dédiée et faire relire le diff.
- Vérifier les workflows de build avant toute fusion.
- Ne pas supprimer d'archive, de branche, de base ou de données existante.
- Ne pas modifier les soldes, rôles ou comptes pendant la mise en place multiplateforme.

### Phase 1 — Socle partagé
- Centraliser la détection du contexte Web / Telegram / Capacitor dans un petit module de plateforme.
- Ajouter les règles de safe-area, viewport mobile, clavier et navigation tactile.
- Maintenir un comportement web normal quand Telegram ou Capacitor n'est pas présent.
- Ajouter des tests de build et de détection des trois contextes.

### Phase 2 — Telegram Mini App
- Vérifier le domaine HTTPS public et le configurer dans BotFather pour `@Czfr65bot`.
- Configurer le bouton/menu Mini App du bot.
- Configurer les secrets Telegram exclusivement dans Supabase Edge Function Secrets.
- Tester l'ouverture depuis Telegram iOS, Android et Desktop.
- Tester l'authentification, les comptes existants, les erreurs, l'expiration de `initData` et les tentatives de rejeu.
- Vérifier les URL d'authentification et les liens profonds.

### Phase 3 — Web indépendant
- Choisir et confirmer un seul domaine public.
- Configurer ce domaine dans les URL autorisées Supabase Auth.
- Tester inscription, connexion, récupération de mot de passe, missions, portefeuille et espace OWNER sur navigateur.
- Vérifier les retours OAuth si Google/Apple sont activés.

### Phase 4 — Applications natives
- Ajouter Capacitor et ses paquets iOS / Android avec mise à jour cohérente de `package-lock.json`.
- Ajouter `capacitor.config.ts`, les plateformes iOS et Android, icônes et écrans de lancement.
- Configurer les identifiants de bundle/package et les schémas de liens profonds.
- Tester clavier, safe areas, permissions, ouverture de liens externes, notifications uniquement si nécessaires.
- Préparer les builds signés et les fiches App Store / Google Play.
- Ne publier sur les stores qu'après tests et vérification des règles applicables aux récompenses, publicités et paiements.

### Phase 5 — Recette commune
- Vérifier qu'un même compte retrouve les mêmes données depuis les trois clients.
- Tester les opérations financières en environnement contrôlé et sans crédit fictif présenté comme argent.
- Vérifier RLS, autorisations OWNER, journal d'audit et protection anti-doublon.
- Vérifier accessibilité, performances, erreurs réseau et reprise de session.

## Points de blocage externes

Les étapes suivantes nécessitent une action dans les comptes du propriétaire ; aucun secret ne doit être envoyé dans le chat :

- domaine HTTPS définitif pour le site et la Mini App ;
- configuration du domaine et du bouton Mini App dans BotFather ;
- secret `TELEGRAM_BOT_TOKEN` dans les secrets de la fonction Supabase ;
- URL Supabase et clé publique de build dans les variables du fournisseur d'hébergement ;
- identifiants Apple Developer et Google Play Console pour la publication native ;
- signature iOS/Android et validation des politiques des stores.

## Sécurité et limites

- Ne jamais inclure `service_role`, `sb_secret_`, token Telegram ou clé API partenaire dans le frontend, une variable `VITE_*`, le dépôt ou une archive publique.
- Les callbacks de fournisseurs de missions/vidéos doivent être validés côté serveur, signés, uniques et idempotents.
- Les points simulés, points gratuits et soldes ayant une valeur monétaire doivent être distingués.
- Les retraits, jeux d'argent et poker réel restent désactivés tant que prestataires, contrats et autorisations applicables ne sont pas vérifiés.
- La Mini App, le Web et les apps natives ne doivent pas contourner les règles de conformité en changeant simplement de plateforme.


## Accès séparé vers OCTOPUS depuis le bot CASH ZONE

Le lien de lancement réservé à OCTOPUS est `https://t.me/Czfr65bot?startapp=octopus`. Le Mini App CASH ZONE reconnaît uniquement le paramètre signé `start_param === "octopus"` puis redirige vers `https://octopus-os-backup.pages.dev/?source=telegram`.

- Le lien standard `?startapp` continue d'ouvrir CASH ZONE.
- Le transfert OCTOPUS ne transmet aucun `initData`, identifiant Telegram, jeton, session Supabase, profil, portefeuille ou autre donnée CASH ZONE.
- OCTOPUS initialise uniquement le SDK Telegram pour son affichage mobile ; son authentification propriétaire OCTOPUS reste indépendante et obligatoire.
- Aucun menu global BotFather n'est remplacé : les deux accès restent distincts.
- Le test réel dans Telegram iOS/Android est requis après publication. Si le bot ne transmet pas `start_param`, ne pas contourner l'authentification ; vérifier le lien `startapp` et le Mini App principal configuré dans BotFather.
