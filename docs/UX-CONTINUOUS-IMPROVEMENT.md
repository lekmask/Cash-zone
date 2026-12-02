# CASH ZONE — revue UX et plan d'amélioration continue

Date : 2026-12-02

## Objectif
Améliorer progressivement la lisibilité, l'accessibilité, la navigation mobile et la robustesse de l'interface sans réécrire les parcours métier ni toucher aux données financières.

## Changements de cette branche
- Ajout d'une feuille CSS additive `src/ux-polish.css` chargée après la feuille de style principale.
- Cibles tactiles d'au moins 44 px pour les commandes usuelles.
- États de focus clavier visibles et cohérents.
- Meilleure lisibilité des textes, formulaires et erreurs longues.
- Protection des cartes contre les libellés et identifiants longs.
- Ajustements de défilement, safe-area et fenêtres modales sur mobile.
- Respect renforcé de `prefers-reduced-motion`.

## Principes de conception
1. Une action principale clairement identifiable par écran.
2. Les soldes FREE, POKER et REWARD restent distincts et toujours explicitement nommés.
3. Ne jamais présenter une récompense, une campagne, une publicité ou un paiement comme actif sans confirmation serveur et partenaire.
4. Afficher les états chargement, vide, succès et erreur à proximité de l'action concernée.
5. Conserver les protections OWNER, l'authentification Telegram et les contrôles serveur.
6. Favoriser les écrans courts, les libellés simples et une navigation mobile à cinq destinations maximum, avec les autres modules regroupés dans « Plus ».

## Contrôles à effectuer avant fusion
- Build Vite et contrôles CI.
- Parcours visuel à 320 px, 390 px, tablette et bureau.
- Parcours dans Safari iOS et Telegram Mini App.
- Authentification, navigation arrière Telegram, clavier mobile et fenêtres modales.
- Vérifier les états vides/erreurs lorsque Supabase est indisponible.
- Contrôler que les modules réglementés restent verrouillés tant que les validations ne sont pas obtenues.

## Suite recommandée
- Réduire les doublons et conflits de règles CSS historiques après audit visuel, sans supprimer les styles métier.
- Ajouter des tests de composants sur navigation, formulaires et états asynchrones.
- Auditer les requêtes React/Supabase et leurs états de chargement, erreurs et annulation.
- Améliorer la navigation « Plus » avec regroupement par usage et libellés explicites.
- Vérifier le contraste réel de chaque état et les annonces accessibles des retours d'action.

## Limites de cette livraison
Cette couche est volontairement additive. Elle ne modifie aucun RPC, solde, portefeuille, compte, règle de récompense, clé, migration ou fonction Edge. Aucun déploiement ni changement Supabase n'est effectué.
