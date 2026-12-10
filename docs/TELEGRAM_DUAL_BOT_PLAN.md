# CASH ZONE — Plan de compatibilité des deux bots Telegram

Date de décision OWNER : 10 décembre 2026  
Bots retenus : `@Agent_cashbot` et `@Czfr65bot`  
Dépôt canonique : `lekmask/Cash-zone`

## Décision validée

Les deux bots sont officiels pour CASH ZONE. Ils doivent ouvrir la même Mini App et conduire vers le même backend Supabase. Ils ne doivent jamais créer des portefeuilles, soldes, profils métier ou règles de récompense distincts.

## Architecture cible

- Une seule application web et une seule URL HTTPS canonique de Mini App.
- Deux bots Telegram indépendants, chacun avec son propre jeton BotFather.
- Une authentification serveur qui reconnaît explicitement les deux identités de bot.
- Un seul identifiant utilisateur Telegram et une seule identité CASH ZONE par personne, même si cette personne ouvre l'application depuis les deux bots.
- Les paramètres de démarrage et codes de parrainage sont conservés et validés côté serveur.
- Les callbacks, commandes et notifications de chaque bot doivent être idempotents et isolés par identifiant de bot.

## Contrôle de sécurité requis avant toute modification du code d'authentification

Le code actuel documente `TELEGRAM_BOT_TOKEN` comme secret unique pour `telegram-auth`. Il ne faut pas simplement ajouter un second lien `t.me` : la vérification HMAC de Telegram dépend du jeton du bot qui a signé `initData`.

La correction technique doit donc :

1. Ajouter deux secrets serveur distincts, par exemple `TELEGRAM_BOT_TOKEN_AGENT` et `TELEGRAM_BOT_TOKEN_CZFR65`. Ne jamais les exposer dans Vite, le navigateur, GitHub ou les logs.
2. Déterminer le bot signataire en testant la signature `initData` avec les deux secrets côté serveur, sans renvoyer les jetons ni les signatures dans les réponses ou logs.
3. Vérifier la fraîcheur de `auth_date`, la signature HMAC, l'identité utilisateur et les paramètres de démarrage de la même façon pour les deux bots.
4. Retourner un identifiant de bot interne non secret pour l'observabilité et le support, sans en faire un rôle ou une autorisation.
5. Conserver un seul compte par identifiant Telegram. Une connexion depuis l'autre bot doit retrouver le compte existant, pas créer un doublon.
6. Refuser proprement la connexion si aucune des deux signatures ne correspond. Ne jamais accepter `initData` non signé ou une identité transmise par le client seul.
7. Prévoir des tests unitaires avec deux jeux de jetons fictifs, des signatures valides et invalides, une donnée expirée, un mauvais bot, un utilisateur déjà lié et un code de parrainage.
8. Ne pas changer les webhooks, commandes BotFather ou secrets de production dans cette PR.

## Configuration BotFather — opération manuelle ultérieure

Pour chacun des deux bots :

- Vérifier le propriétaire du bot dans BotFather et le nom exact.
- Configurer le même domaine HTTPS et la même URL de Mini App.
- Configurer le bouton de menu et, si retenu, la Main Mini App.
- Vérifier les commandes, la description, l'image et le message d'accueil.
- Tester le lancement depuis iOS et Android, puis le retour vers le bot.
- Vérifier les deep links `startapp` et les codes de parrainage.
- Confirmer que les deux bots disposent de leurs propres webhooks et que les événements ne sont pas traités deux fois.

Les réglages BotFather et les secrets nécessitent un accès OWNER/BotFather ; ils ne sont pas modifiés par cette PR.

## Matrice de recette

| Test | @Agent_cashbot | @Czfr65bot |
|---|---:|---:|
| Ouvrir la Mini App HTTPS | À tester | À tester |
| Authentifier `initData` côté serveur | À tester | À tester |
| Créer/retrouver un compte unique | À tester | À tester |
| Conserver le code de parrainage | À tester | À tester |
| Accéder au même profil et portefeuille | À tester | À tester |
| Rejeter une signature invalide/expirée | À tester | À tester |
| iOS / Android | À tester | À tester |
| Menu et Main Mini App BotFather | À vérifier | À vérifier |

## Critères d'acceptation

- Les deux bots ouvrent la même application.
- Un même utilisateur Telegram conserve un compte et des portefeuilles uniques.
- Les deux jetons restent uniquement dans les secrets serveur.
- Les tests de signature et d'expiration passent pour les deux bots.
- Aucun changement de solde, rôle, transaction, schéma ou donnée utilisateur.
- Aucun déploiement de fonction ni modification BotFather dans cette PR.

## Hors périmètre de cette préparation

- Déploiement Supabase Edge Functions.
- Modification de secrets de production.
- Changement de webhook ou de configuration BotFather.
- Migration de base de données.
- Déploiement Cloudflare, Vercel ou GitHub Pages.

Cette documentation prépare l'implémentation et la recette. Elle ne prétend pas que les deux bots sont déjà configurés ou actifs.
