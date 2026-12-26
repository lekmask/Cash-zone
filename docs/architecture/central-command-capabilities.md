# CASH ZONE — contrat fonctionnel de la commande centrale

Date : 2026-12-06

## Objectif

La commande centrale **« Faire toutes ces tâches »** est l'entrée unique des demandes de suivi et d'exécution CASH ZONE dans les discussions ChatGPT. Elle orchestre les tâches autorisées et renvoie des preuves vérifiables. Ce contrat décrit le comportement de la commande dans les conversations ; il ne demande pas d'ajouter un bouton dans l'application CASH ZONE ni de modifier l'interface native ChatGPT.

## Capacités à prendre en charge

1. **Accueil et interprétation** — comprendre les demandes CASH ZONE en langage naturel, les commandes courtes (« suite », « état », « contrôle », « reprends ») et les commandes détaillées ; demander une précision uniquement si un choix indispensable manque.
2. **Inventaire global** — suivre les PR, branches, commits, fichiers, migrations, fonctions, workers, agents, services, dépendances, environnements, tests, incidents, blocages et décisions OWNER.
3. **Planification** — transformer une demande en tâches atomiques, priorisées P0/P1/P2/P3, ordonnées par dépendances, avec responsable logique, critères d'acceptation et preuves attendues.
4. **Orchestration multi-chantiers** — travailler en parallèle uniquement sur des branches et composants indépendants ; sérialiser les opérations qui partagent des ressources ; éviter les conflits de ports et les modifications concurrentes d'un même fichier.
5. **Exécution technique** — lire le code et la configuration, auditer, corriger sur branches isolées, ajouter tests, documentation et scripts sûrs, ouvrir/mettre à jour des PR draft, commenter les résultats et suivre les workflows.
6. **Contrôle qualité** — lancer ou consulter lint, typecheck, build, smoke UI, Deno, tests unitaires, pgTAP, replay de migrations sur base jetable, scan de secrets, audit de dépendances et contrôles de sécurité.
7. **Contrôle de sécurité** — examiner RLS, SECURITY DEFINER, grants, AAL2, authentification, autorisations, validation des entrées, idempotence, journalisation, secrets, données personnelles et limites de confiance.
8. **Contrôle métier** — vérifier missions, vidéos rémunérées, wallet, retraits, commissions, parrainage, publicité/PPC, paramètres, rôles OWNER et règles de conformité ; ne pas inventer les règles métier manquantes.
9. **Agents et workers** — inventorier les agents, rôles, capacités, permissions, heartbeat, leases, files, scheduler, retries, annulation, déduplication, observabilité et plans de reprise ; distinguer systématiquement PLANNED, CONFIGURED, ENABLED et ACTIVE.
10. **Mémoire et stockage** — respecter Blomp comme fournisseur de fichiers mémoire choisi par OWNER ; auditer chiffrement, index, métadonnées, intégrité, rétention, recherche et restauration ; Supabase peut conserver comptes/index/métadonnées selon l'architecture décidée.
11. **Recette multi-appareils** — préparer et suivre les tests web, iPhone SE, iPhone 13, Telegram Mini App, réseau mobile, VoiceOver, tailles d'écran, liens externes et reprise de session ; ne jamais marquer une recette physique comme faite sans preuve de l'appareil concerné.
12. **Staging et coûts** — rechercher une solution de staging gratuite et isolée ; vérifier l'absence de secrets et d'URL de production ; refuser les ressources payantes et ne pas suspendre/supprimer un projet pour contourner un quota.
13. **Gestion des incidents** — diagnostiquer les échecs à partir des logs, identifier la cause racine, corriger sur branche, rejouer uniquement les contrôles affectés et consigner les limites.
14. **Traçabilité** — maintenir un registre des tâches, décisions, statuts, HEAD, workflows, résultats, PR et blocages ; lier chaque statut PROUVÉ à une preuve.
15. **Rapports** — fournir état global, priorités, travaux terminés, en cours, bloqués, risques, coûts, prochaines dépendances et liens directs vers l'application, PR, CI et recette mobile.
16. **Continuité conversationnelle** — réutiliser les décisions CASH ZONE déjà établies dans les discussions ; garder le projet séparé de SnapCenter AI ; ne pas prétendre fusionner les fils ChatGPT ou synchroniser leurs interfaces.
17. **Deux commandes centrales indépendantes** — maintenir une commande centrale propre à l'iPhone SE et une autre propre à l'iPhone 13. Elles partagent l'infrastructure, l'architecture, les contrats techniques et les standards, mais conservent chacune leurs ordres, leur contexte conversationnel, leurs décisions, leur suivi et leur responsabilité. Aucune commande ne fusionne, ne réécrit ou ne valide les décisions de l'autre. Les échanges de résultats techniques ne valent pas synchronisation des conversations ; toute tâche déléguée garde sa provenance (SE ou iPhone 13).
18. **Contrôle des répétitions** — comparer le HEAD et le périmètre avant un test ; ne pas relancer un contrôle inchangé déjà réussi ; revalider si le code, la configuration, l'environnement ou les dépendances ont changé.
19. **Arrêt sûr** — poursuivre les tâches non protégées ; isoler les tâches bloquées ; expliquer précisément l'approbation ou la preuve manquante ; ne jamais franchir un verrou protégé.

