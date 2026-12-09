# CASH ZONE — Contrôle de mise en production Telegram

Ce document décrit le déploiement contrôlé de la PR #23. Il ne lance aucun déploiement et ne modifie aucune donnée.

## Décision OWNER — double bot (9 décembre 2026)

**Validation enregistrée : les deux bots restent officiels CASH ZONE, avec des rôles distincts.**

| Bot | Rôle décidé | Comportement attendu |
|---|---|---|
| @Agent_cashbot | Bot principal | Point d'entrée par défaut pour les nouveaux utilisateurs et la Mini App |
| @Czfr65bot | Bot de compatibilité / continuité | Préserver l'accès des utilisateurs, liens et parcours existants pendant la transition |

Les deux bots doivent ouvrir la même application et rattacher un même identifiant Telegram à un seul compte CASH ZONE. Ne pas créer de portefeuille ou de compte distinct selon le bot.

**État technique :** le routage multi-bot est préparé sur `integration/cash-zone-finalisation` avec une allowlist de `botId`, un token serveur propre à chaque bot et une validation HMAC indépendante. La branche n'est pas fusionnée ni déployée ; le support multi-bot n'est donc pas opérationnel en production. L'URL startapp et le nom du bot ne suffisent pas à identifier cryptographiquement le bot émetteur.

Avant de déclarer les deux bots opérationnels, prévoir un routage serveur explicite (bot ID/alias autorisé → secret serveur dédié), une validation HMAC avec le token correspondant, un refus des bots inconnus, et une gestion de transition sans création de doublons. Les tokens restent exclusivement dans les secrets serveur. Aucun secret n'a été lu, copié, créé ou modifié pour cette décision.

## État connu avant release

- Branche de correction : `fix/telegram-and-config-stability-2026-12-02`
- Pull request : https://github.com/lekmask/Cash-zone/pull/23
- Edge Function `telegram-auth` actuellement en production : version 1
- Le code de la PR ajoute la récupération du `start_param` Telegram signé et le transfert du code de parrainage à la création du profil.
- La création du profil et des portefeuilles est assurée par le trigger existant `auth.users.on_auth_user_created` / `public.handle_new_user()`. La fonction lit `raw_user_meta_data.referral_code`.
- Aucun changement de schéma SQL n'est nécessaire pour cette correction.

## Pré-requis bloquants

1. Confirmer l'URL HTTPS publique réellement publiée et accessible depuis un navigateur externe. URL de publication actuellement documentée : `https://lekmask.github.io/Cash-zone/`.
2. Dans BotFather, inventorier séparément @Agent_cashbot et @Czfr65bot : vérifier leur identité, propriétaire, menu/bouton Mini App, URL HTTPS et droits. Le bot principal @Agent_cashbot doit être l'entrée par défaut ; @Czfr65bot doit rester compatible avec les liens existants. Ne modifier BotFather qu'après revue OWNER dédiée.
2 bis. Ne pas basculer les utilisateurs ni annoncer le support double bot tant que le routage multi-token côté serveur n'est pas implémenté et testé.
3. Dans Supabase Dashboard > Edge Functions > Secrets, vérifier uniquement la présence/configuration des secrets nécessaires, sans afficher ni copier leur valeur. Le secret actuel TELEGRAM_BOT_TOKEN ne prouve la prise en charge que d'un seul bot. Après conception et validation du routage multi-bot, prévoir un secret serveur distinct par bot autorisé. Ne jamais copier un token dans GitHub, le navigateur ou une conversation. Ne pas remplacer les secrets système Supabase.
4. Confirmer que les URL d'authentification Supabase autorisées incluent l'URL de l'application et son chemin `/Cash-zone/`.
5. Vérifier que la configuration publique du build contient `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` (ou l'ancien nom `VITE_SUPABASE_ANON_KEY`). Ne jamais utiliser une clé `service_role` dans le navigateur.

## Ordre de release recommandé

1. Relire la PR #23 et vérifier que les checks GitHub du commit courant sont tous verts.
2. Fusionner la PR dans `main` après validation explicite du propriétaire.
3. Déployer la version de l'Edge Function `telegram-auth` issue de `main`, avec `verify_jwt=false` (la fonction vérifie elle-même la signature Telegram et doit accepter l'appel initial sans session).
4. Publier le frontend depuis `main` sur l'hébergement HTTPS retenu.
5. Contrôler immédiatement les smoke tests ci-dessous. En cas d'échec, arrêter les tests et revenir au commit / à la version de fonction précédente.

## Smoke tests obligatoires après déploiement

- Ouvrir @Agent_cashbot depuis Telegram iOS : la Mini App s'affiche, appelle ready() et expand(), sans écran noir.
- Refaire le test sur Telegram Android.
- Refaire les mêmes tests depuis @Czfr65bot sur iOS et Android.
- Vérifier que les deux bots ouvrent la même application et réutilisent le même compte CASH ZONE, sans compte ni portefeuille dupliqué.
- Vérifier qu'un initData signé par le bot A est refusé si présenté comme provenant du bot B, et inversement ; les tokens ne doivent jamais apparaître dans les tests, logs ou artefacts.
- Première connexion : la requête `telegram-auth` reçoit un `initData` valide, crée une session Supabase, puis le profil et les trois portefeuilles sont présents.
- Relancer la Mini App : la session existante est réutilisée sans créer un second compte.
- Bouton Retour : ferme d'abord le formulaire de connexion, puis revient à l'accueil depuis une page secondaire.
- Lien de parrainage : ouvrir séparément `https://t.me/Agent_cashbot?startapp=ref_CODE` puis `https://t.me/Czfr65bot?startapp=ref_CODE` avec des codes de test valides ; vérifier uniquement sur des comptes de test que `profiles.referred_by` est renseigné et qu'aucun doublon de compte n'est créé.
- Sécurité : un `initData` falsifié ou expiré doit être refusé (401) ; une requête sans configuration serveur doit échouer sans exposer de secret.
- Vérifier les logs Edge Function sans afficher de token, d'initData complet, de données personnelles ou de session.

## Protection des données et limites

- Ne lancer aucune migration SQL pour cette correction.
- Ne pas modifier les soldes, transactions, comptes, rôles, retraits ou portefeuilles existants.
- Ne pas tester le parrainage sur un vrai compte client ; utiliser deux comptes de test.
- Ne pas activer Offerwall.GG dans cette release.
- Ne pas considérer les checks de build comme une validation de connexion réelle : le test dans Telegram iOS/Android reste obligatoire.
- Les deux identités de bot doivent être contrôlées séparément dans BotFather ; aucune bascule ou rotation de token n'est incluse dans cette checklist sans autorisation explicite.
- Le Worker Cloudflare doit être testé séparément du build GitHub Pages : chargement des assets, navigation SPA, session Supabase, iPhone et ouverture depuis Telegram.
