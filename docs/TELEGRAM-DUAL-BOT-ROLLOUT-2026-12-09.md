# CASH ZONE — Routage Telegram à deux bots

Date : 9 décembre 2026  
Statut : code préparé sur branche isolée ; non déployé ; secrets non modifiés.

## Répartition proposée — validation OWNER encore requise

- Proposition de routage : `@Agent_cashbot` comme bot principal pour les nouveaux accès Mini App.
- Proposition de continuité : `@Czfr65bot` comme bot de compatibilité pour les utilisateurs et liens existants.
- Le besoin d'utiliser les deux bots est confirmé ; l'attribution principale/compatibilité doit encore être confirmée explicitement par OWNER avant toute configuration BotFather ou activation.
- Les deux bots ouvrent la même application, réutilisent la même identité CASH ZONE et le même portefeuille utilisateur.
- Aucun portefeuille, compte ou profil distinct ne doit être créé par bot.

## Routage côté application

La Mini App envoie un identifiant public de bot (`botId`) dans la requête d'authentification :

- URL Mini App de `@Agent_cashbot` : ajouter `?botId=agent_cashbot` à l'URL configurée dans BotFather.
- URL Mini App de `@Czfr65bot` : conserver l'URL historique sans paramètre ; le client utilise `czfr65bot` par défaut.
- Les liens de parrainage Telegram sont générés vers le bot qui a ouvert la Mini App.

Le paramètre `botId` n'est pas un secret ni une preuve d'identité. Le serveur n'accepte qu'une liste fixe d'identifiants et vérifie toujours la signature HMAC de `initData` avec le token propre au bot sélectionné. Les fonctions `telegram-auth` et `link-owner-telegram` utilisent le même résolveur de token ; la liaison OWNER conserve ses contrôles de session vérifiée, rôle OWNER et AAL2. Un identifiant inconnu est refusé.

## Secrets serveur requis (à configurer plus tard)

Dans Supabase Dashboard > Edge Functions > Secrets du projet CASH ZONE :

| Nom | Rôle |
|---|---|
| `TELEGRAM_BOT_TOKEN_AGENT_CASHBOT` | Token du bot `@Agent_cashbot` |
| `TELEGRAM_BOT_TOKEN_CZFR65BOT` | Token du bot `@Czfr65bot` |
| `TELEGRAM_BOT_TOKEN` | Compatibilité temporaire : fallback uniquement pour `czfr65bot` |

Le code ne lit jamais les tokens depuis le navigateur, les paramètres d'URL ou Git. Les tokens ne doivent pas être envoyés dans une conversation, un commit, un journal ou un ticket. La valeur de chaque token doit être saisie directement dans le coffre de secrets par le propriétaire.

Le bot principal ne retombe jamais sur le token historique : si `TELEGRAM_BOT_TOKEN_AGENT_CASHBOT` manque, l'authentification du bot principal répond avec une erreur de configuration (503). Pour `czfr65bot`, le token dédié est prioritaire ; le token historique est conservé comme fallback de transition.

## Écart d'intégration OWNER à résoudre

Une recherche du code frontend dans `src/App.jsx` et `src/OwnerStudio.jsx` n'a pas trouvé d'appel à `link-owner-telegram`. L'Edge Function est préparée et contrôlée côté serveur, mais son parcours depuis l'interface OWNER n'est pas démontré. Avant activation, identifier le composant de liaison prévu, ajouter l'appel frontend avec session OWNER et AAL2, puis tester le refus d'un utilisateur non-OWNER. Ne pas considérer la liaison OWNER comme terminée sur la seule base du déploiement de la fonction.

## Tests automatisés ajoutés

- Routage historique vers `czfr65bot`.
- Priorité du token dédié `czfr65bot`.
- Refus de fallback historique pour `agent_cashbot`.
- Refus des identifiants de bot inconnus ou de type invalide.
- Réponse de configuration manquante si aucun token n'est disponible.
- Exécution du test de routage dans le workflow GitHub Actions de qualité.
- Type-check des fonctions d'authentification et de liaison OWNER avec le résolveur partagé.

## Contrôles de recette avant toute activation

1. Confirmer avec OWNER l'attribution principale/compatibilité des deux bots.
2. Vérifier les deux tokens directement dans BotFather et les secrets Supabase, sans les afficher.
3. Configurer l'URL Mini App de chaque bot dans BotFather ; seul le bot principal reçoit le paramètre `botId=agent_cashbot`.
4. Intégrer et tester le parcours frontend de liaison OWNER ou documenter explicitement pourquoi il n'est pas nécessaire.
5. Déployer les fonctions `telegram-auth` et `link-owner-telegram` uniquement après fusion OWNER explicite et vérification CI.
6. Tester avec deux comptes de test Telegram et vérifier qu'un même compte Telegram retrouve toujours le même `user_id` et les mêmes portefeuilles.
7. Tester des `initData` valides, expirées, falsifiées et signées par le mauvais bot ; les trois derniers cas doivent être refusés.
8. Tester le parrainage, le retour arrière, iOS et Android.
9. Vérifier les journaux sans y exposer token, initData complète, email, session ou données personnelles.

## Garde-fous

- Aucun secret n'a été lu, créé, modifié ou déployé pendant cette préparation.
- Aucun réglage BotFather n'a été modifié.
- Aucun compte, portefeuille, solde, retrait ou enregistrement de production n'a été modifié.
- Aucun déploiement Supabase ou frontend n'a été effectué.
- Cette PR ne vaut pas validation de BotFather ni preuve que les deux tokens sont disponibles.
