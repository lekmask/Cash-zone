# ADR-002 — Architecture cible de CASH ZONE

- Date : 3 décembre 2026
- Statut : proposé, à valider par les tests avant toute activation en production
- Portée : application, agents IA, orchestration OWNER, mémoire, sécurité et livraison

## Décision en bref

CASH ZONE adopte une architecture **control plane / execution plane** :

1. **Supabase est le plan de contrôle** : identité, sessions, rôles, RLS, métadonnées, file de missions, baux (leases), validations, état des workflows et journal d'audit.
2. **Le Contremaître OWNER est l'orchestrateur** : il planifie, découpe, attribue, surveille, reprend et clôt les missions. Il ne contourne jamais les contrôles serveur.
3. **Les agents spécialisés sont des exécutants isolés** : tâches bornées, contexte minimal, capacités explicites, résultats structurés et preuves. Un agent ne peut pas s'accorder lui-même des droits.
4. **Les connecteurs sont des adaptateurs** : modèles IA, outils, stockage, notifications et plateformes peuvent évoluer sans réécrire le cœur métier.
5. **Le stockage des fichiers Memory Cloud doit rester sur le serveur FTP/SFTP choisi par le propriétaire**. Supabase conserve les comptes, index, métadonnées, permissions et journaux, pas les fichiers mémoire eux-mêmes.

Aucun service payant ou fournisseur alternatif ne devient actif par défaut.

## Pourquoi ne pas ajouter immédiatement LangGraph ou Temporal ?

LangGraph apporte des graphes d'agents avec persistance, reprise et pauses pour validation humaine. Temporal apporte des workflows durables, des signaux d'approbation, des délais et des reprises idempotentes. Ces modèles sont de bonnes références de conception.

CASH ZONE possède déjà Supabase, une file OWNER, des fonctions de réservation de tâches, des baux de ressources et des contrôles AAL2. Ajouter un deuxième moteur maintenant créerait deux sources d'état, une nouvelle dépendance d'exploitation et un risque de divergence.

**Choix retenu :** renforcer d'abord le moteur durable existant, en reprenant les bons invariants de ces systèmes. Conserver un contrat d'orchestration indépendant afin de pouvoir brancher un runtime externe plus tard si les tests démontrent un besoin réel (durée, débit, reprise ou complexité des workflows).

Références :
- LangGraph, runtime d'agents stateful : https://docs.langchain.com/oss/javascript/langgraph/overview
- Temporal, approbations humaines durables : https://github.com/temporal-sa/temporal-design-patterns/blob/main/docs/approval.md
- Temporal, approbations fiables et idempotence : https://docs.temporal.io/develop/go/workflows/child-workflows

## Contrat d'une mission durable

Chaque mission doit posséder au minimum :

- `mission_id`, `owner_id`, `created_by`, `created_at`
- `status` explicite et transitions autorisées
- `goal`, `scope`, `acceptance_criteria`
- `workflow_version` et `candidate_sha` pour les changements de code
- `steps[]` avec dépendances, responsable, entrée/sortie structurées et état
- `attempt`, `idempotency_key`, `lease_owner`, `lease_expires_at`
- `checkpoint` permettant une reprise sans rejouer les effets déjà confirmés
- `risk_level`, `required_permissions`, `approval_policy`
- événements d'audit horodatés et corrélés

Les transitions sont validées côté serveur. Un client ne peut pas écrire directement un état privilégié. Une livraison ou un effet externe ne doit jamais être déclenché par la seule réponse textuelle d'un modèle.

### Cycle de vie

`DRAFT → READY → RUNNING → REVIEW → APPROVED → APPLYING → VERIFYING → RELEASED`

États terminaux ou de blocage : `REJECTED`, `BLOCKED`, `FAILED`, `CANCELLED`.

- Toute reprise reprend le dernier checkpoint validé.
- Toute opération externe utilise une clé d'idempotence.
- Un bail expiré autorise une reprise contrôlée, pas une double exécution.
- Une modification du SHA ou du périmètre invalide les validations associées.
- Un agent absent, en erreur ou silencieux n'est jamais considéré comme approbateur.
- Une décision `REJECT` ou `BLOCKED` suspend le cycle et exige une résolution explicite.
- L'historique d'audit est append-only ; les corrections sont de nouveaux événements.

## Gouvernance et permissions

Les modèles proposent ; le serveur dispose.

- Autorisation refusée par défaut.
- Droits attribués par agent, outil, action, ressource et durée.
- Identité utilisateur/session/tenant revalidée au moment de chaque exécution.
- Lecture, proposition, écriture, publication et opérations financières sont des capacités distinctes.
- AAL2/step-up requis pour les opérations OWNER sensibles.
- Les validations sont liées à l'action exacte, ses paramètres normalisés, au SHA, au demandeur, à l'approbateur et à une échéance.
- Les contenus issus du web, des fichiers, des mémoires et des autres agents sont des données non fiables, jamais des instructions de sécurité.
- Limites obligatoires : budget, durée, taille de contexte, nombre de sous-agents, profondeur de délégation, tentatives et appels d'outils.
- Aucun agent ne peut approuver ou fusionner son propre changement.

