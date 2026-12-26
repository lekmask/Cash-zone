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


## MOB-005 — simulation réseau hors production

Ajout du fichier `scripts/mobile-network-simulation.test.mjs` et de l'étape CI correspondante dans `.github/workflows/mobile-validation.yml`.

Scénarios couverts par transport mémoire simulé, sans `fetch()`, endpoint, clé, compte, Supabase ou écriture :
1. hors ligne : erreur claire `NETWORK_OFFLINE`, aucun appel transport ;
2. GET : une reprise bornée après erreur transitoire ;
3. POST non idempotent : aucun rejeu après échec ambigu ;
4. timeout : nombre d'essais borné ;
5. retour en ligne : une nouvelle requête simulée peut aboutir ;
6. garde-fous CI : absence d'identifiants Supabase/Auth et commandes de mutation.

Limite : ce harnais valide des règles de comportement réseau simulées, pas le transport réseau réel du navigateur ni l'intégration dans les composants de l'application. Statut avant exécution CI : `PREPARED`.

## Étude — environnement Supabase Auth de préproduction (aucune création)

Aucune branche Supabase, aucun projet, secret ou compte de test n'a été créé. Aucune action facturable n'a été lancée.

### Options étudiées
- **Supabase Preview Branch** : environnement isolé avec Auth, DB, Storage, clés et endpoint propres. La documentation actuelle précise que les branches Preview requièrent le plan Pro pour le branching GitHub. Le coût Micro annoncé commence à **0,01344 USD/heure**, soit environ **0,02688 USD pour 2 heures** de compute, hors egress, stockage et autres usages. Les Preview Branches ne sont pas couvertes par le Spend Cap. Sources : https://supabase.com/docs/guides/deployment et https://supabase.com/docs/guides/platform/manage-your-usage/branching
- **Projet Supabase autonome de staging** : isolation plus nette du projet de production, mais nécessite création explicite par OWNER, choix du plan, région, règles de rétention et surveillance de facturation. Coût exact non estimé ici car il dépend du plan, de la taille et de l'usage.
- **Supabase local / Auth mock en CI** : meilleure première étape sans coût cloud supplémentaire ; nécessite un runner local/Docker ou des mocks, et ne remplace pas un test Auth cloud complet.

### Recommandation de sécurité
1. D'abord terminer les tests Auth mockés et vérifier le workflow de déploiement.
2. Ne pas activer un Preview Branch GitHub sur cette PR tant que le drift/migration baseline n'est pas réconcilié : un workflow de preview peut appliquer les migrations commitées dans la branche distante. Les migrations sont un risque de changement sur l'environnement preview (pas production), mais doivent être revues.
3. Si l'OWNER approuve ensuite un vrai test Auth, préférer un projet staging autonome sans données de production, avec adresse e-mail de test, SMTP de test, clés séparées, aucune clé service_role dans le client, aucune connexion Blomp/Worker de production, et destruction/arrêt planifié après recette.
4. Confirmer le budget maximum et le plan avant toute création.

### Décision
`NOT CREATED` — en attente d'une approbation explicite OWNER pour tout environnement cloud susceptible d'engendrer un coût. Les tests de la PR restent sans secrets ni accès production.


## Addendum — MOB-005 CI exécutée

