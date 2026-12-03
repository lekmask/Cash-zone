# CASH ZONE — Essaim OWNER de 200 spécialistes IA

Date : 2026-12-03  
Issue : #93  
Base d'analyse : `main` au commit `70b68c15889bdc3fe26ba1b51716dfe68cc32e89`

## 1. Décision d'architecture

CASH ZONE disposera de **200 spécialistes logiques mobilisables**, répartis sur les domaines métiers et techniques du projet. Ce nombre décrit le catalogue/capacité de travail, **pas 200 appels de modèles simultanés** ni 200 processus qui tournent en permanence.

L'essaim est piloté par un orchestrateur central. Les spécialistes sont des profils de tâche sans mémoire privée persistante. À chaque exécution, un spécialiste reçoit un paquet de contexte partagé, versionné et autorisé, produit un résultat lié à une tâche, puis termine. Il ne conserve pas d'état conversationnel individuel entre les tâches.

Le but est d'obtenir une capacité d'équipe importante sans transformer l'infrastructure, le budget IA ou Supabase en point de défaillance.

## 2. État actuel constaté sur main

- Le manifeste `supabase/functions/_shared/owner-agent-domains.json` contient 19 spécialistes.
- `owner-architecture-inspector` synchronise le manifeste dans `owner_agent_specialists` et crée des snapshots de métadonnées de l'architecture et de la base.
- `owner-control-agent` exécute 5 responsables, chacun avec 2 sous-agents, et sélectionne jusqu'à 12 spécialistes métier selon les mots-clés.
- Les sous-agents et les spécialistes sélectionnés sont lancés par des `Promise.all` distincts. Il peut y avoir au moins 22 appels de modèle simultanés au démarrage, avec chevauchement possible des synthèses de responsables ; la limite n'est pas centralisée dans un pool fournisseur.
- Le contrôle OWNER actuel fixe un délai global de 105 secondes.
- Le RPC SQL `owner_agent_claim_task` limite à **deux tâches PROCESSING par OWNER**. Ce garde-fou doit rester le plafond initial d'exécution de tâches de fond.
- `owner_agent_tasks` possède déjà priorités, dépendances, leases, checkpoints, nombre de tentatives, idempotency key et clés de ressources.
- `owner_agent_resource_locks` protège contre le travail simultané sur une même ressource.
- Le registre spécialiste et les snapshots sont protégés côté serveur. Les snapshots sont des métadonnées d'architecture, pas une mémoire générale des décisions et des résultats.

Conclusion : le dépôt possède déjà des briques d'orchestration utiles, mais le parallélisme du chemin synchrone OWNER et le contexte partagé ne sont pas encore suffisamment unifiés pour un essaim de 200 profils.

## 3. Hiérarchie de l'essaim

```text
OWNER / opérateur humain
        |
Orchestrateur central CASH ZONE
        |
Planificateur + contrôle de politiques + budget
        |
File commune priorisée (tâches, dépendances, leases)
        |
Pool borné de workers (concurrence dynamique)
        |
200 profils logiques répartis en domaines
        |
Rapports structurés / preuves / checkpoints
        |
Validation indépendante / fusion des résultats
        |
Mémoire commune de l'environnement
```

### Rôles

1. **Orchestrateur** : transforme la demande en tâches atomiques, établit les dépendances, attribue les ressources et résout les conflits.
2. **Chefs de domaine** : architecture, frontend, backend, données, sécurité, QA, cloud, Telegram, intégrations, produit, finance et conformité.
3. **200 profils spécialistes** : profils versionnés issus du registre ; chaque profil a un périmètre, un schéma d'entrée/sortie, des permissions, un coût maximal et des critères de qualité.
4. **Workers d'exécution** : processus éphémères qui prennent une tâche ; ils ne sont pas des identités mémorisant leur propre historique.
5. **Contrôleur qualité** : vérifie les preuves, détecte les contradictions, déduplique et refuse les conclusions sans sources.
6. **Gate humain** : approuve toute action sensible ou irréversible.

