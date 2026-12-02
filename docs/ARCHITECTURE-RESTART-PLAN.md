# CASH ZONE — Reprise d’architecture sans Vercel

Date : 2 décembre 2026  
Dépôt de référence : `lekmask/Cash-zone`  
Branche de cadrage : `architecture/cloudflare-first-no-vercel`

## 1. Décision d’architecture

Vercel est retiré de l’architecture cible et des workflows du dépôt. Le projet doit avoir un seul hébergement applicatif principal : **Cloudflare Workers avec Static Assets**. GitHub reste la source de code et le moteur CI/CD. Supabase reste le backend unique.

Pendant la migration, GitHub Pages peut rester une solution de secours temporaire. Il ne faut pas supprimer l’ancien hébergement avant d’avoir testé Cloudflare sur iPhone, navigateur classique et Telegram Mini App.

## 2. État réellement constaté

### GitHub
- Dépôt canonique : `lekmask/Cash-zone`, branche `main`.
- Frontend React 19 + Vite 8.
- Le composant principal `src/App.jsx` est monolithique (environ 144 Ko) et le CSS principal est volumineux (environ 75 Ko).
- Le workflow actuellement présent pour publier le site est GitHub Pages ; le workflow de qualité effectue les contrôles de build.
- Aucun `vercel.json` ni workflow Vercel n’est présent dans l’arborescence actuelle de `main`. Les références Vercel restantes sont documentaires et dans une liste CORS historique d’une Edge Function.

### Cloudflare
- Le Worker `cash-zone` existe et possède des assets statiques.
- Le sous-domaine `workers.dev` est activé.
- Neuf déploiements sont répertoriés.
- Aucun domaine personnalisé Worker n’est actuellement attaché.
- Les paramètres du Worker ne montrent aucun binding applicatif déclaré. Les secrets ne doivent jamais être placés dans les assets statiques.

### Supabase
- Projet `cash-zone`, région `eu-west-3`, PostgreSQL 17, statut `ACTIVE_HEALTHY`.
- 26 migrations figurent dans l’historique distant et 26 fichiers SQL sont présents dans `supabase/migrations/` sur `main`.
- Les six migrations ajoutées après les 20 premiers fichiers portent des préfixes horodatés cohérents avec l’historique distant. Les 20 premiers fichiers conservent des préfixes courts (`001_` à `020_`) alors que Supabase enregistre des versions horodatées. Les noms permettent d’établir une correspondance candidate, mais le contenu de chaque fichier doit encore être comparé à la version réellement appliquée avant de lever le verrou de `supabase:push`.
- Six Edge Functions sont actives : `integration-control-agent`, `private-chat`, `prediction-agent`, `owner-control-agent`, `ayet-rewards` et `telegram-auth`.
- Les contrôles Supabase signalent la protection des mots de passe compromis désactivée, 27 fonctions SECURITY DEFINER accessibles au rôle authenticated et plusieurs politiques RLS permissives redondantes. Ces alertes doivent être analysées fonction par fonction ; aucune révocation globale n’est autorisée.

## 3. Architecture cible

```text
iPhone / Android / Desktop
        |
        +-- Web responsive
        +-- Telegram Mini App (@Agent_cashbot)
        +-- App native future (Capacitor)
        |
        v
React + Vite (un frontend partagé)
        |
        v
Cloudflare Workers + Static Assets
        |
        +-- HTTPS, domaine, cache et protection périphérique
        +-- aucun secret métier dans le frontend
        |
        v
Supabase
        +-- Auth / sessions
        +-- PostgreSQL / RLS
        +-- Edge Functions
        +-- Storage si besoin
        |
        +-- missions et validations
        +-- grand livre des portefeuilles
        +-- roue et récompenses
        +-- parrainage et commissions
        +-- catalogues cadeaux
        +-- retraits soumis à conformité
        +-- agents OWNER et pronostics
        +-- authentification Telegram
```

Cloudflare sert le frontend et les protections réseau. Supabase conserve l’authentification, les données, les règles métier et les opérations sensibles. Il ne faut pas dupliquer les règles financières dans un Worker et dans Supabase.

## 4. Règles non négociables

1. Un seul dépôt source, un seul projet Supabase de production et une seule base de données métier.
2. Aucun effacement de données, comptes, profils, soldes, transactions ou rôles.
3. Aucune migration SQL avant réconciliation des 26 migrations distantes avec les fichiers versionnés.
4. Le navigateur ne reçoit que l’URL Supabase et une clé publishable/anon ; jamais service_role, sb_secret, token Telegram ou clé de partenaire.
5. Les soldes et récompenses sont calculés côté serveur dans des transactions atomiques et idempotentes.
6. OWNER reste limité au compte propriétaire autorisé ; aucun utilisateur ne peut s’attribuer ce rôle.
7. L’agent IA peut analyser et proposer. Les actions sensibles exigent une permission dédiée, un aperçu, une confirmation humaine et une trace d’audit. Aucun agent ne reçoit un accès universel aux secrets ou aux comptes fournisseurs.
8. Le poker en argent réel, les retraits réels et les campagnes rémunérées restent désactivés tant que contrats, prestataires, contrôles et conformité applicables ne sont pas vérifiés.
9. Les points de démonstration sont distincts des récompenses ayant une valeur réelle.
10. Les secrets sont stockés dans le gestionnaire de secrets du service qui exécute la fonction concernée, jamais dans le dépôt ou le chat.