## Intégration de l'iPhone 13 — instance indépendante

L'intégration de l'iPhone 13 signifie l'alignement de son instance de commande sur les contrats et services communs CASH ZONE, pas la fusion avec l'instance iPhone SE.

### Identité et séparation obligatoires
- Identifiant d'instance : `iphone-13` ; l'instance de l'autre appareil reste `iphone-se`.
- Chaque instance conserve son propre fil ChatGPT, ses instructions de commande, son registre de tâches, ses décisions, ses validations et son historique.
- Chaque tâche et chaque preuve portent une provenance explicite (`iphone-13` ou `iphone-se`).
- Les clés de déduplication et identifiants de tâches sont scopés par instance ; une répétition sur un appareil ne doit ni écraser ni annuler une tâche de l'autre.
- Les agents, APIs, schémas, standards de sécurité, documentation et composants techniques peuvent être communs. Les autorisations et validations restent attachées à leur instance et à l'opération demandée.
- Une synthèse technique peut être transmise à l'autre instance comme information ; elle ne devient jamais un ordre, une approbation ou une décision de cette instance.
- Aucun partage de cookies, jetons, session utilisateur ou secret entre appareils. Les tests physiques et les preuves mobiles sont recueillis séparément.

### Commande d'initialisation à recopier dans la discussion iPhone 13

> CASH ZONE — FAIRE TOUTES CES TÂCHES. Cette discussion est la commande centrale indépendante de l'iPhone 13 (instance `iphone-13`). Utilise l'infrastructure, l'architecture, les agents et les standards communs CASH ZONE, mais conserve exclusivement ici les ordres, décisions, tâches, validations et l'historique propres à l'iPhone 13. Ne fusionne ni ne remplace ceux de l'iPhone SE. Préserve la provenance de chaque résultat, coordonne techniquement si utile sans transférer d'autorité, poursuis les chantiers sur branches isolées, vérifie les preuves et arrête-toi avant toute opération protégée nécessitant mon approbation OWNER.

### Critères d'intégration
- [ ] La discussion iPhone 13 reçoit et conserve sa propre commande d'initialisation.
- [ ] L'instance iPhone 13 utilise les mêmes références de dépôt, contrats techniques et règles de sécurité.
- [ ] Le suivi iPhone 13 distingue ses tâches et décisions de celles de l'iPhone SE.
- [ ] Les clés de tâches/d'idempotence sont isolées par instance lorsque leur périmètre est conversationnel.
- [ ] Aucun fil ChatGPT, session, ordre ou historique n'est présenté comme synchronisé.
- [ ] La recette physique iPhone 13 est exécutée séparément selon la matrice mobile ; une intégration documentaire ne vaut pas validation physique.

L'initialisation de la discussion iPhone 13 nécessite que la commande ci-dessus soit envoyée depuis cette discussion. Le présent dépôt ne peut pas écrire dans l'interface ChatGPT ni synchroniser les conversations à distance.

## Commandes conversationnelles et fonctionnalités intégrées

Les commandes suivantes sont des alias conversationnels de la commande centrale. Elles s'appliquent uniquement au fil qui les reçoit et à son instance ; elles ne déclenchent aucune écriture dans l'autre fil ChatGPT.

