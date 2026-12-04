# CASH ZONE — stratégie de déploiement et solutions de repli

Date de vérification : 4 décembre 2026  
Dépôt : `lekmask/Cash-zone`  
Branche de préparation : `audit/remediation-workplan-2026-12-04`

## Décision d'architecture

Conserver un seul frontend React/Vite, un seul backend Supabase et une seule source Git. Ne pas dupliquer la base de données ni les règles métier pour chaque canal.

- **Frontend Web / Telegram Mini App :** même build React responsive. Telegram ouvre l'application via son URL HTTPS et communique avec le backend Supabase partagé.
- **Backend :** projet Supabase existant `gsybqmxspsuvtypmhtwr`. Ne pas migrer les données vers un autre fournisseur pour résoudre un problème d'hébergement frontend.
- **Application iOS / Android :** différer Capacitor et la publication dans les stores jusqu'à la recette Web/Telegram et la revue légale des fonctions de paiement.

## Hébergement : ordre recommandé

### 1. GitHub Pages — cible principale de lancement Web

Déjà configuré dans `.github/workflows/deploy-pages.yml`. Le workflow construit Vite, exécute les smoke checks UX et Offerwall, prépare `dist`, puis publie uniquement pour un push sur `main` ou un déclenchement manuel sur `main`.

Avantages : réutilise le dépôt, déploiement automatique après merge, peu de configuration supplémentaire. Limite : hébergement statique uniquement ; les secrets et la logique serveur restent dans Supabase Edge Functions.

État vérifié : sur le SHA de PR `9d3a3536b1b161a4b5f6b7c8f6ffffb7ae31b647`, le build et l'artefact Pages ont réussi. L'étape de publication Pages a été ignorée car l'événement était une pull request. Il ne s'agit pas d'une publication de production.

### 2. Cloudflare Workers Static Assets — solution de repli / cible alternative

Le compte Cloudflare connecté contient déjà un Worker nommé `cash-zone`, avec des assets statiques et une version active n° 86 observée le 4 décembre 2026. Le sous-domaine Workers du compte est `krs93bangbang.workers.dev`. Aucune route de domaine personnalisé n'est attachée au Worker dans l'inventaire consulté.

Avant de le choisir comme cible principale : vérifier en navigateur que la version sert le build attendu, comparer son SHA/source aux artefacts GitHub, vérifier les en-têtes/cache, le routage SPA, les URLs de callback Auth, les variables publiques et les logs. Ne pas pousser un nouvel artefact dans ce Worker tant que cette comparaison n'est pas faite. Le Worker existant doit être conservé comme option de repli, pas écrasé à l'aveugle.

### 3. Vercel — solution de repli non configurée

Le compte Vercel connecté est sur le plan Hobby et ne retourne aucun projet lié à ce dépôt. Aucun preview n'est disponible. Vercel n'est donc pas une solution prête à publier actuellement. On pourra créer un projet lié au dépôt si nécessaire, après choix explicite de l'équipe et contrôle des variables d'environnement ; ne pas créer un doublon pour le moment.

## Audit Edge Functions déployées

Inventaire Supabase consulté en lecture seule le 4 décembre 2026 : 10 fonctions actives.
- `telegram-auth` v14 — `verify_jwt=false`, validation Telegram `initData` côté fonction.
- `link-owner-telegram` v1 — `verify_jwt=false`, validation manuelle de la session utilisateur et de `initData`.
- `ayet-rewards` v11 — webhook sans JWT Supabase, dépend de la validation de signature et des secrets côté fonction.
- `ai-permission-control` v2, `integration-control-agent` v9, `prediction-agent` v14, `owner-agent-worker` v2, `owner-architecture-inspector` v4, `owner-control-agent` v19 et `private-chat` v16 — fonctions actives selon l'inventaire.

Le dépôt contient aussi les répertoires `ai-memory`, `memory-cloud`, `offerwall-gg-rewards` et `owner-research-worker`, mais ils ne figurent pas dans l'inventaire des fonctions actives. Ne pas considérer ces modules comme disponibles en production ni activer leurs tables/callbacks avant tests, secrets et déploiement contrôlé. Les noms/présences de secrets serveur ne sont pas exposés par l'inventaire consulté ; la présence de `TELEGRAM_BOT_TOKEN`, des clés partenaire et des secrets de signature reste donc à confirmer sans révéler leurs valeurs.
 
## Conditions obligatoires avant production

1. Rejouer toutes les migrations sur une base Supabase locale jetable.
2. Obtenir tous les tests pgTAP verts, notamment la surface SECURITY DEFINER et OWNER/AAL2.
3. Vérifier les 7 migrations locales candidates, les 6 aliases de fichiers historiques et les noms/versions distants. La vérification de noms ne remplace pas une comparaison SQL et une revue d'effets.
4. Tester avec de vraies sessions USER, OWNER AAL1 et OWNER AAL2, sans toucher aux comptes ou soldes réels.
5. Vérifier les secrets serveur, Telegram BotFather, les URL de redirection Auth, les callbacks partenaires signés et les limites anti-fraude.
6. Valider le parcours d'inscription, connexion, profil, mission, vidéo, parrainage, roue, portefeuille, demande de retrait et espace OWNER.
7. Vérifier la version publiée et ses ressources via HTTPS, y compris iPhone Safari et le client Telegram.
8. Conserver un plan de rollback frontend et une sauvegarde restaurable de la base avant toute migration distante.

## Fonctions à garder désactivées tant que les conditions ne sont pas remplies

- Poker en argent réel et retraits associés : validation juridique France/territoires ciblés, opérateur autorisé, KYC/AML, contrôle d'âge et de géolocalisation, paiements et jeu responsable requis.
- Récompenses partenaires en argent/valeur : contrat actif, vérification de signature, anti-rejeu, plafonds et rapprochement comptable requis.
- Commissions, soldes et retraits réels : aucun crédit ne doit reposer sur un événement client ou un callback non authentifié.

## Séquence de release sans interruption

1. PR et checks CI sur branche de travail.
2. Preview isolée (GitHub Pages artefact ou Cloudflare preview sans données de production).
3. Recette utilisateur et sécurité.
4. Fusion approuvée vers `main`.
5. Déploiement frontend automatique depuis `main`, puis vérification HTTPS et des assets.
6. Migration Supabase séparée, après sauvegarde, comparaison SQL et autorisation explicite.
7. Déploiement des Edge Functions seulement après comparaison locale/distante et vérification des secrets.
8. Activation progressive des fonctionnalités uniquement après tests contractuels et réglementaires.

## État au moment de la rédaction

- Qualité/build frontend : réussis sur le SHA `9d3a3536b1b161a4b5f6b7c8f6ffffb7ae31b647`.
- Replay des migrations : le reset local a réussi, mais le test de surface de sécurité a échoué sur l'exception spécifique `is_owner_aal2()` avec `search_path = ''`. Le test a été corrigé sur la branche ; le nouveau replay doit confirmer le correctif.
- Supabase distant : audit en lecture seule ; aucune migration appliquée.
- GitHub Pages : artefact construit, publication réelle non déclenchée depuis la PR.
- Cloudflare : Worker existant observé, mais service HTTP non vérifié dans cette recette.
- Vercel : aucun projet lié.
- PR #163 : ouverte, en brouillon, non fusionnée.

**Règle de vérité :** « build réussi », « artefact préparé », « Worker présent » et « site publié et testé » sont quatre états différents. N'annoncer la mise en production qu'après preuve de l'URL publique, du commit servi, du chargement des assets et des parcours critiques.
