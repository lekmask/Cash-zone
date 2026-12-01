# CASH ZONE — Carte du projet et source de vérité

Dernier audit : 2 décembre 2026  
Dépôt de référence : `lekmask/Cash-zone`  
Branche de référence : `main`

## 1. Règle principale : un seul projet CASH ZONE

| Rôle | Service | Ressource canonique | Identifiant / URL |
|---|---|---|---|
| Code source | GitHub | `lekmask/Cash-zone` | `main` |
| Base de données + Auth + Edge Functions | Supabase | `cash-zone` | `gsybqmxspsuvtypmhtwr` |
| Publication actuellement principale | GitHub Pages | site CASH ZONE | https://lekmask.github.io/Cash-zone/ |
| Prévisualisation / staging | Vercel | `cash-zone` | un seul projet Vercel, previews uniquement pour l'instant |

L'inventaire des comptes connectés montre un projet Supabase actif, un projet Vercel et un dépôt GitHub de référence. Les anciens liens Bolt partagés dans les échanges sont considérés comme historiques tant qu'ils ne sont pas explicitement réactivés et vérifiés.

Ne pas créer de second projet Supabase pour contourner une erreur de connexion. Ne pas importer le même schéma dans un autre projet. Ne pas recopier le dépôt dans un nouveau dépôt pour poursuivre les travaux.

## 2. Déploiement : distinguer production et aperçu

- GitHub Pages est la publication principale identifiée dans les réglages du dépôt et le champ homepage GitHub.
- Le workflow `.github/workflows/deploy-pages.yml` construit l'application et publie le site sur GitHub Pages après un push sur `main`.
- Le workflow `.github/workflows/vercel-preview.yml` construit l'application ; son étape de déploiement est actuellement ignorée car `VERCEL_PREVIEW_ENABLED` n'est pas activé. Il ne publie jamais en production.
- Le projet Vercel `cash-zone` est unique mais actuellement secondaire/inactif pour la publication automatique. Des previews/staging READY anciens existent sur des commits antérieurs ; le déploiement Vercel Production relevé est CANCELED. Ne pas présenter Vercel comme production.
- Plusieurs URL Vercel peuvent être des alias ou des URL de déploiement d'un même projet. Elles ne signifient pas qu'il existe plusieurs projets Vercel.

**Décision opérationnelle provisoire :** conserver GitHub Pages comme publication principale, Vercel comme prévisualisation, et Supabase comme backend unique. Toute migration vers Vercel Production devra être faite en une seule opération planifiée, après vérification des variables, des URL Auth, du domaine et des tests de connexion. Ne pas activer deux publications concurrentes comme sources officielles.

## 3. Backend Supabase unique

- Projet : `cash-zone`, région Paris `eu-west-3`.
- PostgreSQL 17.
- Les 19 migrations numérotées `001` à `019` figurent dans le dépôt et leurs 19 versions correspondantes sont présentes dans l'historique de migrations du projet audité.
- 30 tables publiques ont été recensées ; RLS est activé sur les 30.
- Les données, profils, portefeuilles et historiques existants doivent être conservés.
- Les clés `publishable` / `anon` sont publiques et peuvent être utilisées dans le navigateur avec RLS. Les clés `service_role`, `sb_secret_`, jetons Telegram et clés API privées restent côté serveur uniquement.

### Authentification

Le client React utilise `src/supabase.js`. L'application utilise Supabase Auth pour l'inscription, la connexion, la restauration de session et la récupération du mot de passe. Les routes privées et les vues OWNER sont filtrées dans `src/App.jsx`, mais les autorisations réelles doivent également être appliquées dans PostgreSQL et les Edge Functions.

Avant la recette complète, vérifier dans le Dashboard Supabase :
1. Site URL et Redirect URLs pour le domaine de production et localhost.
2. Confirmation e-mail et configuration SMTP.
3. Leaked Password Protection.
4. Le rôle OWNER du compte propriétaire, sans promotion automatique du premier compte inscrit.
5. Les politiques RLS et les fonctions SQL privilégiées.

Le fichier `supabase/config.jsonc` est une configuration locale versionnée ; il ne prouve pas à lui seul que les réglages du Dashboard distant sont identiques.

### Résultats sécurité à traiter
- Le contrôle Supabase signale que la protection contre les mots de passe compromis est désactivée : à activer dans le Dashboard.
- Le linter remonte 27 fonctions `SECURITY DEFINER` exécutables par `authenticated`. Ce signal est générique : les fonctions doivent rester accessibles uniquement si elles vérifient correctement `auth.uid()`, le rôle OWNER / privilégié et les ressources visées. Plusieurs fonctions OWNER vérifient explicitement `is_owner()`; les fonctions de quotas vérifient l'utilisateur authentifié. Ne pas révoquer en bloc les droits, car cela casserait des parcours légitimes. Une revue fonction par fonction reste nécessaire.
- Trois tables internes (`prediction_agent_usage`, `private_chat_usage`, `telegram_accounts`) ont RLS activé sans politique client. C'est cohérent avec un accès réservé aux fonctions serveur / service role ; vérifier que les clients n'ont pas besoin de les lire directement.
- Les 30 tables publiques recensées ont RLS activé.

## 4. Organisation du dépôt