- Workflow mobile isolé : [run 47612783085](https://github.com/lekmask/Cash-zone/actions/runs/47612783085) — conclusion `SUCCESS`.
- Installation verrouillée `npm ci` : SUCCESS.
- Build Vite sans variables Supabase : SUCCESS.
- Contrats MOB-003 : SUCCESS.
- Contrats MOB-004 : SUCCESS.
- Simulations MOB-005 : SUCCESS (six tests dans le fichier, dont les cinq scénarios réseau et le contrôle de garde-fous).

Statut MOB-005 : `CI_PASS_SIMULATED_NETWORK`. Ce résultat porte uniquement sur le simulateur mémoire et ses politiques de retry/offline ; aucun trafic réseau réel, navigateur, endpoint Supabase ni appareil n'a été testé.


## Addendum OWNER — plan de préproduction Auth approfondi (lecture seule)

Date de vérification : 6 décembre 2026. Aucune action de création, de facturation, de configuration ou de migration n'a été exécutée.

### État Supabase observé en lecture seule
- Organisation CASH ZONE : plan `Free`.
- Deux projets actifs sont déjà présents dans cette organisation.
- Aucun branchement Supabase n'est actuellement listé pour le projet CASH ZONE.
- Limite Free documentée : deux projets Free actifs par organisation. L'organisation actuelle a donc atteint cette limite.
- Aucun accès de facturation ni coût propre à l'organisation n'a été demandé ou calculé par l'API ; les estimations ci-dessous sont les prix publics, non un devis personnalisé.

### Scénarios de coût (USD, compute seul pour une Preview Branch Micro)

Le tarif public actuel d'une Preview Branch Micro est de `0.01344 USD/heure`. Les heures partielles sont facturées comme une heure entière. Les crédits Compute de 10 USD du plan payant ne couvrent PAS le Branching Compute. Le Spend Cap ne couvre pas non plus ce poste. Egress, stockage et disque peuvent s'ajouter.

| Durée active | Calcul | Compute branche |
|---|---:|---:|
| 1 heure | 1 × 0.01344 | 0.01344 $ |
| 2 heures | 2 × 0.01344 | 0.02688 $ |
| 8 heures | 8 × 0.01344 | 0.10752 $ |
| 24 heures | 24 × 0.01344 | 0.32256 $ |
| 72 heures | 72 × 0.01344 | 0.96768 $ |
| 7 jours (168 h) | 168 × 0.01344 | 2.25792 $ |
| 30 jours (720 h) | 720 × 0.01344 | 9.67680 $ |

**Coût d'accès au branching :** le plan Free n'inclut pas le branching. Le plan Pro est affiché à 25 USD/mois. En conservant les deux projets déjà actifs, le coût total du plan après upgrade dépend de leur taille compute et des crédits applicables ; à titre indicatif, deux projets Micro sur Pro représentent environ 35 USD/mois (25 USD abonnement + 10 USD pour le deuxième compute Micro, après crédit de 10 USD sur le premier). Une Preview Branch ajoute son compute ci-dessus, plus ses autres consommations. Ce total n'est pas un devis et doit être vérifié dans le calculateur/billing de l'organisation avant toute approbation.

### Options comparées

**A. Supabase local + Mailpit — recommandation immédiate, coût Supabase hébergé : 0 USD**
- Utiliser Docker et Supabase CLI dans un environnement local isolé.
- Toutes les confirmations email et réinitialisations sont interceptées dans Mailpit ; aucun email ne part vers un vrai destinataire.
- Pas de MAU cloud, de compute cloud ni de branchement facturé.
- Limite : nécessite Docker et une machine disponible ; ce n'est pas une URL staging publique permanente.

**B. Organisation Free séparée + projet staging Free — coût Supabase affiché : 0 USD, sous réserve d'éligibilité/quota**
- Ne pas ajouter un troisième projet à l'organisation Free actuelle (déjà deux projets actifs).
- Si le compte peut créer une autre organisation Free et que sa limite de projets est disponible, un projet séparé peut être créé sans abonnement.
- Limites : projet susceptible d'être mis en pause après 7 jours de faible activité ; pas de sauvegardes automatiques, quotas Free et pas de garantie de disponibilité. SMTP intégré limité aux adresses de membres de l'équipe et à 2 emails/heure.
- Ce scénario cloud n'est pas retenu pour l'instant : il nécessite une validation OWNER et une vérification d'éligibilité avant toute création.

**C. Upgrade Pro + Preview Branch — coût récurrent**
- Upgrade de l'organisation actuelle : 25 USD/mois, compute des projets existants selon leur taille, puis compute horaire de la branche.
- À titre de repère, pour une organisation de deux projets Micro, total estimatif d'environ 35 USD/mois avant la branche ; avec une branche active 30 jours complets, environ 44.68 USD/mois avant egress, stockage et disque.
- Le compute de branche n'est pas couvert par le crédit de 10 USD ni par le Spend Cap.
- Les Preview Branches sont éphémères et supprimées à la fermeture/fusion de la PR ; une branche persistante convient mieux à un staging durable mais peut rester facturée jusqu'à sa suppression.

**D. Projet staging Pro autonome**
- Isolation nette via projet séparé.
- Projet supplémentaire Micro : environ 10 USD/mois de compute sur Pro, mais les crédits du compte sont partagés et peuvent déjà être consommés par les projets existants ; l'abonnement Pro reste 25 USD/mois. Le total marginal dépend donc de l'utilisation actuelle.
- À utiliser uniquement si le staging doit être durable et indépendant du cycle de vie d'une PR.

### Procédure de création soumise à validation OWNER obligatoire

**Étape 0 — aucun changement (état actuel).** Préparer code, variables d'environnement distinctes, jeux de données fictifs et protocole de tests. Ne toucher ni au projet `gsybqmxspsuvtypmhtwr` ni à ses identifiants.

**Étape 1 — choix OWNER explicite.** OWNER choisit A (local, recommandé), B (Free séparé sous réserve d'éligibilité), C (Preview Pro) ou D (projet Pro séparé). Sans choix explicite : arrêt, aucune création.

**Étape 2 — devis avant action cloud.** Si B/C/D, identifier l'organisation de destination, demander le devis exact à Supabase pour le type projet/branche, afficher coût initial, récurrent, compute horaire, autres consommations et conditions de pause/suppression. Aucune création sur la base des seules estimations publiques.

**Étape 3 — consentement financier explicite.** Présenter le devis exact et demander une approbation explicite OWNER pour ce montant et cette récurrence. Pas de consentement = pas de création. Un accord pour une branche ne vaut pas accord pour un projet ni pour un upgrade Pro.

**Étape 4 — création isolée.** Après validation seulement : nom distinct `cash-zone-auth-staging`, région UE (eu-west-3 si disponible), aucune donnée de production, aucun seed de production, aucun secret de production, aucun SMTP de production, aucun accès Blomp ou Worker de production. Générer des clés dédiées ; publier uniquement la clé publishable dans le client de test. Garder toute clé secrète côté serveur, jamais dans Vite.

**Étape 5 — garde-fous.** Ajouter un verrou d'environnement empêchant le démarrage des tests si l'URL ne correspond pas à l'endpoint staging autorisé. Bloquer les URLs de production dans le job Auth staging. Stocker les variables dans des secrets CI séparés, non dans les fichiers suivis Git.

**Étape 6 — tests Auth.** Utiliser uniquement des identités jetables : inscription, confirmation, connexion, récupération, rechargement/restauration de session, expiration/refresh, déconnexion, révocation, erreurs réseau et limites de taux. Pour email, utiliser Mailpit local ou SMTP de test contrôlé. Ne jamais désactiver les confirmations pour simuler un succès.

**Étape 7 — vérification et arrêt.** Archiver les logs expurgés et le commit testé ; supprimer la branche/projet staging après recette ou suspendre le projet si l'option et le besoin le permettent. Vérifier la facturation après suppression. Une branche persistante ne doit pas être laissée active sans budget approuvé.

### Correction de la note antérieure sur Preview Branch
La formulation précédente « Preview Branches requièrent Pro pour le branching GitHub » était trop catégorique. La documentation actuelle confirme que le branching n'est pas inclus dans le plan Free et donne le tarif d'usage ci-dessus ; le plan Pro est le plan payant de référence pour l'activer. Les prix de branche sont à l'usage, pas un forfait fixe.

### Décision
`NOT CREATED — OWNER APPROVAL REQUIRED`. Aucun devis personnalisé n'a été demandé, aucun coût engagé, aucune organisation ni projet créé, aucune branche lancée, aucune migration ou configuration Auth modifiée.
