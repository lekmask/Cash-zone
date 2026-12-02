# CASH ZONE — préproduction Cloudflare Workers

## But

Déployer une copie isolée du frontend sur un Worker séparé nommé `cash-zone-staging`. Cette configuration ne remplace pas le Worker existant `cash-zone`, ne change aucun DNS et ne touche pas à Supabase.

## Déclenchement

Le workflow `.github/workflows/cloudflare-workers-staging.yml` :
- construit et vérifie l'application sur les pull requests et les pushes concernés ;
- déploie uniquement sur déclenchement manuel (`workflow_dispatch`), après succès du build ;
- utilise l'environnement GitHub Actions `cash-zone-staging`.

Le compte Cloudflare est défini dans `wrangler.staging.toml` (identifiant non secret). Le seul secret GitHub nécessaire au déploiement est `CLOUDFLARE_API_TOKEN`.

## Préparation requise dans GitHub

Dans le dépôt GitHub, ouvrir **Settings → Environments → cash-zone-staging → Environment secrets** et ajouter :

- Nom : `CLOUDFLARE_API_TOKEN`
- Valeur : le jeton API Cloudflare décrit ci-dessous.

Le workflow référence cet environnement : le jeton doit être un secret d'environnement, pas un secret global de dépôt. Ne jamais mettre le jeton dans le dépôt, un fichier `.env`, Vite, une issue ou une conversation.

## Création du jeton Cloudflare

Dans Cloudflare, ouvrir **Manage Account → API Tokens → Create Token**.

Créer un jeton personnalisé limité au compte CASH ZONE et aux permissions nécessaires au déploiement des scripts Workers (au minimum **Workers Scripts: Edit** si ce périmètre est proposé). Ne pas ajouter les permissions Secrets Store : le Worker staging actuel sert uniquement les fichiers statiques et n'utilise aucun secret d'exécution. Ne pas utiliser un jeton global de compte.

Copier le jeton lors de sa création et le coller directement dans le secret d'environnement GitHub. Cloudflare ne l'affiche qu'une seule fois. Ne pas le transmettre par message.

Après le premier déploiement, réduire encore la portée du jeton au Worker staging si Cloudflare propose cette restriction, puis le faire tourner dans GitHub.

## Sécurité du compte Cloudflare

Activer la 2FA sur le compte Cloudflare et conserver les codes de récupération hors du dépôt avant d'utiliser les déploiements.

## Déploiement

Après configuration du secret :

1. Ouvrir **Actions → CASH ZONE - Cloudflare Workers staging**.
2. Choisir **Run workflow** sur la branche de préproduction.
3. Vérifier que le build et le déploiement réussissent.
4. Tester connexion, navigation, chargement des assets, auth Supabase, mini-app Telegram et parcours mobile.

Le workflow ne déploie pas le Worker de production `cash-zone`. Le Worker de staging est un frontend isolé : il utilise encore les services backend configurés par l'application. Ne pas y brancher des données ou secrets de production sans validation.

## Intégration Cloudflare Git existante

Une vérification automatique du dépôt a montré que l'intégration Git Cloudflare liée au Worker existant `cash-zone` a tenté un build de prévisualisation sur cette PR, avec le résultat **Failed / Not deployed**. Aucun déploiement n'a été effectué. Avant de fusionner, vérifier dans Cloudflare Builds que les pull requests de cette branche ne ciblent pas le Worker de production. Désactiver ou corriger cette intégration native si elle tente de construire/déployer le Worker `cash-zone` depuis une branche de préproduction.

Ne pas utiliser le bouton de déploiement de l'intégration native tant que sa cible n'est pas confirmée comme `cash-zone-staging`.

## Retour arrière

Le Worker de production `cash-zone` n'est pas modifié par le workflow manuel. Pour annuler une préproduction, désactiver ou supprimer uniquement le Worker `cash-zone-staging` depuis Cloudflare. Ne pas supprimer le Worker `cash-zone`.

## Limites

Ce déploiement héberge les fichiers statiques. Il ne valide pas à lui seul les Edge Functions, les règles RLS, les paiements, les commissions, le KYC ou la conformité poker. Ces services doivent être testés séparément dans un environnement Supabase de préproduction distinct.
