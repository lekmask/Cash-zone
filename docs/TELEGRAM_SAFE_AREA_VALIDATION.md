# CASH ZONE — Validation des safe areas Telegram Mini App

Date : 5 décembre 2026

## Changement préparé

Le thème CSS utilise désormais la valeur la plus grande entre les variables Telegram Mini Apps `--tg-safe-area-inset-top` / `--tg-safe-area-inset-bottom` et les insets standards du navigateur `env(safe-area-inset-*)`. Les navigateurs ordinaires conservent donc leur fallback, tandis que Telegram iOS/Android peut appliquer ses insets natifs.

## Contrôles automatisés

- Le smoke test UX vérifie la présence des deux variables Telegram natives.
- Le build et les smoke tests doivent rester verts sur la PR.
- Aucun changement d'authentification, de bot, de session, de portefeuille ou de données n'est inclus.

## Recette manuelle encore requise

- iPhone SE : ouverture depuis `@Czfr65bot`, barre de statut, encoche/zone supérieure, barre de navigation inférieure et clavier.
- iPhone 13 : mêmes contrôles, y compris rotation et retour depuis une page secondaire.
- Telegram Android : vérification des insets haut/bas et du clavier.
- Navigateur Safari/Chrome classique : confirmer que `env(safe-area-inset-*)` reste le fallback.

Ce changement n'est pas déployé. La validation CI ne remplace pas la recette visuelle sur appareils réels.
