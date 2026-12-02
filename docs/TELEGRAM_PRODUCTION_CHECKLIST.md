# CASH ZONE — Contrôle de mise en production Telegram

Ce document décrit le déploiement contrôlé de la PR #23. Il ne lance aucun déploiement et ne modifie aucune donnée.

## État connu avant release

- Branche de correction : `fix/telegram-and-config-stability-2026-12-02`
- Pull request : https://github.com/lekmask/Cash-zone/pull/23
- Edge Function `telegram-auth` actuellement en production : version 1
- Le code de la PR ajoute la récupération du `start_param` Telegram signé et le transfert du code de parrainage à la création du profil.
- La création du profil et des portefeuilles est assurée par le trigger existant `auth.users.on_auth_user_created` / `public.handle_new_user()`. La fonction lit `raw_user_meta_data.referral_code`.
- Aucun changement de schéma SQL n'est nécessaire pour cette correction.

## Pré-requis bloquants

1. Confirmer l'URL HTTPS publique réellement publiée et accessible depuis un navigateur externe. URL de publication actuellement documentée : `https://lekmask.github.io/Cash-zone/`.
2. Dans BotFather, configurer le bouton/menu de la Mini App du bot `@Agent_cashbot` avec cette URL exacte. Vérifier également que le bot ouvre bien cette URL depuis iOS et Android.
3. Dans Supabase Dashboard > Edge Functions > Secrets, vérifier la présence de `TELEGRAM_BOT_TOKEN` pour le projet `gsybqmxspsuvtypmhtwr`. Ne jamais copier le token dans GitHub, le navigateur ou une conversation. Ne pas remplacer les secrets système Supabase.
4. Confirmer que les URL d'authentification Supabase autorisées incluent l'URL de l'application et son chemin `/Cash-zone/`.
5. Vérifier que la configuration publique du build contient `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` (ou l'ancien nom `VITE_SUPABASE_ANON_KEY`). Ne jamais utiliser une clé `service_role` dans le navigateur.

## Ordre de release recommandé

1. Relire la PR #23 et vérifier que les checks GitHub du commit courant sont tous verts.
2. Fusionner la PR dans `main` après validation explicite du propriétaire.
3. Déployer la version de l'Edge Function `telegram-auth` issue de `main`, avec `verify_jwt=false` (la fonction vérifie elle-même la signature Telegram et doit accepter l'appel initial sans session).
4. Publier le frontend depuis `main` sur l'hébergement HTTPS retenu.
5. Contrôler immédiatement les smoke tests ci-dessous. En cas d'échec, arrêter les tests et revenir au commit / à la version de fonction précédente.

## Smoke tests obligatoires après déploiement

- Ouvrir le bot depuis Telegram iOS : la Mini App s'affiche, appelle `ready()` et `expand()`, sans écran noir.
- Refaire le test sur Telegram Android.
- Première connexion : la requête `telegram-auth` reçoit un `initData` valide, crée une session Supabase, puis le profil et les trois portefeuilles sont présents.
- Relancer la Mini App : la session existante est réutilisée sans créer un second compte.
- Bouton Retour : ferme d'abord le formulaire de connexion, puis revient à l'accueil depuis une page secondaire.
- Lien de parrainage : ouvrir un lien `https://t.me/Agent_cashbot?startapp=ref_CODE` avec un code de test valide et vérifier uniquement sur un compte de test que `profiles.referred_by` est renseigné.
- Sécurité : un `initData` falsifié ou expiré doit être refusé (401) ; une requête sans configuration serveur doit échouer sans exposer de secret.
- Vérifier les logs Edge Function sans afficher de token, d'initData complet, de données personnelles ou de session.

## Protection des données et limites

- Ne lancer aucune migration SQL pour cette correction.
- Ne pas modifier les soldes, transactions, comptes, rôles, retraits ou portefeuilles existants.
- Ne pas tester le parrainage sur un vrai compte client ; utiliser deux comptes de test.
- Ne pas activer Offerwall.GG dans cette release.
- Ne pas considérer les checks de build comme une validation de connexion réelle : le test dans Telegram iOS/Android reste obligatoire.
- Le déploiement Vercel de prévisualisation peut être limité par le quota du plan ; cela n'invalide pas le build GitHub Pages, mais la cible publique retenue doit être testée séparément.
