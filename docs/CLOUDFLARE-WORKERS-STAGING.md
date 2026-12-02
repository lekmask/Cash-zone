# CASH ZONE — préproduction Cloudflare Workers

## But

Déployer une copie isolée du frontend sur un Worker séparé nommé `cash-zone-staging`. Cette configuration ne remplace pas le Worker existant `cash-zone`, ne change aucun DNS et ne touche pas à Supabase.

## Déclenchement

Le workflow `.github/workflows/cloudflare-workers-staging.yml` :
- construit et vérifie l'application sur les pull requests et les pushes concernés ;
- déploie uniquement sur déclenchement manuel (`workflow_dispatch`), après succès du build.

Le compte Cloudflare est défini dans `wrangler.staging.toml` (identifiant non secret). Le seul secret GitHub nécessaire est `CLOUDFLARE_API_TOKEN`.

## Préparation requise dans GitHub

Dans le dépôt GitHub, ouvrir **Settings → Secrets and variables → Actions → New repository secret** et ajouter :

- Nom : `CLOUDFLARE_API_TOKEN`
- Valeur : le jeton API Cloudflare décrit ci-dessous.

Ne jamais mettre le jeton dans le dépôt, un fichier `.env`, Vite, une issue ou une conversation.

## Création du jeton Cloudflare

Dans Cloudflare, ouvrir **Manage Account → API Tokens → Create Token**.

Choisir le modèle officiel **Edit Cloudflare Workers**, puis limiter les ressources au seul compte CASH ZONE. Ce modèle est plus large que le strict droit de déploiement d'un Worker déjà existant, mais le premier déploiement doit créer `cash-zone-staging`. Une fois le Worker créé, remplacer ce jeton par un jeton limité au rôle **Editor** sur le seul Worker `cash-zone-staging`, si l'interface Cloudflare permet cette portée pour le jeton.

Copier le jeton lors de sa création et le coller directement dans le formulaire GitHub Secret. Cloudflare ne l'affiche qu'une seule fois. Ne pas le transmettre par message.

## Sécurité du compte Cloudflare

L'audit du compte a montré que l'authentification à deux facteurs n'est pas imposée au niveau du compte. Activer la 2FA sur le compte Cloudflare et conserver les codes de récupération hors du dépôt avant d'utiliser les déploiements.

## Déploiement

Après configuration du secret :

1. Ouvrir **Actions → CASH ZONE - Cloudflare Workers staging**.
2. Choisir **Run workflow** sur la branche de préproduction.
3. Vérifier que le build et le déploiement réussissent.
4. Tester connexion, navigation, chargement des assets, auth Supabase, mini-app Telegram et parcours mobile avant toute promotion.

Le workflow ne déploie pas le Worker de production `cash-zone`. Le Worker de staging est un frontend isolé : il utilise encore les services backend configurés par l'application. Ne pas y brancher des données ou secrets de production sans validation.

## Retour arrière

Le Worker de production `cash-zone` n'est pas modifié par ce workflow. Pour annuler une préproduction, désactiver ou supprimer uniquement le Worker `cash-zone-staging` depuis Cloudflare. Ne pas supprimer le Worker `cash-zone`.

## Limites

Ce déploiement héberge les fichiers statiques. Il ne valide pas à lui seul les Edge Functions, les règles RLS, les paiements, les commissions, le KYC ou la conformité poker. Ces services doivent être testés séparément dans un environnement isolé.
