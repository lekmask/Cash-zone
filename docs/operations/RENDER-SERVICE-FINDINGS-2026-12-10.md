# Constat Render — 10 décembre 2026

## Périmètre

Inspection en lecture seule de l'espace Render `Carat's workspace`, autorisé par le propriétaire dans la conversation. Aucun changement de service, variable, branche, secret, configuration ou déploiement n'a été effectué.

## Service

- Service : `Cash-zone` (`srv-dc5i0u56e07s73ars7i0`)
- Workspace : `Carat's workspace`
- Type : web service Node, région Frankfurt, plan Free
- URL : https://cash-zone-gn32.onrender.com
- Dépôt configuré : `https://github.com/krs93bangbang-lab/Cash-zone`
- Branche : `main`
- Auto-deploy : activé sur chaque commit
- Build command : `npm install`
- Start command : `npm start`
- Le dernier déploiement marqué live référence le commit `759bd05c4d6c6741ebeeed42f87bcd1a6c758e6f` (« Delete Public/Public.html »), daté du 28 novembre.

## Incident runtime confirmé

Les logs applicatifs du 10 décembre montrent que le processus démarre :

```text
> cash-zone@1.0.0 start
> node server.js
CASH ZONE lancé sur le port 10000
```

Mais les requêtes suivantes produisent de façon répétée :

```text
Error: ENOENT: no such file or directory, stat '/opt/render/project/src/public/index.html'
```

Le statut Render `live` ne signifie donc pas que le parcours HTTP de l'application est sain. Le serveur tente de servir un fichier d'entrée absent à cet emplacement. Ce défaut peut expliquer une page blanche / une erreur côté utilisateur.

## Écart de source Git

Le service Render pointe vers `krs93bangbang-lab/Cash-zone`, tandis que le dépôt de référence actuellement accessible et utilisé pour le travail est `lekmask/Cash-zone`.

L'API GitHub utilisée dans cet audit renvoie 404 pour le dépôt configuré par Render ; son contenu et sa branche actuelle ne sont donc pas inspectables avec l'accès GitHub présent. Ne pas supposer qu'il s'agit d'un miroir synchronisé.

## Variables

Seuls les noms ont été consultés : `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`, `TELEGRAM_BOT_TOKEN`. Aucune valeur n'a été lue. Ne pas afficher ni copier les secrets.

## Recommandation — préparer, ne pas appliquer

1. Ne pas pousser vers le dépôt Render actuel : auto-deploy est actif et cela pourrait lancer un déploiement automatique sur un code non audité.
2. Obtenir un accès explicite au dépôt `krs93bangbang-lab/Cash-zone` ou confirmer qu'il s'agit d'un ancien dépôt à abandonner.
3. Comparer les arborescences, `package.json`, `server.js`, les chemins de build et le contenu du répertoire public avec `lekmask/Cash-zone`.
4. Préparer un correctif qui sert le véritable build frontend (ou adapte le chemin du fichier d'entrée) et ajouter un test HTTP de santé / route racine.
5. Tester sur une branche et un environnement de préproduction distincts. Vérifier la commande de build avant de modifier le service Render.
6. Ne changer le dépôt lié, les commandes, les variables ou le déploiement qu'après revue et approbation explicite.

## État final

Aucun déploiement, aucune modification, aucune lecture de valeur secrète et aucune modification de données n'ont été effectués.
