# CASH ZONE — Solution de remplacement automatisée MOB-003 / MOB-004

Date : 2026-12-06  
Périmètre : iPhone SE en priorité, puis exécution séparée sur iPhone 13.  
Nature : procédure de validation alternative, sans captures fournies par l'utilisateur.

## Règle de preuve

Cette procédure remplace les captures manuelles par des preuves reproductibles issues du dépôt, de la CI et d'un environnement de test isolé. Elle ne transforme pas un test de code en preuve de fonctionnement physique sur iOS. Les statuts doivent distinguer :
- `STATIC_PASS` : assertion statique du dépôt réussie ;
- `CI_PASS` : commande exécutée et réussie dans un run CI identifié ;
- `BROWSER_PASS` : parcours navigateur automatisé exécuté sur une URL de préproduction isolée ;
- `DEVICE_UNVERIFIED` : comportement réel sur iPhone non observé ;
- `BLOCKED` : prérequis absent ou environnement non sûr.

Aucun statut PASS ne doit être attribué avant d'avoir un résultat d'exécution daté et un lien de run/artifact.

## MOB-003 — Mise en page responsive (remplacement des captures)

### Contrôles automatisables
1. Construire l'application avec `npm run build`.
2. Exécuter `node scripts/ux-smoke-check.mjs` et `node scripts/owner-ui-smoke-check.mjs`.
3. Vérifier dans le CSS et le DOM calculé, à l'aide d'un navigateur headless dans la CI, les largeurs de référence 320, 375, 390 et 430 px en portrait.
4. Vérifier l'absence de débordement horizontal (`scrollWidth <= clientWidth`) sur le document et les principaux conteneurs.
5. Vérifier les marges de safe-area, la visibilité des éléments de navigation, des boutons d'action et des formulaires.
6. Simuler le focus d'un champ et l'apparition du clavier via viewport réduit / visual viewport simulé ; vérifier que le bouton de soumission reste atteignable et qu'aucun contrôle critique n'est masqué.

### Limite explicite
La simulation du clavier ne reproduit pas fidèlement le clavier natif iOS, VoiceOver, les barres Safari/Telegram ni les variations réelles de safe-area. Le résultat doit donc être libellé `BROWSER_PASS`, jamais « validé iPhone SE ».

### État actuel
- Scripts statiques présents dans le dépôt : `scripts/ux-smoke-check.mjs` et `scripts/owner-ui-smoke-check.mjs`.
- Exécution des scripts dans cette procédure : NON EFFECTUÉE.
- Parcours navigateur headless multi-viewport : NON CONFIGURÉ / NON EFFECTUÉ.
- Statut MOB-003 : `DEVICE_UNVERIFIED`; validation automatisée à lancer par CI.

## MOB-004 — Connexion, persistance et déconnexion (remplacement du parcours manuel)

### Contrôles automatisables
1. Utiliser exclusivement un projet Supabase de préproduction dédié et un compte de test jetable.
2. Interdire explicitement toute exécution contre le projet de production ; refuser le test si l'URL/identifiant du projet correspond à la production.
3. Vérifier le formulaire de connexion : validation des champs, état occupé, prévention du double-submit, message d'erreur accessible.
4. Simuler un succès d'authentification avec un fournisseur Supabase mocké ou un backend de test isolé ; vérifier que l'état connecté est affiché.
5. Recharger la page et vérifier la restauration de session dans le contexte de test.
6. Déclencher la déconnexion et vérifier que l'état local est nettoyé et qu'une route protégée redirige vers l'accueil / connexion.
7. Vérifier les erreurs réseau, identifiants invalides, session expirée et réponses Auth non disponibles.
8. Ne jamais collecter, afficher ou joindre access_token, refresh_token, cookies, mots de passe ou données personnelles.

