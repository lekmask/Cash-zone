# CASH ZONE — Checklist de recette et publication Telegram Mini App

Mise à jour : 5 décembre 2026.

Ce document distingue les éléments confirmés dans le dépôt et Supabase des réglages externes qui ne sont pas vérifiables depuis le code. Un build réussi ne vaut pas validation dans les clients Telegram réels.

## Périmètre réellement pris en charge

- **Telegram Mini App** : intégration présente dans le frontend React/Vite.
- **Web de secours** : publication GitHub Pages existante ; ne pas confondre ce site avec une validation BotFather.
- **Applications natives iOS / Android** : non livrées comme applications autonomes. La documentation multiplateforme les décrit comme cible future ; aucune publication App Store ou Google Play n'est attestée ici.

## Éléments techniques confirmés

- `index.html` charge le SDK officiel `telegram-web-app.js`.
- Le shell React appelle `Telegram.WebApp.ready()` et `expand()` lorsque l'hôte Telegram est présent.
- Le bouton Retour natif est synchronisé avec la navigation et le panneau de connexion.
- Le client transmet le `initData` brut à l'Edge Function `telegram-auth`; il ne se fie pas à `initDataUnsafe` pour authentifier l'utilisateur.
- L'Edge Function `telegram-auth` est listée `ACTIVE`, version 20, avec `verify_jwt=false` parce qu'elle vérifie elle-même la signature Telegram côté serveur. Son code contrôle la signature HMAC, l'unicité des paramètres et la fraîcheur de `auth_date` (fenêtre de 5 minutes).
- La fonction de liaison OWNER `link-owner-telegram` est séparée ; elle valide la session Supabase, le rôle OWNER et AAL2 avant d'associer un compte.
- Les liens de parrainage utilisent `startapp=ref_CODE`; le code est relu côté serveur à partir des données Telegram signées.
- La mise en page possède déjà un fallback de hauteur de viewport et des insets iOS. La PR #300 ajoute la prise en compte des variables natives Telegram `--tg-safe-area-inset-top/bottom` avec fallback CSS ; cette amélioration reste à valider avant fusion.
- Les tests automatisés du validateur `initData` sont présents dans `supabase/functions/_shared/telegram-init-data.test.ts` et exécutés par le workflow qualité.

## Éléments externes non vérifiés — bloquants avant publication

1. **BotFather** : vérifier que le bot `@Czfr65bot` a bien sa Main Mini App / son bouton de menu configuré sur l'URL HTTPS exacte actuellement retenue. La présence d'un lien dans le code ne prouve pas cette configuration.
2. **Secret serveur** : vérifier uniquement la présence de `TELEGRAM_BOT_TOKEN` dans les secrets Supabase du projet. Ne jamais copier, afficher ou déplacer sa valeur.
3. **Supabase Auth** : vérifier les Site URL et Redirect URLs autorisées pour l'URL publique exacte, y compris le chemin de base de l'application.
4. **Hébergement** : confirmer quel hébergement est officiellement retenu pour le lien BotFather. GitHub Pages est un fallback documenté ; le Worker Cloudflare doit être testé séparément avant d'être choisi.
5. **Clients réels** : effectuer une recette manuelle sur Telegram iOS, Telegram Android et Telegram Desktop. Aucun test sur ces trois clients n'est prouvé par les seuls checks GitHub.
6. **Comptes de test** : préparer deux comptes de test distincts pour le premier accès, la reconnexion, le lien OWNER contrôlé et le parrainage. Ne pas tester le parrainage sur un vrai compte client.

## Matrice de recette obligatoire

| Scénario | Preuve attendue |
|---|---|
| Ouverture depuis le bouton Main Mini App / menu du bot | URL HTTPS exacte, écran chargé, aucune page blanche |
| Initialisation Telegram | `ready()` et `expand()` sans erreur |
| Safe areas / viewport | Barre haute et navigation basse non recouvertes par l'interface Telegram ou les zones système |
| Première authentification | `initData` valide accepté, session Supabase créée, un seul profil et portefeuilles attendus |
| Reconnexion | Même identité CASH ZONE retrouvée, aucun doublon de compte |
| Données invalides / expirées | `initData` falsifié ou expiré refusé ; aucun compte créé |
| Parrainage `startapp=ref_CODE` | Code signé reconnu sur compte de test, attribution enregistrée une seule fois |
| Bouton Retour Telegram | Ferme d'abord le panneau/modal, puis revient à l'accueil depuis une page secondaire |
| Session OWNER | Le compte OWNER existant reste le même ; liaison Telegram exige OWNER + AAL2 |
| Reprise réseau | Rechargement/réouverture sans duplication d'opération ni perte de session |
| Interface mobile | Tous les boutons principaux et menus sont utilisables sur iOS et Android |
| Protection des données | Aucun token, `initData` complet, secret ou donnée personnelle dans les logs visibles |

## Séquence de release contrôlée

1. Revoir les PR liées et vérifier les contrôles du SHA courant ; ne pas fusionner une PR dont le rejeu Supabase local est en échec ou en attente.
2. Valider la PR #300 après build, UX smoke check et revue du diff.
3. Vérifier les réglages BotFather, les secrets par présence booléenne et les URL Auth dans les interfaces propriétaires.
4. Publier d'abord dans l'environnement retenu avec procédure de rollback documentée.
5. Exécuter la matrice réelle sur Telegram iOS, Android et Desktop avec des comptes de test.
6. Vérifier les journaux sans exposer de jetons, d'initData complet ou de données personnelles.
7. N'ouvrir la publication générale qu'après approbation OWNER explicite.

## Garde-fous

- Aucun secret dans le dépôt, le navigateur, les logs ou la conversation.
- Aucune migration Supabase distante pour valider l'ouverture Telegram.
- Ne pas modifier les comptes, rôles, portefeuilles, soldes, retraits ou transactions pendant la recette.
- Ne pas activer les paiements, les publicités rémunérées ou les fonctions de casino réel dans une recette Telegram.
- Ne pas confondre Edge Function `ACTIVE`, CI verte, preview ou workflow Pages de PR avec un parcours Telegram validé de bout en bout.
