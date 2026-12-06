# CASH ZONE — Inventaire UX / interactions / sécurité / réseau
Date: 2026-12-06
Base auditée: main `d272145dfb9609664d6c36158114d34105fdc888`
Branche de travail: `audit/ux-interactions-network-security-2026-12-06`
Périmètre: inspection statique GitHub uniquement. Aucun clic dans une session utilisateur, aucun appel métier de mutation, aucune migration, aucun déploiement, aucune écriture Supabase/Blomp.

## Règle de classement
- **VALIDÉ**: preuve d'exécution comportementale et résultat vérifié. Aucun parcours UI complet n'est classé ainsi sur la seule base du code.
- **PARTIEL**: contrôle statique/CI prouve le câblage, le garde-fou ou le contrat, mais pas le parcours réel dans navigateur/iOS/Telegram.
- **DÉFAILLANT**: défaut reproductible établi par preuve.
- **NON TESTABLE**: dépend d'un compte, d'un appareil, d'un fournisseur ou d'un environnement absent/non accessible.

## Résumé de couverture statique
Les comptes ci-dessous sont des occurrences de motifs dans les fichiers (et non des nombres de tests réussis). Un même composant peut contenir plusieurs actions et contrôles.
| Fichier | Lignes | onClick | onSubmit | onChange | liens | contrôles formulaire | appels réseau/DB | Realtime |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| src/App.jsx | 4012 | 75 | 18 | 11 | 2 | 49 | 41 | 3 |
| src/OwnerStudio.jsx | 857 | 27 | 4 | 11 | 7 | 11 | 11 | 1 |
| src/OwnerGovernorDashboard.jsx | 233 | 6 | 1 | 2 | 0 | 2 | 1 | 0 |
| src/AICommandCenter.jsx | 610 | 21 | 0 | 22 | 1 | 22 | 5 | 0 |
| src/AIMemory.jsx | 157 | 2 | 1 | 4 | 0 | 4 | 2 | 0 |
| src/AIOperations.jsx | 81 | 1 | 0 | 0 | 0 | 0 | 1 | 0 |
| src/AIArchitecture.jsx | 214 | 12 | 0 | 9 | 0 | 9 | 2 | 0 |
| src/MemoryCloud.jsx | 355 | 8 | 2 | 9 | 0 | 9 | 4 | 0 |
| src/CashZoneMail.jsx | 162 | 11 | 1 | 0 | 0 | 3 | 5 | 0 |
| src/InfrastructureLiveEditor.jsx | 292 | 11 | 1 | 11 | 0 | 11 | 2 | 0 |
| src/OfferwallGG.jsx | 25 | 2 | 0 | 0 | 1 | 0 | 1 | 0 |

## Inventaire fonctionnel et statut

### Application principale — `src/App.jsx`
- Navigation primaire: Accueil, Missions, Vidéos, Casino démo, Parrainage, Portefeuille, Profil. **PARTIEL** — le smoke test vérifie les destinations et le rendu dédié; pas de test E2E de chaque navigation sur iOS.
- Authentification e-mail, callbacks OAuth conditionnels, récupération, validation inline, MFA/TOTP et gestion des passkeys. **PARTIEL** — assertions statiques et appels Supabase repérés; test réel des fournisseurs, des e-mails, MFA et passkeys à faire avec comptes dédiés.
- Missions: chargement et soumission via RPC `submit_mission`. **PARTIEL** — contrat RPC présent; autorisation RLS, transaction et résultat UI à éprouver par rôle.
- Wallets: lecture des soldes/transactions et conversion/dépôt démo via RPC sécurisées. **PARTIEL** — CI vérifie les fonctions et montants de démonstration; aucune transaction réelle ni retrait réel ne doit être simulé en production.
- Casino: action de slots explicitement démo et mention « ARGENT RÉEL DÉSACTIVÉ ». **PARTIEL** — verrou présent; parcours de bout en bout et conformité du produit non certifiés.
- Parrainage: copie du lien câblée. **PARTIEL** — smoke test vérifie la présence du handler, pas le presse-papiers sur mobile.
- Intégrations OWNER / secrets: panneau MFA, inventaire, préparation puis confirmation explicite des opérations. **PARTIEL** — structure de confirmation visible dans le code; aucune opération secrète exécutée durant cet audit.
- Telegram Mini App: initialisation du SDK et échange d'initData côté serveur. **PARTIEL** — smoke test statique; test Telegram réel sur appareils requis.
- Conversation assistant et synchronisation de compte: canaux Supabase Realtime présents. **PARTIEL** — abonnement trouvé, livraison multi-session et reconnexion non testées.