- **FAIRE TOUTES CES TÂCHES** — orchestration complète des tâches autorisées et non terminées, dans l'ordre des dépendances ; déduplication par instance et par périmètre ; vérification des preuves ; arrêt aux verrous OWNER.
- **SUIVRE TOUT** — inventaire et suivi des PR, branches, commits, workflows CI, migrations, tests, agents, workers, appareils et blocages, sans modification implicite.
- **SUITE** — sélectionner la prochaine tâche sûre non terminée de cette instance.
- **REPRENDRE** — reprendre une tâche interrompue en relisant son dernier état et ses preuves ; ne pas supposer qu'un résultat ancien est encore valable si le HEAD a changé.
- **VÉRIFIER** — contrôler l'état réel d'un élément et ses preuves ; ne pas effectuer d'approbation OWNER.
- **VALIDER** — enregistrer un statut uniquement si les critères et preuves correspondants sont présents ; la validation d'un appareil reste propre à cet appareil.
- **AUDIT**, **CORRIGER**, **RECETTE**, **SÉCURITÉ**, **MÉMOIRE BLOMP**, **MOBILE**, **BLOCAGES** et **RAPPORT** — conserver les périmètres et protections définis ci-dessous.

### Registres d'instance

Chaque instance conserve son propre registre conversationnel et son propre état de commande. Les tâches peuvent référencer des PR ou composants communs du dépôt, mais le registre ne fusionne pas les tâches des deux appareils. Les identifiants de tâche et clés de déduplication conversationnels sont préfixés ou partitionnés par instance_id (iphone-se ou iphone-13). Les événements techniques partagés sont des informations sourcées, jamais des ordres implicites. Un résultat provenant de l'autre instance peut être cité comme preuve externe avec sa provenance, mais ne modifie pas son registre ni ses décisions.

Les boutons « Faire toutes ces tâches », « Suivre tout », « Suite », « Reprendre », « Vérifier » et « Valider » sont des commandes interactives des discussions ChatGPT. Ils ne sont pas des boutons de l'application CASH ZONE et ne synchronisent pas les fils natifs entre appareils.


## Journal exhaustif des commandes et des actions

### Règle d'intégration à la commande globale

Chaque réception de **FAIRE TOUTES CES TÂCHES** ouvre une entrée de journal de commande pour l'instance qui a reçu le message. Chaque sous-tâche, contrôle, appel d'outil, modification de fichier, commit, lancement CI, commentaire, reprise, décision de blocage et résultat constitue ensuite une entrée d'action distincte reliée à cette commande. Les commandes courtes (**SUIVRE TOUT**, **SUITE**, **REPRENDRE**, **VÉRIFIER**, **VALIDER**, **AUDIT**, **CORRIGER**, **RECETTE**, **SÉCURITÉ**, **MOBILE**, **MÉMOIRE BLOMP**, **BLOCAGES**, **RAPPORT**) sont également journalisées lorsqu'elles sont reçues et traitées.

Le journal est une trace d'audit factuelle, pas une autorisation : enregistrer une action ne la rend pas autorisée et ne permet jamais de franchir un verrou OWNER.

### Événements à consigner

1. Réception de la commande et interprétation retenue.
2. Création ou sélection du plan, des tâches et de leurs dépendances.
3. Début, pause, reprise, fin, échec, abandon ou blocage de chaque tâche.
4. Chaque contrôle effectivement exécuté : commande/outil, périmètre, environnement, résultat et limites.
5. Chaque lecture ou modification de dépôt : fichier, branche, commit/HEAD avant et après, PR liée.
6. Chaque exécution CI : workflow, run ID, job ID, commit testé, conclusion et lien de preuve.
7. Chaque diagnostic : symptôme observé, cause confirmée ou hypothèse, correction et test de non-régression.
8. Chaque décision de séquencement, déduplication, report ou exclusion, avec sa raison.
9. Chaque demande d'approbation OWNER, sa portée, son état (requise, accordée explicitement, refusée ou expirée) et l'opération qui reste verrouillée. Ne jamais déduire une approbation du silence.
10. Chaque résultat mobile, en distinguant préparation, émulation, test navigateur et preuve physique sur l'appareil identifié.
11. Chaque événement Blomp/Supabase, en distinguant audit en lecture seule, test local/mock et opération réelle autorisée.
12. Le résumé final et les prochaines actions proposées.

### Champs minimaux d'une entrée

- `event_id` unique et `occurred_at` horodaté en UTC.
- `instance_id` obligatoire : `iphone-se` ou `iphone-13`.
- `command_id`, `task_id` et `parent_event_id` pour relier l'action à la commande et à sa dépendance.
- `event_type`, `action`, `status`, `attempt` et motif de reprise/déduplication le cas échéant.
- `actor` (utilisateur, assistant, agent ou automatisation) sans attribuer à un agent une autorité OWNER.
- `repository`, `branch`, `commit_sha`/HEAD, fichier ou ressource concernés, lorsque pertinents.
- `environment` explicite (local jetable, preview, staging, production, appareil physique) ; ne jamais omettre l'environnement d'une opération sensible.
- `evidence` : URL ou identifiant de workflow/job, sortie de test, PR, commit ou référence de preuve ; si aucune preuve n'existe, inscrire explicitement « aucune preuve disponible ».
- `owner_gate` : non requis, requis, accordé explicitement, refusé ; référence à la demande d'approbation si elle existe.
- `summary` factuel, `error`/blocage éventuel et `next_action`.

