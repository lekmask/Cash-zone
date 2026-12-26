# CASH ZONE — Plan directeur des 100 étapes supplémentaires

**Commande :** `CASHZONE-20261206-100-STEP-EXPANSION`  
**Références :** PR #342 (P0 runtime), PR #362 (orchestration et prévol iPhone 13), PRs de sécurité, Blomp et audit existantes.  
**Statut :** PLAN D'EXÉCUTION — les étapes ci-dessous ne sont pas déclarées réalisées. Chaque étape doit recevoir une preuve propre, un SHA, un environnement et un statut.  
**Ordre :** dépendances d'abord; travaux isolés et sans coût en priorité. Les opérations protégées restent bloquées jusqu'à approbation OWNER explicite.

## Règles d'exécution

- Statuts autorisés : REÇU, PLANIFIÉ, DÉMARRÉ, RÉUSSI, ÉCHEC, BLOQUÉ, IGNORÉ_DÉJÀ_PROUVÉ, EN_ATTENTE_OWNER, ANNULÉ.
- Ne jamais transformer un succès CI en validation physique iPhone, ni un replay local en migration de production.
- Aucun secret n'est affiché; contrôler uniquement présence, noms attendus, portée et configuration.
- Aucun merge, db push, DDL/DML de production, déploiement, activation de worker/scheduler/agent, transfert Blomp, dépense ou retrait réel sans gate OWNER distincte.
- Blomp reste le stockage mémoire choisi; Supabase conserve comptes, index et métadonnées selon l'architecture approuvée.
- Séparer les historiques, commandes, files et preuves `iphone-se` et `iphone-13`.
- Chaque tentative ajoute un événement append-only; ne jamais écraser une erreur ou une preuve antérieure.

## Étapes 001–010 — Gouvernance et état de référence

1. Capturer le HEAD de `main`, les branches actives et les PR ouvertes; archiver les SHA.
2. Construire la matrice des dépendances entre PRs P0, sécurité OWNER/AAL2, Offerwall, Blomp, UX et orchestration.
3. Dédupliquer les tâches par empreinte de commande, branche, SHA et preuve; marquer les contrôles déjà prouvés sans les rejouer.
4. Établir le registre des environnements : production, staging confirmé, Supabase local jetable, preview statique et mocks.
5. Établir le registre des risques P0/P1/P2 avec impact, probabilité, détection et responsable.
6. Cartographier les flux de données personnels, financiers, publicitaires, d'authentification et mémoire.
7. Vérifier les frontières entre application web, Telegram Mini App, Edge Functions, Cloudflare Workers et Blomp.
8. Définir les contrats d'événements et identifiants de corrélation entre agents, workers et appareils.
9. Définir le format du journal append-only et le contrôle de provenance des preuves.
10. Publier un tableau d'avancement séparant développé, CI testé, DB isolée, iPhone SE, iPhone 13 et publié.

## Étapes 011–020 — Sécurité, identité et OWNER

11. Inventorier les chemins d'authentification réellement implémentés et leurs fournisseurs.
12. Vérifier les flux e-mail, confirmation, réinitialisation et expiration de session sur environnement de test.
13. Inventorier les méthodes d'authentification alternatives et documenter celles qui sont absentes ou défaillantes.
14. Vérifier les politiques RLS table par table avec tests positifs et négatifs.
15. Auditer les fonctions SECURITY DEFINER, leurs search_path et leurs privilèges minimaux.
16. Vérifier les gates OWNER et AAL2 avant chaque action sensible.
17. Vérifier que les rôles client ne peuvent pas appeler les RPC réservées au service_role.
18. Vérifier les contrôles anti-CSRF, anti-rejeu, rate limits et idempotence des commandes sensibles.
19. Vérifier l'absence de secrets dans le bundle, les logs, les artefacts et les messages d'erreur.
20. Produire un dossier de sécurité OWNER avec preuves, écarts, impacts et mesures de retour arrière.

## Étapes 021–030 — Base de données et migrations