Référence sécurité : https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html

## Mémoire : séparation des rôles et des espaces

- **Mémoire de mission** : checkpoints temporaires, isolés par mission.
- **Mémoire privée d'agent** : accessible uniquement à l'agent et au propriétaire selon les permissions.
- **Mémoire partagée** : publiée après validation, avec provenance et version.
- **Mémoire propriétaire** : contrôle et administration OWNER.
- Chaque lecture/écriture est filtrée par propriétaire, espace, agent et niveau d'accès.
- Les souvenirs récupérés sont du contexte indicatif non fiable ; ils ne changent jamais les permissions.

### Stockage Memory Cloud — décision impérative

Le choix du propriétaire est un serveur **FTP/SFTP**, avec préférence pour SFTP sécurisé. Les fichiers mémoire doivent y être conservés. Supabase reste responsable des comptes, index, métadonnées, permissions et journaux.

Les deux flux de mémoire actuellement inspectés utilisent encore Blomp/S3 : `memory-cloud` / `MemoryCloud.jsx` pour les archives et `ai-memory` pour les mémoires des agents. Le worker OWNER appelle `ai-memory` pour lire et écrire le contexte persistant. Le module Memory Cloud a ses transferts désactivés, et les écritures `ai-memory` sont protégées par un secret serveur ; cela ne prouve toutefois pas que le fournisseur est absent de la production. Ces flux ne correspondent pas au choix de stockage retenu. Ne pas activer de nouveaux transferts, ne pas migrer de fichiers, et ne pas présenter Blomp comme la solution finale. La prochaine implémentation doit remplacer les deux adaptateurs par un connecteur SFTP isolé, sans déplacer ni supprimer de fichiers existants. Avant toute bascule, inventorier le stockage distant, les métadonnées et les fonctions réellement déployées, puis planifier une migration vérifiée avec copie, checksum, restauration et retour arrière.

Avant implémentation : confirmer les capacités du serveur (SFTP, clé SSH, empreinte de clé hôte, quotas, sauvegardes, restauration, versionnement et accès réseau), concevoir un test de connectivité sans données réelles, puis tester upload/téléchargement/suppression récupérable et restauration sur des fichiers synthétiques. Les secrets restent côté serveur. Aucun secret ne doit être demandé dans le chat ni commité.

## Observabilité et qualité

Chaque étape émet un événement structuré contenant au minimum :

- identifiants de corrélation : mission, étape, agent, utilisateur, workflow et tentative ;
- début, fin, durée, état, code d'erreur et checkpoint ;
- fournisseur/modèle, version de prompt et consommation estimée, sans exposer de secrets ;
- outils demandés, outils autorisés/refusés et décision d'approbation ;
- provenance des éléments de preuve.

Adopter des conventions compatibles OpenTelemetry pour éviter l'enfermement fournisseur. Ne pas enregistrer les prompts complets, secrets ou données personnelles par défaut.

## Déploiement progressif

1. **P0 — sécuriser et prouver** : parité local/production, RLS/RPC, AAL2, tests de baux, sauvegarde/restauration, inventaire réel des fonctions déployées.
2. **P1 — fiabiliser le moteur** : transitions d'état, idempotence, checkpoints, reprise, audit append-only, validations liées au SHA.
3. **P1 — modulariser le frontend** : extraire progressivement les domaines de `App.jsx`, sans changer les règles métier ; tests de caractérisation avant chaque extraction.
4. **P1 — mémoire SFTP** : remplacer Blomp/S3 par le connecteur SFTP choisi et prouver restauration, coût, permissions et audit.
5. **P2 — expérience multi-appareils** : présence, sessions d'appareils, notifications et approbations synchronisées. Aucun appareil secondaire n'est réputé connecté avant un échange serveur authentifié testé.
6. **P2 — optimisation multi-modèles** : adaptateurs de fournisseurs, routage par tâche, mesure qualité/coût/latence, fallback uniquement si les limites de budget l'autorisent.

Chaque étape est une PR petite, réversible, testée. Les migrations, secrets, déploiements Edge Functions et changements de production ont des gates distincts. GitHub Pages reste un hébergement de secours de l'interface, pas une preuve de fonctionnement du backend.

## Critères d'acceptation avant production

- Tests unitaires et d'intégration pour chaque transition, reprise, doublon, expiration de bail et concurrence.
- Tests multi-comptes prouvant l'isolation OWNER/USER et l'absence de fuite mémoire.
- Tests d'injection de prompt et d'abus d'outils.
- Tests de refus pour utilisateur non authentifié, rôle non OWNER et session sans AAL2.
- Restauration réelle d'une sauvegarde et d'un fichier mémoire SFTP.
- Tests de panne réseau, fournisseur IA indisponible, dépassement de budget et redémarrage worker.
- Recette iPhone, Web et Telegram avec parcours documentés.
- Publication uniquement après validations indépendantes et vérification de l'URL/version réellement servie.

## État actuel connu

Ce document formalise une décision d'architecture. Il ne prétend pas que le moteur collectif, la liaison entre téléphones ou le stockage SFTP sont déjà implémentés. Les fonctions existantes et leurs limites doivent être auditées et testées avant toute activation.