## 5. Refonte du frontend

Découper progressivement le gros composant en domaines indépendants sans remplacer les règles métier :

- `src/app/` : shell, navigation, routes et contexte de plateforme.
- `src/features/auth/` : inscription, connexion, récupération et session.
- `src/features/profile/` : profil et préférences.
- `src/features/missions/` : missions, preuves et validations.
- `src/features/wallet/` : portefeuilles, conversions et historique.
- `src/features/referrals/` : liens et commissions.
- `src/features/rewards/` : roue et récompenses.
- `src/features/gifts/` : catalogues et commandes.
- `src/features/owner/` : console et assistants OWNER.
- `src/features/predictions/` : pronostics.
- `src/lib/supabase/` : client et accès aux services.
- `src/platform/` : Web, Telegram et Capacitor.

Chaque fonctionnalité doit séparer composants UI, hooks, appels API et validation. Ajouter Error Boundaries, états de chargement/erreur/absence de données, formulaires accessibles, tests unitaires et tests de parcours.

Le design doit rester premium, lisible, élégant et futuriste : fond sombre, accents vert et or mesurés, contraste élevé, boutons tactiles et prise en compte des safe areas iOS.

## 6. Déploiement cible

- GitHub Actions : installation reproductible avec lockfile, tests, audit des dépendances, build et vérification des secrets.
- Pull Request : contrôles seulement, aucun déploiement de production.
- Production : déploiement Cloudflare après approbation explicite et vérification du commit.
- Secrets de déploiement : GitHub Actions Secrets, permissions minimales.
- Domaine Cloudflare : un seul domaine public à choisir et configurer.
- Supabase Auth : Site URL et Redirect URLs doivent correspondre au domaine final, à localhost et aux callbacks réellement nécessaires.
- GitHub Pages reste en secours uniquement jusqu’à la validation du nouveau domaine.
- Prévoir un retour arrière vers le dernier déploiement Cloudflare validé.

## 7. Ordre des travaux

### Lot 0 — Stabiliser et protéger
- Sauvegarder et vérifier l’état de production.
- Réconcilier les migrations distantes et le dépôt.
- Vérifier les secrets et rechercher les éventuelles clés accidentellement commitées.
- Diagnostiquer inscription, connexion, session et récupération de mot de passe.
- Activer la protection contre les mots de passe compromis après vérification de la configuration Auth.

### Lot 1 — Retirer Vercel et établir Cloudflare
- Supprimer les références Vercel devenues obsolètes dans la documentation et les allowlists.
- Confirmer la réponse HTTP, les assets, le routage SPA et les logs du Worker `cash-zone`.
- Ajouter un déploiement CI Cloudflare avec secrets GitHub à permissions minimales.
- Tester sur le domaine Cloudflare sans interrompre GitHub Pages.
- Basculer le domaine principal seulement après recette.

### Lot 2 — Refactorer le frontend
- Extraire progressivement les domaines de `App.jsx`.
- Stabiliser le système de navigation et les états de session.
- Améliorer mobile, accessibilité, performances et erreurs.
- Ajouter tests unitaires et E2E.

### Lot 3 — Réconcilier le backend
- Restaurer dans Git l’historique SQL manquant à partir de sources vérifiées.
- Comparer chaque fonction SQL, politique RLS et Edge Function avec la production.
- Revoir chaque SECURITY DEFINER selon sa fonction et ses contrôles d’accès.
- Ajouter tests d’isolation entre utilisateurs et d’accès OWNER.

### Lot 4 — Valider les fonctionnalités
- Auth Web, Telegram et plus tard Capacitor.
- Missions, roue, parrainage, portefeuilles, cadeaux.
- Tests anti-doublon, journal financier et traçabilité.
- Intégrations publicitaires et retraits uniquement avec fournisseurs contractés et vérifiés.
- Poker réel uniquement après validation juridique et fournisseur autorisé.

## 8. Critères de sortie

La refonte n’est pas considérée terminée sur un simple build vert. Il faut démontrer :
- le site Cloudflare charge sans écran noir ;
- connexion, inscription, récupération et persistance de session fonctionnent ;
- les données du même compte sont identiques sur Web et Telegram ;
- un utilisateur ordinaire ne peut pas accéder à l’espace OWNER ;
- aucun secret privé n’apparaît dans les bundles, logs ou dépôt ;
- les opérations de portefeuille sont atomiques et traçables ;
- les contrôles RLS et les tests de sécurité passent ;
- un rollback est possible sans toucher à la base de données.

## 9. État de cette branche

Ce document est un cadrage et un audit initial. Il ne modifie ni la base de données, ni les soldes, ni les rôles, ni les secrets, ni le déploiement de production. Les suppressions de références Vercel et les changements d’hébergement doivent être livrés dans des changements séparés et vérifiés.
