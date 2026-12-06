# Instructions du projet Cash-zone

## Vue d'ensemble

- Cash-zone est une interface React/Vite de plateforme de récompenses en français.
- Le backend cible est Supabase: authentification, tables, fonctions PostgreSQL RPC et RLS.
- Conserver une architecture simple: composants et état dans `src/App.jsx`, démarrage dans `src/main.jsx`, styles dans `src/style.css`.
- Utiliser JavaScript ES modules avec JSX. Ne pas introduire TypeScript ou un framework différent sans demande explicite.

## Exécuter et vérifier

- Installer les dépendances avec `npm install`.
- Démarrer l'application avec `npm run dev`.
- Avant de terminer une modification: exécuter au minimum `npm run build`.
- Pour vérifier l'interface, utiliser `npm run preview` après un build réussi.
- La tâche VS Code « Démarrer Cash-zone » lance `npm run dev`.
- Le dépôt dispose d'une suite de contrôles automatisés : `npm run check:ci` regroupe le build, les smoke checks UI/UX, les contrôles mail/partenaires, les tests IA, scheduler, gateway, runtime OWNER, sauvegarde et prédiction. Le workflow `.github/workflows/quality-checks.yml` ajoute notamment `npm ci`, les tests Deno, la validation des migrations/configuration Supabase, le manifeste des spécialistes et l'audit npm. Vérifier les scripts réellement présents dans `package.json` avant de lancer une commande. Ne jamais prétendre qu'un contrôle a réussi sans résultat d'exécution correspondant; distinguer test local, CI GitHub, validation physique sur chaque iPhone et déploiement.

## Frontend

- Conserver les composants fonctionnels React et les hooks de React.
- Centraliser les appels Supabase dans `src/supabase.js`; ne jamais créer ni exposer de `SUPABASE_SERVICE_ROLE_KEY`.
- Gérer explicitement le cas où Supabase n'est pas configuré avec `supabaseConfigured`.
- Les variables d'environnement publiques sont préfixées `VITE_`.
- Conserver l'interface en français et les libellés associés aux portefeuilles: `FREE`, `POKER`, `REWARD`.
- Préserver l'apparence mobile-first déjà définie dans `src/style.css`; vérifier les largeurs minimales et la navigation fixe.
- Pour les réponses RPC, vérifier à la fois `data` et `error`, puis fournir un retour utilisateur via l'état `notice` ou les états d'authentification existants.
- Éviter les appels réseau directs depuis les composants quand une fonction RPC Supabase existe déjà.

## Backend et migrations

- Les migrations Supabase sont versionnées dans `supabase/migrations/` dans l'ordre numérique.
- Ajouter les nouvelles modifications de schéma dans une nouvelle migration; ne pas modifier silencieusement une migration déjà appliquée.
- Toute opération monétaire ou de solde doit être atomique et implémentée dans une fonction PostgreSQL `security definer` lorsque nécessaire.
- Utiliser `auth.uid()` pour déterminer l'utilisateur courant.
- Ajouter ou mettre à jour les politiques RLS avec les migrations. Ne pas contourner RLS côté frontend.
- Préserver les formats numériques PostgreSQL à six décimales et les contrôles `numeric(20,6)`.
- Toute opération privilégiée doit vérifier `public.is_privileged()` ou une autorisation équivalente explicite.
- Préserver les références uniques et les mécanismes d'idempotence des transactions.

## Juridiction et poker

- Ne jamais activer automatiquement le poker réel, les paiements réels ou le KYC.
- Ne pas déduire une juridiction, supprimer les contrôles ANJ ou considérer une géolocalisation comme une autorisation.
- La France reste désactivée jusqu'à une autorisation applicable et des contrôles documentés.
- Avant toute modification du poker réel, vérifier les garde-fous dans `src/compliance.js`, `src/pokerProvider.js` et les migrations `002` et `003`.
- Le poker réel doit exiger une juridiction autorisée, une revue juridique inactive, l'âge vérifié selon les paramètres, le KYC requis vérifié et `real_money_authorized`.
- Le prestataire whitelabel reste `not_configured` tant qu'une intégration réelle n'a pas été validée.
- Faire échouer clairement une configuration invalide plutôt que fournir un chemin de démonstration qui puisse être confondu avec une exploitation réelle.

## Secrets et configuration

- Ne jamais ajouter de secrets, clés de service, mots de passe ou contenus `.env*` au dépôt.
- Utiliser `.env.example` comme modèle des variables publiques.
- Ne pas remplacer les placeholders Supabase par des valeurs de production dans les exemples ou migrations.

## Modifications de code

- Faire des changements chirurgicaux et préserver les composants, les fonctions RPC et les conventions existantes.
- Lire les migrations liées avant toute modification du schéma ou des fonctions financières.
- Mettre à jour directement la documentation lorsque les commandes, variables ou comportements changent.
- Ajouter des tests seulement si un runner est introduit ou lorsqu'ils sont nécessaires pour valider un comportement critique.
- Après une modification, vérifier le diff pour détecter les fichiers `.env`, les clés, les artefacts de build et les modifications sans rapport.
