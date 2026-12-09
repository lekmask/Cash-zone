# CASH ZONE — Contrôle de mise en production Telegram

Dernière actualisation : 9 décembre 2026.

Ce document est un contrôle de release. La PR de préparation multi-bot #387 est en brouillon. Son CI est vert, mais elle n'est ni fusionnée ni déployée. La documentation ne vaut pas configuration réelle de BotFather ni présence des secrets serveur.

## État connu

- `@Agent_cashbot` : bot principal prévu pour les nouveaux accès Mini App.
- `@Czfr65bot` : bot de compatibilité et de continuité pour les utilisateurs et liens existants.
- Les deux bots doivent ouvrir la même application, réutiliser le même compte CASH ZONE et le même portefeuille.
- La fonction de production ne prend actuellement en charge que le token historique `TELEGRAM_BOT_TOKEN`.
- Le routage multi-bot est préparé sur la branche `fix/telegram-dual-bot-auth-2026-12-09`, PR #387.
- Plan technique : [TELEGRAM-DUAL-BOT-ROLLOUT-2026-12-09.md](./TELEGRAM-DUAL-BOT-ROLLOUT-2026-12-09.md).

## Pré-requis bloquants avant release

1. Vérifier dans BotFather que les deux bots sont bien contrôlés par OWNER et que leurs usernames sont exacts.
2. Confirmer l'URL HTTPS publique publiée et accessible depuis l'extérieur. URL de secours documentée : `https://lekmask.github.io/Cash-zone/`.
3. Configurer l'URL Mini App de `@Czfr65bot` avec l'URL historique, sans paramètre bot ; le client utilise `czfr65bot` par défaut.
4. Configurer l'URL Mini App de `@Agent_cashbot` avec le paramètre public `?botId=agent_cashbot`.
5. Après fusion OWNER explicite et seulement au moment de la release, configurer dans Supabase Edge Functions → Secrets du projet `gsybqmxspsuvtypmhtwr` :
   - `TELEGRAM_BOT_TOKEN_AGENT_CASHBOT`
   - `TELEGRAM_BOT_TOKEN_CZFR65BOT`
   - conserver temporairement `TELEGRAM_BOT_TOKEN` comme fallback de compatibilité `czfr65bot`.
6. Ne jamais copier les tokens dans GitHub, le navigateur, une conversation ou les journaux. Ne pas remplacer les secrets système Supabase.
7. Confirmer que les URL d'authentification Supabase autorisées incluent l'URL de l'application et son chemin `/Cash-zone/`.
8. Vérifier que le build contient `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` (ou l'ancien nom `VITE_SUPABASE_ANON_KEY`). Ne jamais placer une clé `service_role` dans le navigateur.

## Ordre de release recommandé

1. Relire la PR #387, vérifier tous les checks GitHub du commit courant et obtenir l'approbation OWNER.
2. Fusionner uniquement après cette approbation explicite.
3. Déployer les Edge Functions `telegram-auth` et `link-owner-telegram` depuis `main`, avec `verify_jwt=false` uniquement parce qu'elles valident elles-mêmes les preuves d'identité : HMAC Telegram pour l'authentification ; session Supabase vérifiée + rôle OWNER + AAL2 + HMAC Telegram pour la liaison OWNER.
4. Publier le frontend depuis `main` sur l'hébergement HTTPS retenu.
5. Contrôler immédiatement les smoke tests ci-dessous. En cas d'échec, arrêter les tests et revenir à la version précédente.

## Smoke tests obligatoires

- Ouvrir `@Agent_cashbot` depuis Telegram iOS : la Mini App s'affiche, appelle `ready()` et `expand()`, sans écran noir.
- Refaire le test sur Telegram Android.
- Refaire les mêmes tests avec `@Czfr65bot`.
- Première connexion : la requête `telegram-auth` reçoit un `initData` valide, crée une session Supabase, puis le profil et les portefeuilles attendus sont présents.
- Relancer les deux Mini Apps : un même identifiant Telegram doit retrouver le même `user_id`, sans créer un deuxième compte ni un deuxième portefeuille.
- Présenter au bot principal un `initData` signé avec le token de compatibilité, puis l'inverse : les deux cas doivent être refusés.
- Envoyer un identifiant bot inconnu, un `initData` falsifié ou expiré : refus attendu (400 ou 401 selon le cas).
- Bouton Retour : ferme d'abord le formulaire de connexion, puis revient à l'accueil depuis une page secondaire.
- Liens de parrainage : tester les liens `https://t.me/Agent_cashbot?startapp=ref_CODE` et `https://t.me/Czfr65bot?startapp=ref_CODE` avec deux comptes de test ; vérifier uniquement sur compte test que `profiles.referred_by` est renseigné.
- Vérifier les logs Edge Function sans afficher token, `initData` complète, données personnelles ou session.

## Protection des données et limites

- Ne lancer aucune migration SQL pour cette correction.
- Ne pas modifier les soldes, transactions, comptes, rôles, retraits ou portefeuilles existants.
- Ne pas tester le parrainage sur un vrai compte client ; utiliser des comptes de test.
- Ne pas activer Offerwall.GG dans cette release.
- Ne pas considérer les checks de build comme une validation de connexion réelle : la recette Telegram iOS/Android reste obligatoire.
- Tester le Worker Cloudflare séparément du build GitHub Pages : chargement des assets, navigation SPA, session Supabase, iPhone et ouverture depuis Telegram.
- Ne pas activer les paiements poker en argent réel dans cette release.
