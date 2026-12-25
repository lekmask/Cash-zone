# CASH ZONE — Décision OWNER : deux bots Telegram

Date de confirmation : 10 décembre 2026  
Décision : prendre en charge **les deux bots** :
- `@Agent_cashbot` — accès Mini App CASH ZONE.
- `@Czfr65bot` — accès Mini App CASH ZONE et compatibilité des liens existants.

@Agent_cashbot est le bot principal pour les nouveaux accès ; @Czfr65bot reste le bot secondaire de continuité et de compatibilité. Les deux sont des portes d'entrée vers la même application, le même compte et les mêmes portefeuilles.

## Architecture retenue

- Une seule application CASH ZONE et une seule base Supabase.
- Les deux bots ouvrent le même frontend HTTPS.
- Le frontend transmet un identifiant public strict : `agent_cashbot` ou `czfr65bot`.
- Chaque requête `initData` est vérifiée côté serveur avec le token propre au bot qui l'a signée.
- Les tokens sont stockés uniquement dans les secrets Supabase Edge Functions ; ils ne sont jamais exposés au navigateur, à l'URL, au dépôt ou aux journaux.
- Le même identifiant Telegram utilisateur est utilisé pour retrouver le même compte CASH ZONE quel que soit le bot. Aucun second profil ou portefeuille n'est créé pour le même compte Telegram.
- Les liens de parrainage renvoient vers le bot qui a ouvert la Mini App.
- Le bot historique `@Czfr65bot` reste le défaut de compatibilité tant que les URLs BotFather des deux bots ne sont pas configurées et testées.

## Routage Mini App

Dans BotFather, chaque bot doit ouvrir la même URL HTTPS publiée. Ajouter `?botId=agent_cashbot` à l'URL configurée pour `@Agent_cashbot`. Conserver l'URL historique de `@Czfr65bot`, qui utilise le défaut `czfr65bot`.

Le paramètre `botId` est un sélecteur public, pas une preuve d'identité. Le serveur refuse les identifiants inconnus et valide la signature HMAC de `initData` avec le token sélectionné. Une valeur modifiée ou un mauvais bot doit échouer à la validation.

## Secrets serveur requis — à configurer séparément plus tard

- `TELEGRAM_BOT_TOKEN_AGENT_CASHBOT`
- `TELEGRAM_BOT_TOKEN_CZFR65BOT`
- `TELEGRAM_BOT_TOKEN` : fallback transitoire réservé à `czfr65bot`.

Les valeurs ne doivent être saisies que directement dans le coffre de secrets Supabase par OWNER. Ne pas les envoyer dans une conversation, un ticket ou un commit.

## Recette bloquante avant activation

1. Confirmer dans BotFather que les deux usernames appartiennent bien à OWNER.
2. Vérifier la présence des deux secrets par leur seule présence, sans lire ni afficher leurs valeurs.
3. Configurer les deux URLs Mini App HTTPS, avec le paramètre `botId` uniquement pour `@Agent_cashbot`.
4. Tester chaque bot avec un compte Telegram de test et vérifier que le serveur accepte uniquement le token correspondant.
5. Tester un même compte Telegram via les deux bots : le `user_id` Supabase et les portefeuilles doivent rester identiques.
6. Tester initData falsifiée, expirée, et signée par l'autre bot : refus attendu.
7. Vérifier les liens de parrainage, iOS et Android.
8. Vérifier que les logs ne contiennent ni token, ni initData complète, ni session.

## État de cette préparation

- Code proposé sur branche isolée ; non fusionné.
- Aucun secret, webhook ou paramètre BotFather modifié.
- Aucune fonction Supabase déployée.
- Aucune donnée utilisateur, aucun rôle, portefeuille ou solde modifié.
- Aucune publication Cloudflare ou GitHub Pages effectuée.
- La liaison Telegram de l'interface OWNER reste à auditer séparément ; le garde-fou serveur OWNER/AAL2 doit être conservé.
