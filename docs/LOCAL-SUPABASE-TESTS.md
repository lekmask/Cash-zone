# Tests locaux Supabase — CASH ZONE

## Objectif

Tester les migrations sur une base PostgreSQL jetable, sans créer de branche Supabase hébergée et sans toucher au projet de production.

## Prérequis

- Docker Desktop (ou moteur Docker compatible) démarré.
- Node.js 20.19+ et npm.
- Supabase CLI installé.

## Démarrer l'environnement local

Depuis la racine du dépôt :

```bash
npm ci
supabase --version
supabase start
supabase db reset --local
npm run build
```

`supabase db reset --local` détruit et reconstruit uniquement la base locale Docker à partir des migrations suivies dans `supabase/migrations/`, puis exécute `supabase/seed.sql`.

L'URL locale de l'API est `http://127.0.0.1:54321`; Supabase Studio local est disponible sur `http://127.0.0.1:54323`. Les identifiants locaux affichés par `supabase start` sont réservés au développement.

Pour arrêter les services :

```bash
supabase stop --no-backup
```

## Vérification automatique gratuite

Le workflow `.github/workflows/supabase-local.yml` démarre une stack Supabase jetable sur un runner GitHub, reconstruit la base depuis toutes les migrations, puis arrête les conteneurs. Il s'exécute sur les pull requests vers `main` qui touchent Supabase et sur la branche de préproduction.

Aucun secret Supabase de production, aucune connexion à la base hébergée et aucun jeu de données utilisateur ne sont nécessaires à ces tests.

## Limites et sécurité

- Cette stack locale/CI ne valide pas les secrets hébergés, les intégrations OAuth réelles, les webhooks du fournisseur AYET ni l'authentification Telegram en conditions réelles.
- Les tests locaux ne constituent pas une sauvegarde et ne sont pas un environnement de production.
- Ne lancez pas `supabase db push`, `npm run supabase:push` ou `supabase functions deploy` contre le projet de production dans le cadre de ces tests.
- Les changements de schéma destinés à la production doivent d'abord être comparés à l'historique distant, revus et validés.