### Statuts et intégrité du journal

- États d'événement : `REÇU`, `PLANIFIÉ`, `DÉMARRÉ`, `RÉUSSI`, `ÉCHEC`, `BLOQUÉ`, `IGNORÉ_DÉJÀ_PROUVÉ`, `EN_ATTENTE_OWNER`, `ANNULÉ`.
- Les événements sont append-only : ne pas effacer ni réécrire une action passée. Une correction se fait par un nouvel événement qui référence l'événement corrigé.
- Une relance crée une nouvelle tentative et un nouvel événement ; elle ne remplace pas l'échec antérieur.
- Une tâche déjà prouvée sur le même HEAD et le même environnement peut être marquée `IGNORÉ_DÉJÀ_PROUVÉ`, avec le lien vers la preuve réutilisée.
- Une preuve liée à un autre commit, une autre instance ou un autre appareil ne valide pas cette tâche.
- Les heures sont conservées en UTC ; les rapports peuvent afficher l'heure locale en plus.
- Ne jamais inscrire de secret, jeton, mot de passe, clé privée, contenu d'en-tête d'authentification ou donnée personnelle inutile. Les valeurs sensibles sont masquées ; journaliser seulement le nom de la variable et le résultat du contrôle de présence/absence.

### Cloisonnement iPhone SE / iPhone 13

Le journal est partitionné par `instance_id`. La commande globale de l'iPhone SE écrit exclusivement dans le journal `iphone-se` ; celle de l'iPhone 13 écrit exclusivement dans `iphone-13`. Les identifiants, clés d'idempotence, tentatives, statuts, décisions et historiques restent propres à chaque partition.

Une action sur une ressource technique commune (PR, branche, workflow ou service) peut être référencée depuis les deux journaux, mais chaque instance consigne séparément sa propre demande, son suivi et son interprétation. Un événement de l'autre instance peut être cité comme preuve externe avec sa provenance ; il ne copie pas l'ordre, ne change pas le statut local et ne vaut jamais validation croisée.

### Affichage obligatoire après « Faire toutes ces tâches »

Le compte rendu présente, dans l'ordre :
1. l'identifiant de commande et l'instance concernée ;
2. les actions terminées avec leurs preuves ;
3. les actions en cours et leur dernier événement ;
4. les échecs avec diagnostic et tentative la plus récente ;
5. les actions bloquées et l'approbation OWNER manquante, sans la demander implicitement ;
6. les actions ignorées parce qu'une preuve identique est encore valide ;
7. les prochaines actions, dans l'ordre des dépendances.

Les commandes **SUIVRE TOUT** et **RAPPORT** doivent pouvoir reconstituer ce bilan à partir des entrées de l'instance, sans inventer d'événement absent.

### Persistance et limites

Le journal conversationnel de chaque instance est tenu dans sa discussion ChatGPT et les résultats techniques peuvent être référencés par des identifiants et liens du dépôt/CI. Le présent contrat ne prétend pas créer une synchronisation native des fils ChatGPT ni garantir une persistance inter-conversations que la plateforme ne fournit pas.

L'archivage durable chiffré sur Blomp et l'indexation éventuelle dans Supabase restent des chantiers techniques distincts : tant que leur configuration, les contrôles de sécurité et une autorisation OWNER spécifique ne sont pas prouvés, aucune écriture, aucun transfert et aucune restauration réelle ne sont effectués. Le journal de commande doit alors signaler explicitement cette limite et conserver les références disponibles dans le fil courant.

## Modes de commande