| Chemin | Responsabilité |
|---|---|
| `src/App.jsx` | Interface et flux principaux de l'application |
| `src/main.jsx` | Point d'entrée React et Error Boundary |
| `src/style.css` | Styles de l'application |
| `src/supabase.js` | Client Supabase côté navigateur |
| `src/compliance.js` | Garde-fous de conformité |
| `src/pokerProvider.js` | Adaptateur poker, fournisseur réel non configuré |
| `supabase/migrations/` | Historique ordonné des changements de schéma |
| `supabase/functions/` | Logique serveur : Telegram, chat privé, pronostics |
| `docs/CAHIER-DES-CHARGES.md` | Spécification produit |
| `docs/PROJECT-MAP.md` | Cette carte et les règles de maintenance |
| `.github/workflows/` | Construction et publication |

La migration est la source d'historique du schéma. `supabase/setup.sql` est un script consolidé de préparation/réparation : ne pas le relancer sur la base de production sans analyser précisément ses effets. Ne pas exécuter deux fois des scripts d'initialisation au hasard.

## 5. État fonctionnel constaté dans la documentation du dépôt

### Présent ou préparé
- Interface React/Vite responsive.
- Authentification e-mail/mot de passe et gestion de session.
- Profils, portefeuilles et historique de transactions.
- Missions, parrainages, catalogues cadeaux et espace OWNER.
- Roue configurable côté OWNER.
- Edge Functions pour Telegram, assistant privé et pronostics.
- RLS sur toutes les tables publiques recensées.

### Non opérationnel / désactivé tant que les intégrations ne sont pas validées
- Publicité rémunérée et paiement au clic.
- Paiements et retraits réels.
- Cartes cadeaux délivrées par un fournisseur réel.
- Poker en argent réel, KYC et wallet réel.
- Fournisseur poker WhiteCasino : candidat envisagé, non configuré.
- Google / Apple : ne pas afficher comme actifs sans identifiants OAuth configurés.
- Agent OWNER autonome qui modifie le code : la file de tâches existe, mais elle n'est pas reliée à un runner serveur de modifications.

Les points de démonstration et simulations ne sont pas de l'argent et ne doivent pas être présentés comme des gains payables.

## 6. Archives, branches et anciens hébergements

Le dépôt contient trois archives ZIP (`cash-zone-complet.zip`, `cash-zone-site.zip`, `cash-zone-source.zip`). Elles peuvent contenir des versions historiques ou des copies du projet. Elles ne sont pas des applications actives. Les conserver jusqu'à comparaison de leur contenu avec `main`, puis décider séparément si elles doivent être déplacées vers une archive de sauvegarde ou supprimées.

Plusieurs branches de travail existent (owner agent, correctifs auth, CI, conformité, déploiement). Une branche n'est pas un projet séparé. Ne pas les supprimer en bloc : vérifier d'abord si leurs commits contiennent des fonctions non fusionnées. Après fusion et vérification, les branches temporaires terminées peuvent être supprimées individuellement.

Les anciennes URL Bolt et les anciennes URL de preview doivent être considérées comme historiques. Ne pas modifier leurs bases ou supprimer leurs ressources sans inventaire et preuve qu'elles ne contiennent aucune donnée à conserver.

## 7. Variables d'environnement

Variables publiques frontend :
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (préférée)
- `VITE_SUPABASE_ANON_KEY` (nom historique encore accepté par compatibilité)
- `VITE_SITE_URL`

Variables privées (serveur uniquement, selon les fonctions activées) :
- `SUPABASE_SERVICE_ROLE_KEY` ou clés secrètes Supabase équivalentes
- `TELEGRAM_BOT_TOKEN`
- `OPENAI_API_KEY`
- `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` dans le seul contexte CI qui en a besoin

Ne jamais copier une valeur privée dans `VITE_*`, un fichier commité, une capture publique ou une conversation. Les secrets doivent être renouvelés s'ils ont été partagés.

## 8. Routine de travail anti-doublon

1. Toujours partir du dépôt `lekmask/Cash-zone`, branche `main`.
2. Créer une branche de travail courte à partir de `main`.
3. Faire les changements dans ce dépôt, sans recopier l'application.
4. Tester le build et les parcours concernés.
5. Ouvrir une Pull Request vers `main`.
6. Vérifier les tests, les permissions et le diff avant fusion.
7. Fusionner une seule fois ; supprimer la branche temporaire seulement après vérification.
8. Ne pas créer un projet Supabase ou Vercel supplémentaire pour un environnement de test : utiliser les previews du projet existant, sauf décision d'architecture documentée.
9. Ne jamais lancer une migration destructive ou modifier des soldes/utilisateurs sans sauvegarde et validation explicite.

## 9. État du dernier changement

La Pull Request #12 relative à la restauration de session et à la protection des routes Supabase a été fusionnée dans `main`. Le build GitHub Actions déclenché après fusion a réussi. La dernière modification documentaire a également déclenché une nouvelle compilation ; le build GitHub Pages a réussi et la publication était en cours au moment du dernier contrôle. Le workflow Vercel a réussi son build mais a ignoré son étape de déploiement car le mode preview n'est pas activé. Cela confirme la compilation, pas encore la recette réelle de l'inscription, connexion, récupération de mot de passe et contrôle des accès OWNER sur le site publié.