### OWNER Studio — `src/OwnerStudio.jsx`
- Connexion OWNER, challenge MFA, changement de compte, déconnexion et navigation par sections. **PARTIEL** — garde UI et formulaire visibles; vérification AAL2 effective côté serveur à tester avec OWNER/non-OWNER.
- Tableaux de bord, liens de raccourci, équipes, services, journaux et sécurité. **PARTIEL** — contrôles et routes présents; chaque destination doit être parcourue avec matrice de rôles.
- Inspection d'architecture, synchronisation registre et rafraîchissement file. **PARTIEL** — handlers Edge Function présents; exécution serveur et preuves de résultat à collecter.
- Création de tâche, filtres, annulation REQUESTED et relance FAILED. **PARTIEL** — handlers présents; machine d'état et audit des événements à tester sur données isolées.
- Canal Contremaître et historique partagé Realtime. **PARTIEL** — abonnement présent; transport audio/voix non établi par ce composant.
- Lancement du Governor dashboard conditionné par `VITE_OWNER_GOVERNOR_ENABLED`. **PARTIEL** — test OWNER UI vérifie le feature flag; visibilité réelle dépend de la configuration de build.

### Gouvernance et commandes — `src/OwnerGovernorDashboard.jsx`
- Actualiser statut, relier messages en attente, envoyer commande avec request_id, choisir l'appareil source, consulter événements et ouvrir sections. **PARTIEL** — appel `owner-agent-command` et garde AAL2 annoncés dans le contrat; aucun parcours de distribution n'a été validé ici.
- Le composant ne modifie pas directement les tables privées `owner_agent_tasks/messages/task_events` et ne marque pas lui-même les tâches COMPLETED. **PARTIEL** — assertions de sécurité statique dans `owner-ui-smoke-check.mjs`.
- La file Supabase avait antérieurement une tâche REQUESTED et des messages QUEUED, sans PROCESSING observé. **DÉFAILLANT pour le résultat opérationnel attendu** — mission ancienne non distribuée au dernier contrôle; relecture live nécessaire avant toute conclusion actuelle.

### Centre de commande IA — `src/AICommandCenter.jsx`
- Navigation par onglets, création/sélection de bots, synchronisation du registre, inspection cartographe, raccourcis Architecture, métiers et permissions. **PARTIEL** — interactions codées; le statut local de bot ne prouve pas l'exécution serveur.
- Les permissions passent par `ai-permission-control`; état serveur et paramètres runtime sont lus/écrits via API/DB. **PARTIEL** — contrats statiques seulement; tests OWNER+AAL2, non-OWNER, permission absente et refus par défaut nécessaires.
- Mémoire et automatisations sont séparées de la configuration locale. **PARTIEL** — les éléments de l'interface sont présents, pas une preuve d'exécution autonome.

### Architecture / permissions — `src/AIArchitecture.jsx`
- Onglets organigramme, autorisations, liaisons et inventaire; sélection d'agents; presets, filtres critiques, recherche et création de liens. **PARTIEL** — contrôles présents; chaque mutation doit vérifier la permission serveur et la conservation des révisions.
- Synchronisation permissions via Edge Function. **PARTIEL** — tester refus sans AAL2, agent inexistant, droit critique, et rollback.