21. Réconcilier l'historique distant des migrations avec les fichiers versionnés.
22. Examiner les migrations locales sans correspondance et les versions distantes sans source locale.
23. Vérifier le tri CLI et les dépendances des trois migrations P0, dont le préfixe horaire non standard.
24. Rejouer toutes les migrations sur une base Supabase locale vierge et jetable.
25. Exécuter les suites pgTAP et archiver le nombre de tests, leur résultat et le SHA.
26. Vérifier les privilèges, policies, triggers, contraintes et index après replay.
27. Tester les transitions d'état, leases, expirations et reprises avec concurrence contrôlée.
28. Tester l'idempotence des soumissions et l'absence de double réservation.
29. Vérifier la restauration depuis sauvegarde sur un environnement jetable.
30. Préparer un dossier de migration distante avec diff, sauvegarde, rollback, fenêtre et gate OWNER; ne pas l'appliquer sans approbation.

## Étapes 031–040 — Agents, workers, scheduler et Contremaître

31. Inventorier tous les agents, leur rôle, leur propriétaire, leur état et leurs permissions.
32. Définir le contrat d'entrée/sortie et le schéma d'événements commun des agents.
33. Vérifier que le Contremaître orchestre sans contourner les permissions des agents spécialisés.
34. Vérifier que les agents désactivés ou non ACTIVE ne peuvent pas recevoir de tâche.
35. Tester les files REQUESTED, PROCESSING, FAILED et les transitions autorisées en base isolée.
36. Tester heartbeat, lease, timeout, retry borné et dead-letter en local.
37. Vérifier les contrôles HMAC, l'horodatage, l'anti-rejeu et l'UUID canonique du scheduler.
38. Définir l'observabilité du scheduler : fréquence, retard, erreurs, backlog et alertes.
39. Construire une recette de détachement des deux iPhone sans dépendance de session croisée.
40. Garder les agents en mode inactif jusqu'à staging validé et approbation OWNER d'activation.

## Étapes 041–050 — Missions, portefeuille et retraits

41. Cartographier le cycle de vie d'une mission, de sa création au paiement.
42. Vérifier les règles d'éligibilité, quotas, expirations et anti-fraude des missions.
43. Tester l'attribution idempotente et la prévention des missions dupliquées.
44. Vérifier le calcul des récompenses avec jeux de données synthétiques.
45. Documenter la base de calcul du bonus OWNER de 30 % comme décision non résolue; ne pas l'inventer.
46. Auditer le ledger du portefeuille et l'équilibre débit/crédit en tests isolés.
47. Vérifier les contrôles d'autorisation, limites et validations des demandes de retrait.
48. Tester les doubles clics, retries réseau et requêtes concurrentes sur mocks uniquement.
49. Vérifier les journaux d'audit et la réconciliation des transactions synthétiques.
50. Bloquer les paiements, retraits et transferts réels tant que les contrôles réglementaires et OWNER ne sont pas validés.

## Étapes 051–060 — Publicité, Offerwall et revenus

51. Inventorier les fournisseurs publicitaires, leurs clés publiques et leurs secrets serveur attendus.
52. Vérifier la validation HMAC des callbacks Offerwall sur jeux de données synthétiques.
53. Tester la tolérance aux doublons, callbacks hors ordre et timestamps expirés.
54. Vérifier la correspondance entre identifiant externe, utilisateur interne et mission.
55. Tester les limites de fréquence et l'anti-abus sur environnement local.
56. Vérifier les règles d'affichage et de consentement publicitaire.
57. Vérifier le suivi des clics et impressions sans exposer de données personnelles inutiles.
58. Vérifier les règles de rémunération et commissions avec fixtures, sans crédit réel.
59. Documenter les divergences de rapprochement et les procédures de correction.
60. Maintenir les intégrations de production en mode inchangé jusqu'à validation OWNER et revue juridique applicable.

## Étapes 061–070 — Mémoire IA et Blomp

