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

## Améliorations de navigation réalisées ensuite
- Navigation principale ramenée à cinq destinations persistantes : Accueil, Missions, Portefeuille, Roue et Plus.
- Les modules secondaires sont accessibles depuis Plus avec une action explicite « Ouvrir ».
- La destination Plus reste visuellement active lorsqu'un écran secondaire est ouvert.
- Les accès OWNER et Clés & accès sont proposés uniquement au compte OWNER; les contrôles d'autorisation dans `navigateToPage` sont conservés.
- La barre mobile reste à cinq entrées, y compris pour le compte OWNER, afin d'éviter le débordement horizontal.

## Vérification automatisée ajoutée
Le script `scripts/ux-smoke-check.mjs` vérifie les cinq destinations principales, la découvrabilité des modules, la mise en évidence de Plus, les barrières OWNER, la séparation des portefeuilles et quelques garde-fous d'accessibilité. Il est exécuté par le workflow `quality-checks.yml`.

## Checklist de recette manuelle
- [ ] iPhone Safari : 320, 375/390 et 430 px.
- [ ] Telegram Mini App : ouverture, expansion, bouton retour et barre de navigation.
- [ ] Navigation : chaque destination secondaire est accessible depuis Plus; Plus reste actif.
- [ ] OWNER : Clés & accès et Espace OWNER invisibles/inaccessibles pour un compte standard.
- [ ] Formulaires : clavier iOS, champs obligatoires, erreurs serveur, doubles soumissions.
- [ ] Portefeuilles : FREE, POKER et REWARD restent séparés à l'écran.
- [ ] Réduction des animations : activer « Réduire les animations » sur iOS.
- [ ] Réseau lent / hors ligne : vérifier les états de chargement, erreur et reprise.

## Optimisations volontairement différées
La décomposition du composant racine `App.jsx`, la mise en cache des requêtes, l'annulation des appels asynchrones et le découpage du bundle demandent une campagne de tests fonctionnels plus large. Elles ne doivent pas être faites à l'aveugle sur les flux de portefeuilles, d'authentification ou OWNER.