### Mémoire IA — `src/AIMemory.jsx`, `src/AIOperations.jsx`
- Ajout, consultation, suppression, actualisation du diagnostic. **PARTIEL** — les écritures mémoire sont conditionnées par `writes_enabled`; compte Blomp et routes absents au dernier audit.
- Test round-trip et restauration Blomp. **NON TESTABLE** — aucun compte/route Blomp configuré; l'action de vérification écrit puis supprime un objet, donc interdite dans cet audit lecture seule.
- Toute écriture mémoire persistante demeure verrouillée tant que prérequis, autorisation OWNER+AAL2 et preuves de round-trip ne sont pas obtenus.

### Memory Cloud / Blomp — `src/MemoryCloud.jsx`
- Ajouter compte, tester chiffrement, désactiver, router les namespaces, activer/désactiver les écritures, téléverser, filtrer, télécharger et supprimer. **PARTIEL** pour les contrôles d'interface; **NON TESTABLE** pour les opérations fournisseur, faute de compte/route.
- Risque critique: les boutons « Tester et vérifier le chiffrement », « Synchroniser route », « Activer les écritures », « Archiver » et « Supprimer » sont des actions à effet externe. Ils doivent être testés uniquement sur environnement isolé et après approbation explicite; aucun n'a été déclenché.
- Les secrets sont présentés en champs password et l'architecture prévoit Vault; vérifier qu'aucun secret ne fuit dans console, URL, logs, erreurs ou analytics.

### Messagerie — `src/CashZoneMail.jsx`
- Réception, envoyés, archives, composer interne/externe, envoi, ouverture, marquage lu et archivage. **PARTIEL** — RPC et lectures/écritures repérées; livraison, RLS multi-utilisateur, destinataire invalide et pièces jointes (si ajoutées ailleurs) non éprouvés.
- Le bouton de lecture ouvre le message et déclenche marquage lu; vérifier l'autorisation sur message d'un autre utilisateur.

### Architecture Live — `src/InfrastructureLiveEditor.jsx`
- Charger/synchroniser cloud, exporter/importer JSON, ajouter catégorie, sélectionner/éditer/supprimer fiche, gérer conflits de révision. **PARTIEL** — test UX statique confirme le chemin Edge Function et les mécanismes de conflit; pas de test concurrent multi-appareil.
- Le composant annonce brouillon local quand la synchronisation serveur n'est pas disponible. Vérifier que l'interface ne laisse jamais croire qu'un brouillon est publié.

### Offerwall — `src/OfferwallGG.jsx`
- Ouverture du mur via RPC d'obtention de référence et fermeture iframe; lien de support externe. **PARTIEL** — code câblé, partenaire/clé publique et attribution de récompense réelle non certifiés.
- Vérifier signature HMAC, unicité/idempotence, rejeu, montant, utilisateur et refus des callbacks invalides avant d'activer des crédits.