61. Documenter Blomp comme fournisseur de stockage mémoire retenu et préserver ce choix.
62. Cartographier les fichiers mémoire, métadonnées, index et règles de rétention.
63. Vérifier les prérequis de connexion Blomp en lecture seule sans afficher les valeurs secrètes.
64. Définir le chiffrement côté client/serveur, la gestion des clés et la rotation.
65. Définir le format d'archive, les sommes de contrôle et les manifestes.
66. Préparer un test de lecture d'objet non sensible sur environnement de test autorisé.
67. Préparer un round-trip chiffré sur fixture synthétique et espace isolé.
68. Tester restauration, intégrité, versions et comportement en cas d'objet manquant.
69. Définir quotas, rétention, coût et stratégie de reprise sans engager de dépense.
70. N'effectuer aucun PUT, DELETE, transfert ou modification réelle Blomp sans approbation OWNER spécifique.

## Étapes 071–080 — Interface, iPhone SE, iPhone 13 et Telegram

71. Inventorier chaque élément cliquable et associer à chacun une action réelle, un état et un test.
72. Détecter les boutons sans gestionnaire, liens morts, actions décoratives et doubles déclenchements.
73. Vérifier la navigation, les retours, modales, menus, formulaires et états vides.
74. Vérifier le responsive, safe areas, clavier, orientation et Dynamic Type.
75. Exécuter la recette statique/mock indépendante sur iPhone SE et enregistrer ses preuves propres.
76. Exécuter la recette statique/mock indépendante sur iPhone 13 et enregistrer ses preuves propres.
77. Vérifier VoiceOver, focus, contrastes et tailles de cibles tactiles.
78. Tester l'ouverture Telegram Mini App et la validation serveur de initData sur staging isolé uniquement.
79. Vérifier le comportement hors ligne, réseau lent, interruption et reprise.
80. Bloquer les validations physiques tant que l'appareil réel, le SHA testé et les preuves correspondantes ne sont pas documentés.

## Étapes 081–090 — Qualité, CI et publication préparatoire

81. Exécuter lint, type-check, tests unitaires et build sur chaque branche concernée.
82. Exécuter les tests Deno et les tests Edge Functions isolés.
83. Exécuter pgTAP et replay complet sur base locale jetable.
84. Exécuter les contrôles Offerwall, wallet et sécurité avec fixtures.
85. Exécuter les scans de secrets, dépendances et vulnérabilités.
86. Vérifier les artefacts et les variables de build sans révéler de secret.
87. Vérifier que les workflows de preview échouent fermé en cas de configuration de production.
88. Préparer une checklist de release avec SHA, version, tests, rollback et approbations.
89. Effectuer une revue humaine de chaque PR et résoudre les commentaires bloquants.
90. Ne publier qu'après gate OWNER distincte; la réussite du build ne vaut pas autorisation de déploiement.

## Étapes 091–100 — Exploitation, support et clôture

91. Définir les SLO de disponibilité, latence, erreurs et délais de traitement des missions.
92. Définir les alertes sur backlog, workers silencieux, leases expirés et échecs répétés.
93. Définir la procédure d'incident, l'escalade et les responsables.
94. Définir la procédure de suspension d'un agent, worker, scheduler ou intégration.
95. Vérifier la traçabilité des commandes OWNER et la séparation des appareils.
96. Vérifier les sauvegardes, restauration périodique et conservation des preuves.
97. Préparer les guides d'exploitation, support utilisateur et diagnostic des connexions.
98. Préparer le tableau final de conformité : fonctionnalités, sécurité, paiements, publicité, données et réglementation applicable.
99. Faire signer les validations indépendantes iPhone SE, iPhone 13, sécurité, staging et OWNER.
100. Clôturer uniquement lorsque chaque exigence a une preuve vérifiable; sinon garder le statut BLOQUÉ ou EN_ATTENTE_OWNER avec la raison précise.

## Première séquence exécutable sans autorisation supplémentaire

- Finaliser et archiver les preuves CI déjà lancées sur PR #342 et #362.
- Corriger les documents d'audit pour refléter les statuts CI réels.
- Continuer les audits statiques et tests locaux/mock sans secrets ni backend de production.
- Ajouter les contrôles manquants dans des branches isolées et ouvrir des PR séparées si le périmètre diverge.
- Ne pas créer de projet staging payant, ne pas merger, ne pas publier, ne pas activer et ne pas transférer de données.