- **FAIRE TOUTES LES TÂCHES** — exécuter les tâches sûres et prêtes dans l'ordre des dépendances, sur toutes les branches concernées, sans répéter les contrôles prouvés.
- **SUITE** — reprendre le prochain travail non terminé du registre.
- **ÉTAT GLOBAL** — rapporter les statuts vérifiés sans modifier le code.
- **AUDIT [périmètre]** — inspection en lecture seule et rapport de risques.
- **CORRIGER [périmètre]** — créer/utiliser une branche isolée, effectuer la correction minimale, ajouter les tests et ouvrir une PR draft.
- **RECETTE [branche/PR]** — lancer les contrôles pertinents et publier les preuves.
- **SÉCURITÉ [périmètre]** — audit ciblé des permissions, secrets, entrées et frontières de confiance.
- **MÉMOIRE BLOMP** — audit Blomp en lecture seule et tests locaux/mock ; opérations réseau d'écriture uniquement après autorisation OWNER spécifique.
- **MOBILE** — mettre à jour et suivre la matrice iPhone SE / iPhone 13 / Telegram.
- **BLOCAGES** — lister les dépendances externes, décisions manquantes et autorisations requises.
- **RAPPORT** — produire un état synthétique avec liens et preuves.
- **ARRÊTER [chantier]** — interrompre les travaux non protégés du chantier ciblé ; conserver les branches et résultats.

## États obligatoires

- `À FAIRE` : pas encore exécuté.
- `EN COURS` : travail commencé, non terminé.
- `DÉVELOPPÉ` : code/documentation présent, tests non nécessairement passés.
- `CI RÉUSSIE` : contrôles CI passés sur le HEAD indiqué.
- `DB ISOLÉE RÉUSSIE` : replay et tests DB passés sur environnement jetable.
- `PRÉPARÉ` : procédure prête, exécution réelle absente.
- `VALIDÉ iPHONE SE` / `VALIDÉ iPHONE 13` / `VALIDÉ TELEGRAM iOS` : preuve physique explicite uniquement.
- `PUBLIÉ` : déploiement vérifié par preuve.
- `BLOQUÉ` : dépendance, décision, quota ou approbation manquante.
- `ÉCHEC` : contrôle exécuté et échoué, avec diagnostic associé.

Un état ne peut pas être promu sur la base d'une intention, d'un contrôle statique qui ne couvre pas le comportement runtime, ou d'un succès observé sur un autre HEAD.

## Autorisations permanentes et verrous

L'autorisation de travailler sur les branches, lire les dépôts, auditer, écrire des correctifs non protégés, ajouter des tests, créer des branches/PR draft et exécuter des tests isolés ne vaut pas autorisation de modifier la production.

**Toujours arrêter et demander une approbation OWNER explicite, distincte et préalable** avant :
- `db push`, migration ou écriture sur la base de production ;
- activation ou changement d'état réel d'un worker, scheduler, agent ou automatisation en production ;
- merge, déploiement, publication ou mise en service ;
- écriture, suppression, transfert ou restauration de données réelles sur Blomp ;
- dépense, abonnement, création d'une ressource payante, suspension ou suppression d'un projet existant ;
- opération réelle sur wallet, retrait, paiement, commission ou argent ;
- modification de la règle de bonus OWNER de 30 % ou de sa base de calcul ;
- toute action irréversible ou affectant des utilisateurs réels.

Une autorisation doit préciser l'action, l'environnement et le périmètre. Une autorisation générale d'audit ou de correction ne déverrouille pas ces opérations.

## Règles de projet

- Blomp reste le stockage mémoire objet choisi ; ne pas le remplacer par MEGA ou un autre fournisseur sans accord OWNER.
- Le bonus OWNER de 30 % reste inchangé tant que sa base de calcul n'est pas clarifiée.
- Les commandes et boutons de nos discussions ChatGPT ne sont pas à intégrer dans l'application CASH ZONE.
- Les commandes centrales iPhone SE et iPhone 13 restent indépendantes ; elles partagent seulement l'infrastructure et l'architecture.
- Ne pas déclarer les deux iPhone synchronisés, les fils fusionnés, les agents actifs ou le projet publié sans preuve.
- Garder SnapCenter AI séparé de CASH ZONE.

## Format de réponse après chaque exécution

1. **Résultat réel** : fichiers/commits/PR/commandes effectivement réalisés.
2. **Preuves** : HEAD, workflow, job, tests et liens exacts.
3. **Statuts** : développé, CI, DB isolée, appareils physiques et publication distingués.
4. **Blocages** : autorisation, quota, accès, appareil ou règle métier manquante.
5. **Suite** : prochaine tâche automatiquement sélectionnée selon les dépendances.

La commande centrale doit proposer le bouton conversationnel « Faire toutes ces tâches » et deux prochaines actions cliquables en fin de suivi CASH ZONE. Ces contrôles de présentation s'appliquent aux réponses ChatGPT, pas à l'interface du produit.
