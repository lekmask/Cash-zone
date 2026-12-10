# Addendum — audit Render du 10 décembre 2026

## Accès autorisé et périmètre

Après l'accord de l'utilisateur pour poursuivre l'audit de l'espace Render, inspection en lecture seule de l'espace `Carat's workspace` (ID technique non nécessaire à l'exploitation).

## Ressources constatées

- Un projet Render : `My project`.
- Un service web : `Cash-zone`.
- Aucun PostgreSQL Render et aucune instance Key Value Render.
- Service sur le plan Free, région Frankfurt, non suspendu.
- URL publique déclarée : https://cash-zone-gn32.onrender.com
- Branche configurée : `main`.
- Auto-déploiement sur commit activé.
- Commande de build : `npm install`.
- Commande de démarrage : `npm start`.
- Trois noms de variables configurées sont présents : `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`, `TELEGRAM_BOT_TOKEN`. Les valeurs n'ont pas été lues.

## Blocage critique : dépôt Git configuré introuvable

La configuration Render pointe vers :

`https://github.com/krs93bangbang-lab/Cash-zone`

La vérification GitHub API de ce dépôt retourne `404 Not Found`. Le dépôt de référence actuellement accessible est :

`https://github.com/lekmask/Cash-zone`

Le dépôt configuré sur Render n'est donc pas le dépôt de référence accessible dans le compte connecté. Le dernier déploiement Render déclaré `live` utilise le commit `759bd05c4d6c6741ebeeed42f87bcd1a6c758e6f`, daté du 28 novembre 2026, avec le message `Delete Public/Public.html`. Ce commit n'a pas pu être comparé à `main` du dépôt canonique : GitHub renvoie 404 pour le SHA dans le dépôt accessible.

Deux précédents déploiements Render sont en `build_failed`. L'historique d'événements récent retourné est vide. Aucune cause racine supplémentaire n'est disponible via ces métadonnées.

## Conséquence et action sûre

- Considérer le service Render comme un hébergement historique/stale, et non comme une publication fiable de la version actuelle.
- Ne pas pousser de commit et ne pas déclencher de déploiement : auto-deploy est activé et le dépôt est mal configuré.
- La correction éventuelle nécessite de remplacer la liaison Git par `lekmask/Cash-zone`, puis de valider les commandes de build/start et les variables côté Render. Cette opération peut déclencher une publication automatique ; elle doit être planifiée comme une action de configuration et de déploiement séparée, avec sauvegarde et validation explicite.
- Ne pas supprimer ce service ni ses variables ; conserver ses ressources jusqu'à la migration vérifiée.

## État de ce contrôle

Lecture seule. Aucun paramètre Render, dépôt lié, secret, variable, build, déploiement, service ou donnée n'a été modifié.