## Contrôles automatisés existants
- `scripts/ux-smoke-check.mjs`: contrôle les 7 destinations principales, pages publiques, routes OWNER, MFA, Telegram, wallets, Casino démo, Memory Cloud, Architecture Live, sécurité Blomp et plusieurs invariants. **PARTIEL**: assertions source, pas de navigateur.
- `scripts/owner-ui-smoke-check.mjs`: contrôle routes OWNER, sections IA, navigation mobile et contrat Governor (AAL2, idempotence, endpoints status/events/bridge_messages, absence d'accès direct aux tables privées). **PARTIEL**: assertions source, pas de session.
- Sur le commit main audité, workflows GitHub Quality checks et Secret scan: **VALIDÉ pour le résultat CI uniquement** (runs 47584480987 et 47584480946, conclusion success). Cela ne valide pas les clics ni le comportement runtime.

## Matrice de tests à exécuter (sans production)

### UX / accessibilité / responsive
1. Parcourir chaque destination primaire et chaque route OWNER depuis desktop, iPhone SE, iPhone 13 et Telegram Mini App.
2. Pour chaque bouton: vérifier libellé, focus clavier, focus visible, taille tactile, état disabled/loading, double-clic, retour succès/erreur, navigation retour.
3. Vérifier VoiceOver, contraste, zoom texte, safe areas, orientation, réduction des animations, formulaire avec clavier ouvert.
4. Capturer pour chaque action: route, rôle, appareil, entrée, résultat attendu, résultat observé, capture/log et horodatage.

### Sécurité / permissions
1. Rôles: anonyme, utilisateur standard, OWNER sans AAL2, OWNER avec AAL2, OWNER avec permission manquante.
2. Tester accès direct URL, appel Edge Function direct, RPC direct, IDOR sur objets d'un autre utilisateur, RLS, CSRF/origine si applicable.
3. Vérifier que secrets et tokens ne sont jamais renvoyés au navigateur ni écrits dans logs.
4. Vérifier idempotence, rejeu, double soumission, concurrence, verrou de tâche, transition d'état illégale.
5. Pour Offerwall: HMAC invalide, timestamp expiré, callback rejoué, utilisateur différent, montant falsifié.
6. Pour wallets/retraits: aucune écriture client directe; limites, verrou transactionnel, double retrait, statut de paiement et preuve fournisseur.

### Réseau / résilience
1. Simuler latence, timeout, DNS/4xx/5xx, perte réseau avant/après envoi, reconnexion et session expirée.
2. Vérifier qu'une commande acceptée possède un ID serveur persistant et que la reprise ne crée pas de doublon.
3. Mesurer polling, abonnements Realtime, taille payload, pagination, annulation des requêtes à démontage.
4. Vérifier que les deux iPhones hors ligne n'interrompent ni worker ni scheduler; les terminaux ne sont pas des hôtes d'exécution.
5. Vérifier les états de chargement, erreur, vide, stale et conflit de révision.

### Autorisation / données
1. Chaque opération sensible doit être refusée par défaut, contrôlée serveur et journalisée.
2. Vérifier RLS et RPC avec les identités de test; ne pas déduire une permission de l'état visuel du bouton.
3. Vérifier archivage immuable, checksum après déchiffrement, restauration dans workspace isolé et absence d'écrasement.
4. Aucun test destructif ou fournisseur externe sur les données de production.

## Défauts / risques identifiés à traiter
- **DÉFAILLANT (opérationnel, preuve antérieure)**: file Contremaître bloquée avec une mission REQUESTED ancienne sans exécution démontrée et messages QUEUED. Refaire le relevé avant correction; inspecter scheduler/worker/feature flags/leases.
- **NON TESTABLE**: Blomp live round-trip et restauration, faute de compte/route.
- **NON TESTABLE**: essais iOS/Telegram physiques, aucun appareil pilotable depuis cet audit.
- **PARTIEL**: la plupart des interactions sont prouvées câblées par source et smoke tests, pas testées en conditions réelles.
- **PARTIEL**: les tests statiques ne couvrent pas encore une matrice E2E exhaustive par bouton, rôle, réseau et appareil.

## Prochaines étapes ordonnées
1. Ré-exécuter le relevé lecture seule des tâches/messages et vérifier le scheduler distant avant d'interpréter le blocage Contremaître.
2. Ajouter un registre de tests E2E avec identifiant unique pour chaque interaction et preuve attendue.
3. Exécuter d'abord les parcours sans effet de bord (navigation, lecture, refresh, recherche, export).
4. Exécuter les parcours sensibles seulement sur environnement isolé avec comptes et données de test.
5. Tester iPhone SE / iPhone 13 / Telegram avec l'utilisateur ou un runner mobile relié.
6. Garder PR #330 brouillon tant que les preuves Blomp et iOS manquent.

## Liens source
- Main: https://github.com/lekmask/Cash-zone/tree/main
- UX smoke: https://github.com/lekmask/Cash-zone/blob/main/scripts/ux-smoke-check.mjs
- OWNER UI smoke: https://github.com/lekmask/Cash-zone/blob/main/scripts/owner-ui-smoke-check.mjs
- PR Blomp/détachement: https://github.com/lekmask/Cash-zone/pull/330

## État des preuves CI — PR #332 (06/12/2026)

- HEAD audité de la PR : `8ebb44f065f25b16667e9c6a43f9130dd934ca4a`.
- Quality checks : SUCCESS, run [#47600990232](https://github.com/lekmask/Cash-zone/actions/runs/47600990232). Cela inclut `ux-smoke-check`, `owner-ui-smoke-check`, build, vérifications navigation OWNER, navigation UX/accessibilité, Deno type-check et garde-fous mémoire/Offerwall.
- Secret scan : SUCCESS, run [#47600990204](https://github.com/lekmask/Cash-zone/actions/runs/47600990204).
- GitHub Pages : artefact préparé avec succès, mais étape **Publish to GitHub Pages SKIPPED** dans run [#47600990196](https://github.com/lekmask/Cash-zone/actions/runs/47600990196). Ce run n'est donc pas une preuve de publication.
- Les contrôles CI restent des tests de source/build/smoke; aucun clic réel, navigateur iOS, Telegram iOS, VoiceOver ou test réseau physique n'est certifié.
- iPhone SE : PRÉPARÉ / NON EXÉCUTÉ.
- iPhone 13 : PRÉPARÉ / NON EXÉCUTÉ.
- Telegram Mini App réel : NON EXÉCUTÉ.
- Opérations OWNER sensibles, wallet/retraits, workers/scheduler et Blomp : EXCLUES de cette recette.

**Garantie de périmètre:** aucun changement de production, aucune migration, aucun déploiement, aucune écriture Supabase/Blomp, aucun secret consulté. Ce document est un inventaire de travail et un plan de preuve, pas un certificat de validation fonctionnelle.


## Complément d'audit — orchestration Contremaître (relevé du 2026-12-06)
- Relecture de `owner_agent_tasks`: la mission `f76b445e-53e9-46dc-b3f0-492ef7f3a98d`, « Audit complet des éléments cliquables — orchestration Contremaître », est toujours `REQUESTED`, `attempt_count=0`, `locked_by=null`, `started_at=null`, `completed_at=null`. Elle contient deux clés de ressources pour éviter les conflits. **DÉFAILLANT** pour l'attente de distribution automatique; la mission n'a jamais été prise en charge d'après ses champs d'exécution.
- État agrégé au même relevé: 1 tâche `REQUESTED`, 2 messages `QUEUED`, aucune ligne `PROCESSING` rapportée. Une requête complémentaire avec colonnes supposées `task_type/title/source_device` a échoué car `task_type` n'existe pas dans cette table; le relevé fiable a été refait avec `select * limit 3`.
- Edge Functions listées: `owner-control-agent` ACTIVE v26, `owner-agent-worker` ACTIVE v7, `owner-architecture-inspector` ACTIVE v10, `prediction-agent` ACTIVE v20, `memory-cloud` ACTIVE v2, `blomp-account-manager` ACTIVE v2. **ACTIVE = déployée**, pas preuve de traitement.
- Code du worker v7: exige `OWNER_AGENT_ENABLED=true`, token Bearer valide, profil OWNER, AAL2, espace OWNER canonique, inspection architecture réussie et permission `automation.workflow.run` avant `owner_agent_claim_task`; lease de 180 secondes. Si une porte échoue, aucune tâche n'est réservée.
- Code du Contremaître v26: les consignes embarquées déclarent les agents spécialisés « consultatifs et strictement en lecture seule », sans outil d'exécution, navigateur, shell, GitHub, Supabase ou cloud. Le Contremaître peut produire des analyses et rapports, mais ne peut pas lui-même effectuer l'audit d'exécution ou corriger les fichiers. Le worker constitue un autre chemin d'orchestration et ne prouve pas une délégation multi-agent autonome.
- Scheduler Cloudflare dans le dépôt: un handler `scheduled()` POST vers un endpoint existe. **NON TESTABLE** dans ce relevé: aucune preuve obtenue que le Cron Trigger distant est configuré, activé et qu'il reçoit des exécutions. Ne pas inférer l'activation à partir du fichier source.
- `owner-agent-command` code du dépôt: `submit`, `bridge_messages`, `status`, `events`, `transition` passent par le gateway, avec contrôle AAL2 et permissions selon l'action. Le dashboard ne touche pas directement aux tables privées. Cela reste une preuve statique, pas une preuve d'exécution du canal.
- Écart d'architecture à résoudre avant de promettre une délégation complète: soit fournir au Contremaître des outils strictement bornés avec validation et audit, soit conserver le modèle consultatif et demander à un orchestrateur outillé de créer/exécuter les sous-missions. Ne jamais donner au modèle un accès direct large à la base, aux secrets ou à la production.
- Aucun appel à `owner-agent-worker`, `owner-control-agent` ou `verify-roundtrip` n'a été effectué dans ce relevé; aucun état de file n'a été muté.

## Automatisation complémentaire — inventaire JSX des interactions

- Nouveau script : scripts/ui-interaction-inventory.mjs.
- Parcourt tous les fichiers .jsx/.tsx sous src avec un scanner source sans dépendance de parsing supplémentaire; recense les éléments interactifs et les attributs d'événement React.
- Échoue sur les handlers JSX absents, vides ou non exécutables; signale séparément les contrôles non natifs sans rôle/focus explicite et les boutons potentiellement sans action.
- Branché dans package.json (test:ui-interactions) et dans .github/workflows/quality-checks.yml.
- Premier passage CI : ÉCHEC sur l'import ESM TypeScript (namespace default absent); correction de l'import appliquée dans un commit ultérieur. Ne pas annoncer le nouveau passage réussi avant la conclusion CI.
- Limite : analyse AST statique, pas navigateur, pas preuve d'appel réseau, pas validation des résultats métier, pas test physique iPhone ou Telegram. Les warnings sont à examiner manuellement, sans transformer automatiquement tous les contrôles en défauts.

État appareil conservé séparément : iPhone SE PRÉPARÉ / NON EXÉCUTÉ; iPhone 13 PRÉPARÉ / NON EXÉCUTÉ; Telegram iOS réel NON EXÉCUTÉ.

## Résultat CI du scanner source — HEAD 8f84c93

- Quality checks push run 47612173022 : SUCCESS.
- Quality checks PR run 47612177432 : SUCCESS.
- Secret scan run 47612177453 : SUCCESS.
- Pages build run 47612177466, job 145964093811 : SUCCESS; publication job 145964162247 : SKIPPED.
- Scanner : 12 fichiers JSX/TSX parcourus, 358 éléments interactifs natifs recensés, 309 handlers recensés (192 Click, 80 Change, 6 Notice, 1 Navigate, 28 Submit, 2 MouseDown), 0 handler vide/non exécutable, 0 avertissement après prise en compte des boutons submit natifs dans les formulaires.
- Le contrôle est statique; il ne prouve pas les actions réseau/métier ni les tests physiques.

## Cartographie des actions extraite du CI

Le rapport complet des 309 handlers, avec fichier, ligne, événement, type d'action et expression d'action, est versionné ici :
docs/audit/2026-12-06-ui-interaction-inventory.json

Résumé du run 47613855068 : 91 références de fonction/prop et 218 callbacks inline; 192 Click, 80 Change, 6 Notice, 1 Navigate, 28 Submit, 2 MouseDown. Aucun handler vide et aucun avertissement statique. Les références de fonction/prop doivent encore être reliées à leur implémentation ou au contrat de prop; la cartographie n'exécute pas le code.

## Vérification des références directes

Le rapport JSON inclut maintenant un contrôle source heuristique des références de fonction/prop : 91 occurrences sur 79 paires fichier/symbole; 91/91 correspondent à une déclaration de fonction, variable, import ou prop destructurée dans le même fichier; 0 référence non résolue. Ce contrôle n'est pas un type-checker et ne prouve pas l'exécution runtime.
