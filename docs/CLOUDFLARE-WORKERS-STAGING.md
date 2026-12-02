# CASH ZONE — préproduction Cloudflare Workers

## But

Déployer une copie isolée du frontend sur un Worker séparé nommé `cash-zone-staging`. Cette configuration ne remplace pas le Worker existant `cash-zone`, ne change aucun DNS et ne touche pas à Supabase.

## Déclenchement

Le workflow `.github/workflows/cloudflare-workers-staging.yml` est volontairement manuel (`workflow_dispatch`). Il construit l'application, vérifie `dist/index.html` et `dist/assets`, puis déploie uniquement avec `wrangler.staging.toml`.

## Préparation requise dans GitHub

Dans le dépôt GitHub, ouvrir **Settings → Secrets and variables → Actions** et ajouter :

- Secret `CLOUDFLARE_API_TOKEN` : jeton API Cloudflare limité au compte concerné avec la permission **Workers Scripts: Edit**. Ajouter les permissions additionnelles seulement si Cloudflare les réclame explicitement.
- Variable `CLOUDFLARE_ACCOUNT_ID` : identifiant du compte Cloudflare.

Ne jamais mettre le jeton dans le dépôt, un fichier `.env`, Vite, une issue ou une conversation.

## Sécurité du compte Cloudflare

L'audit du compte a montré que l'application de l'authentification à deux facteurs au niveau du compte n'est pas imposée. Activer la 2FA sur le compte et conserver les codes de récupération hors du dépôt avant d'utiliser les déploiements.

## Déploiement

Après configuration des deux valeurs :

1. Ouvrir **Actions → CASH ZONE - Cloudflare Workers staging**.
2. Choisir **Run workflow** sur la branche de préproduction.
3. Vérifier que le build et le déploiement réussissent.
4. Tester connexion, navigation, chargement des assets, auth Supabase, mini-app Telegram et parcours mobile avant toute promotion.

Le workflow ne déploie pas le Worker de production `cash-zone`. Le Worker de staging est un frontend isolé : il utilise encore les services backend configurés par l'application. Ne pas y brancher des données ou secrets de production sans validation.

## Retour arrière

Le Worker de production `cash-zone` n'est pas modifié par ce workflow. Pour annuler une préproduction, désactiver ou supprimer uniquement le Worker `cash-zone-staging` depuis Cloudflare. Ne pas supprimer le Worker `cash-zone`.

## Limites

Ce déploiement héberge les fichiers statiques. Il ne valide pas à lui seul les Edge Functions, les règles RLS, les paiements, les commissions, le KYC ou la conformité poker. Ces services doivent être testés séparément dans un environnement isolé.