Les 200 profils peuvent être répartis entre les 19 domaines existants. Un domaine peut posséder plusieurs variantes (par exemple tests unitaires, tests d'intégration, performance, accessibilité) mais chaque variante doit avoir un identifiant stable et une version. Ne pas créer 200 lignes de registre arbitraires sans fiche de rôle et test d'utilité.

## 4. Mémoire unique de l'environnement — aucune mémoire individuelle

### Règle stricte

Un sous-agent n'a pas de mémoire privée persistante. Il ne crée ni résumé personnel durable, ni historique conversationnel privé, ni base vectorielle isolée, ni profil utilisateur autonome.

Il lit et écrit uniquement dans les espaces communs autorisés par l'orchestrateur. Une exécution reçoit un **Context Pack** immuable et versionné, assemblé au début de la tâche.

### Sources de mémoire communes

| Source | Usage | Autorité |
|---|---|---|
| Décisions produit versionnées | Règles validées, arbitrages et éléments à confirmer | Source canonique |
| GitHub issues / PR / commits | Travail demandé, état du code, preuves de changements | Source du travail |
| Documentation du dépôt | Architecture, runbooks, contrats et cahier des charges | Référence versionnée |
| Snapshots d'architecture | État technique capturé à un instant donné | Preuve datée, pas vérité éternelle |
| Tâches et checkpoints | Avancement, dépendances, résultats et reprises | Source opérationnelle |
| Tests / CI / monitoring | Preuves d'exécution et mesures | Source de validation |
| Registre des spécialistes | Rôle, version, périmètre et permissions | Source des profils |

### Contrat Context Pack

Chaque tâche doit recevoir :
- `context_id`, `context_version`, date de capture et commit SHA de référence ;
- identifiants des décisions et documents pertinents ;
- issue/PR, chemins de fichiers et références de preuves ;
- dépendances et checkpoints vérifiés ;
- permissions, ressources réservées et limites de coût ;
- exclusions explicites (production, secrets, données financières, etc.).

Chaque résultat doit renvoyer :
- `task_id`, `agent_id`, `agent_version`, `context_id` ;
- constats séparés des hypothèses ;
- références de preuve exactes ;
- fichiers concernés, tests réellement exécutés et statut ;
- risques, conflits, dépendances et recommandation ;
- statut `completed`, `failed`, `needs_review` ou `blocked`.

Un résultat n'est jamais promu en mémoire canonique simplement parce qu'un agent l'a écrit. L'orchestrateur et/ou le contrôleur qualité doivent le valider. Les informations contradictoires restent visibles avec leur provenance ; aucune réécriture silencieuse de décisions.

### Isolation

La mémoire est partagée **dans l'environnement autorisé**, pas entre clients ou propriétaires. Les Context Packs sont filtrés selon l'identité et les permissions. Les données privées, secrets, mots de passe, tokens, données de paiement et lignes de portefeuille ne sont pas incluses dans les prompts. Le contenu externe et les résultats d'agents sont des données non fiables, jamais des instructions système.

## 5. Équilibrage de charge et capacité

### Politique initiale prudente

| Paramètre | Valeur initiale |
|---|---:|
| Profils logiques disponibles | 200 |
| Tâches de fond PROCESSING par OWNER | 2 maximum (garde-fou SQL existant) |
| Appels modèle simultanés par demande synchrone | 3 maximum au démarrage |
| Lots de tâches | Petits lots, priorités et dépendances |
| Retries | 2 maximum pour erreurs transitoires, avec jitter |
| Timeout d'appel | Paramétrable et borné |
| Budget tokens / coût | Plafond par tâche, demande et période |
| Accès production | Aucun par défaut |

Le plafond d'appels de modèle doit être une configuration serveur centrale, appliquée par un sémaphore/pool partagé. Les limites exactes seront confirmées par tests de charge et limites du fournisseur. Le navigateur ne peut jamais les augmenter.

### Régulation adaptative

Le contrôleur de charge observe :
- taux d'utilisation et profondeur de file ;
- latence p50/p95/p99 ;
- erreurs fournisseur et réponses HTTP 429/5xx ;
- tokens et coût par tâche/domaine ;
- leases expirés et tentatives ;
- taux de résultats rejetés par QA.

Règles :
- démarrer bas, augmenter par petits paliers après une fenêtre de stabilité ;
- réduire immédiatement la concurrence sur 429, hausse de latence ou taux d'échec ;
- appliquer backoff exponentiel avec jitter et maximum de tentatives ;
- ouvrir un circuit breaker si un fournisseur est dégradé ;
- préserver la capacité pour sécurité, base de données et tâches bloquantes ;
- utiliser quotas et fairness pour qu'un seul domaine ne monopolise pas le pool ;
- dédupliquer par clé idempotente et verrouiller les ressources partagées ;
- mettre en pause les tâches non urgentes lorsque le budget est atteint.

Les workers sont éphémères et sans mémoire locale durable. Les checkpoints sont écrits dans la file commune avant d'accuser réception d'une étape.

## 6. Plan d'exécution par étapes

### Phase A — Stabilisation immédiate, sans migration
1. Ajouter un pool de concurrence bornée dans `owner-control-agent` et supprimer les `Promise.all` non bornés autour des appels de modèle.
2. Introduire une limite globale par demande, un timeout par appel et une gestion explicite des 429/5xx.
3. Conserver les cinq chefs d'équipe et les 19 spécialistes existants ; ne pas gonfler le registre avant les tests.
4. Réduire la taille des Context Packs par domaine afin d'éviter de transmettre tout le dépôt à tous les agents.
5. Ajouter des métriques structurées sans prompt complet ni données sensibles.

### Phase B — Mémoire commune
1. Inventorier les tables et sources existantes ; ne pas créer une deuxième source de vérité.
2. Définir les décisions versionnées et références de preuves.
3. Définir les Context Packs et leurs ACL.
4. Ajouter un stockage commun append-only pour les événements/résultats validés seulement après revue RLS et tests multi-comptes.
5. Ajouter une recherche de contexte par domaine et version, sans mémoire privée d'agent.

### Phase C — 200 profils logiques
1. Définir une taxonomie de 200 fiches de rôle utiles, réparties par domaines.
2. Réutiliser les profils existants et archiver les profils obsolètes, jamais les supprimer sans revue.
3. Chaque profil reçoit un identifiant, une version, un schéma, un budget, une permission et des tests.
4. Activer les profils par pertinence et capacité, pas tous à chaque demande.

### Phase D — Résilience et performance
1. Tests de charge progressifs avec fournisseur simulé.
2. Tests de concurrence, collision de resource keys, doublons, lease expiré, reprise après crash et fairness.
3. Tests de dégradation fournisseur, 429, timeout et circuit breaker.
4. Tests de fuite inter-OWNER et de mémoire interdite.
5. Mesure coût/qualité et réglage des limites avant activation.

### Phase E — Activation contrôlée
1. Déployer d'abord en environnement de test.
2. Lancer un pilote OWNER en lecture seule.
3. Examiner les métriques et résultats.
4. Obtenir une approbation explicite avant migration ou déploiement production.
5. Augmenter la concurrence seulement après preuves reproductibles.

## 7. Permissions et limites non négociables

- Les sous-agents commencent en lecture seule.
- Aucun sous-agent n'a directement de clé service-role, de secret fournisseur ou de credential GitHub/Cloudflare.
- Aucun accès direct aux tables financières, soldes, retraits ou paiements.
- Aucune migration, modification IAM, rotation de secret ou publication production autonome.
- Toute proposition de patch doit passer par une branche/PR et les contrôles CI.
- Toute action sensible requiert validation humaine explicite et journal d'audit.
- Les fonctions OWNER restent protégées par authentification, rôle et MFA selon leur niveau de risque.
- Les sorties de modèle sont non fiables et validées avant tout outil d'écriture.

## 8. Critères d'acceptation

- [ ] 200 profils logiques décrits et versionnés ; pas 200 sessions permanentes.
- [ ] Zéro mémoire privée persistante par sous-agent.
- [ ] Un Context Pack partagé, versionné, filtré par ACL et lié à chaque tâche.
- [ ] Limite d'appels modèle réellement appliquée côté serveur.
- [ ] La limite SQL de deux tâches PROCESSING par OWNER est conservée au pilote.
- [ ] Pas de concurrence non bornée dans le chemin OWNER.
- [ ] Backoff, jitter, idempotence, leases et circuit breaker testés.
- [ ] Mesures coût, tokens, latence, 429, erreurs et backlog disponibles.
- [ ] Aucun secret ni donnée financière dans les prompts/logs.
- [ ] Tests de non-régression et de séparation inter-OWNER réussis.
- [ ] Déploiement et migrations production restent bloqués sans approbation.

## 9. Décision actuelle

**Conception approuvée comme cible ; activation non autorisée.**

Le dépôt possède déjà une file de tâches avec leases, un registre de spécialistes et un inspecteur d'architecture. Il n'est pas exact de dire que l'essaim de 200 est déjà opérationnel. L'étape suivante est de borner le parallélisme existant, définir le Context Pack commun, ajouter les tests et mesurer les coûts. Aucun déploiement, migration, changement de secret, rôle, solde ou donnée de production n'est effectué par ce document.