### Garde-fous
- Ne pas créer de compte ni modifier de session dans la production.
- Ne pas utiliser le compte OWNER, ne pas déclencher de commande OWNER, de retrait, de mission payante ou d'écriture Blomp.
- Tant qu'un projet Supabase de préproduction isolé n'est pas disponible, exécuter uniquement les tests unitaires avec Auth mocké.
- Le workflow Preview actuellement connu pointe vers Supabase production : il est donc interdit pour un parcours authentifié. Ne pas s'y connecter.
- Les tests backend antérieurs sur branche isolée ne prouvent pas la validation de ce parcours Auth.

### État actuel
- Le dépôt contient des assertions statiques sur le formulaire et les états Auth dans `scripts/ux-smoke-check.mjs`.
- Exécution des tests : NON EFFECTUÉE dans cette procédure.
- Préproduction Auth isolée : NON CONFIRMÉE.
- Statut MOB-004 : `BLOCKED` pour tout test intégré réel ; tests mockés à ajouter/exécuter dans une CI dédiée.

## Ordre d'exécution proposé

1. Lancer le build et les deux smoke checks existants dans GitHub Actions.
2. Ajouter/activer un job headless responsive pour MOB-003, sans dépendance au compte de production.
3. Ajouter/activer un job Auth mocké pour MOB-004.
4. Quand une préproduction Supabase isolée est explicitement disponible, exécuter le parcours Auth intégré avec compte jetable.
5. Rejouer les mêmes jobs avec le profil de viewport correspondant à l'iPhone 13.
6. Garder les validations physiques iOS/Telegram sous `DEVICE_UNVERIFIED` jusqu'à une observation réelle ; ne pas bloquer les autres travaux non destructifs.

## Décision de sécurité

Aucune modification de production, migration, écriture Supabase, stockage Blomp, déploiement Worker ou activation d'agent n'est autorisée par cette procédure. Cette branche ne contient qu'un document de procédure et ne change aucun comportement applicatif.


## Addendum — résultats CI réels du 6 décembre 2026

Les sections « état actuel » ci-dessus décrivent l'état au moment de la première rédaction. Depuis, un job CI dédié a été ajouté dans `.github/workflows/mobile-validation.yml`, avec assertions dans `scripts/mobile-validation.test.mjs`.

### Résultats exécutés
- Run GitHub Actions : [47612617706](https://github.com/lekmask/Cash-zone/actions/runs/47612617706) — conclusion `success`.
- Second run de validation sur le même commit : [47612611408](https://github.com/lekmask/Cash-zone/actions/runs/47612611408) — conclusion `success`.
- Installation `npm ci` : réussie.
- Build Vite sans variables d'accès Supabase : réussi.
- Assertions MOB-003 responsive / safe-area / reduced-motion / focus : réussies.
- Assertions MOB-004 sur les contrats de formulaire, anti-double-submit, feedback accessible, présence des appels de restauration et déconnexion : réussies.
- Garde-fou du workflow : aucune URL/clé Auth de production, clé service_role, commande de migration/push ou déploiement de fonction dans le job.

### Statuts mis à jour
- MOB-003 : `CI_PASS_STATIC_CONTRACT` — les règles CSS et garde-fous déclarés dans le code ont passé les assertions CI. Aucun navigateur headless ni rendu DOM multi-viewport n'a été exécuté ; clavier natif iOS et appareil physique restent `DEVICE_UNVERIFIED`.
- MOB-004 : `CI_PASS_STATIC_CONTRACT` — le contrat du code Auth a passé les assertions statiques. Aucun échange Auth réel, session Supabase, persistance après rechargement ni déconnexion sur backend n'a été exécuté ; intégration Auth réelle reste `BLOCKED` tant qu'une préproduction isolée n'est pas disponible.
- iPhone SE et iPhone 13 : validation physique toujours `DEVICE_UNVERIFIED`.

Les deux premières tentatives du nouveau job ont échoué sur une expression régulière mal échappée dans le test MOB-003. Le script a été corrigé ; les deux runs indiqués ci-dessus sont les exécutions réussies après correction. Aucun accès Auth en production, aucune migration et aucune écriture de données de production n'ont été effectués.
