# Contrat cible — runtimes indépendants des spécialistes OWNER

Date de référence : 2026-12-09
Statut : spécification et critères de test ; aucun runtime autonome activé.

## État réellement présent dans le code

Le Contremaître appelle séparément le modèle pour chaque responsable de domaine, spécialiste sélectionné, adjoint métier admissible, adjoint principal et synthèse finale. Un sémaphore limite actuellement la concurrence à une requête modèle à la fois pour le mode zéro euro. Chaque appel est consultatif.

Cela ne constitue PAS encore un runtime autonome indépendant par agent : les appels partagent le même processus Edge Function, le même prompt OWNER, le même instantané d'architecture, la même configuration modèle et le même sémaphore. Il n'existe pas de boucle de vie persistante par spécialiste, de lease propre, de checkpoint, de reprise indépendante, ni de mémoire d'exécution isolée persistante. Le registre et la sélection d'agents ne prouvent pas qu'un worker dédié existe.

## Prototype local livré sur la branche

Le module `supabase/functions/_shared/owner-specialist-runtime.js` fournit désormais des primitives pures et déterministes pour construire une enveloppe d'exécution, réclamer et renouveler un lease simulé, finaliser les leases/délais expirés, appliquer les transitions avec vérification du propriétaire du lease, borner les retries et filtrer les permissions locales en refusant par défaut les droits non explicitement autorisés. Le test `scripts/owner-specialist-runtime-lifecycle.test.mjs` couvre ces règles sans réseau ni client externe.

Limite importante : ce prototype ne fournit ni claim atomique entre plusieurs workers, ni déduplication persistante de la clé d'idempotence, ni stockage durable, ni queue, ni isolation de processus, ni authentification/autorisation de production. Les leases sont simulés en mémoire et ne résistent pas à deux processus concurrents. Il sert de noyau testable pour la future intégration ; il ne rend aucun agent autonome ou actif. Le statut global reste `SPECIFIED_NOT_IMPLEMENTED`.

## Coordinateur parent-enfant local (prototype de test)

Le module `supabase/functions/_shared/owner-specialist-orchestrator.js` ajoute un coordinateur local déterministe :

- création de tâches enfants uniquement sous un parent `RUNNING`, avec contrôle du même OWNER, de la même mission et de la clé du parent ;
- index d'idempotence conservé dans le snapshot JSON et restauré après reconstruction du store ;
- claims simulés par révision attendue (compare-and-swap synchrone dans un seul processus) ;
- checkpoints sérialisables, événements de cycle de vie et reprise des exécutions dont le lease a expiré ;
- espaces mémoire privés distincts par exécution, accès limité au worker propriétaire et partage parent-enfant uniquement par entrée explicite ;
- permissions recalculées à chaque demande dans une allowlist de lecture, avec refus si worker, agent ou AAL2 ne sont pas valides ;
- validation du snapshot, des références parent-enfant et des contextes à la restauration ; le parent ne peut pas terminer tant qu'un enfant n'a pas atteint un état terminal.

Le test `scripts/owner-specialist-orchestrator.test.mjs` couvre les doubles claims par conflit de révision, l'idempotence après restauration, la hiérarchie, l'isolation mémoire, le partage explicite, les checkpoints, la récupération après panne, les plafonds de reprise et les permissions.

**Limite non négociable :** le snapshot JSON est une simulation de persistance, pas un stockage durable transactionnel. Le compare-and-swap est atomique uniquement dans l'appel synchrone d'un processus JavaScript ; il ne protège pas plusieurs processus ou machines. Aucune file réelle, transaction SQL, worker indépendant, identité serveur authentifiée, chiffrement au repos, ni intégration Supabase/Blomp n'est fournie. Le coordinateur reste un prototype local de test et n'active aucun agent.

## Files locale, workers simulés et rapports hiérarchiques

Le coordinateur local inclut maintenant un tableau de file sérialisé dans le snapshot (version 2), avec ordre déterministe par priorité décroissante, date d'entrée puis identifiant. Les exécutions REQUESTED doivent correspondre exactement aux entrées de file ; la restauration rejette les divergences et adapte les anciens snapshots version 1 en reconstruisant la file locale.

`claimNext` retire une tâche de la file et pose son lease dans une seule mutation synchronisée sur la révision attendue. Les tests lancent plusieurs tentatives avec la même révision : une seule gagne et les autres reçoivent `REVISION_CONFLICT`. Cela simule un compare-and-swap dans un processus, pas un verrou distribué.

`LocalWorkerSimulator` simule le claim, le démarrage, le résultat et l'échec d'un worker. Le handler est une fonction de test exécutée dans le même processus, sans sandbox système, réseau ni isolation réelle. Avant son appel, le worker exige agentEnabled, ownerAal2 et les permissions de lecture explicitement demandées ; sinon il termine en refusant l'exécution. Les erreurs sont consignées comme FAILED avec un code de diagnostic ; un résultat sans outputRef est refusé.

`cancelExecution` exige le propriétaire de la mission et le drapeau AAL2 simulé, annule en cascade les descendants non terminaux, révoque leurs leases et retire les tâches de la file. `buildHierarchyReport` construit un arbre parent-enfants avec états, tentatives, checkpoints, résultats, erreurs et compteurs agrégés par état.

Les tests couvrent l'ordre de priorité, la restauration de file, les claims concurrents, le succès et l'échec worker, l'annulation en cascade avec contrôle OWNER/AAL2, les refus d'exécution worker sans permission, les rapports hiérarchiques et la conservation des états terminaux lors d'une reprise.

**Limites maintenues :** file stockée dans le snapshot local uniquement ; workers dans le même processus ; pas de concurrence inter-processus, d'exécution isolée, de stockage durable transactionnel, de queue réelle ou de service actif. Ces composants restent des simulations de test.


## Campagne adversariale locale

Le fichier `scripts/owner-specialist-orchestrator-adversarial.test.mjs` ajoute une campagne dédiée, exécutée par `npm run test:owner-specialist-orchestrator-adversarial` et appelée explicitement dans le workflow de qualité.

La campagne couvre :
- soumissions simultanées avec la même clé d'idempotence, replays et conflits d'intention ;
- 12 claims concurrents sur la même révision, puis double lancement worker avec un seul handler ;
- expiration et reprise d'un lease, refus des écritures et finalisations d'un ancien worker ;
- worker encore actif au moment d'une expiration de lease, reprise et réinsertion en file ;
- annulation OWNER pendant un handler asynchrone, avec vérification que son résultat tardif ne ressuscite pas l'exécution ;
- expiration d'une tâche encore en file sans blocage des tâches suivantes, échéance absolue et absence de réinsertion ;
- snapshots falsifiés : entrées de file dupliquées, statuts inconnus, contextes malformés, champs de secret et cycles parent-enfant ;
- annulation sur trois niveaux, révocation des leases, restauration des checkpoints et mémoire isolée ;
- contournements de permissions, droits dangereux, objets non JSON et clés de pollution de prototype ;
- garde de source démontrant que le coordinateur n'instancie aucun client externe et n'effectue aucun appel réseau.

Corrections apportées à la suite de ces tests :
1. validation des champs de cycle de vie, contextes, événements, objets JSON simples, champs sensibles et relations parent-enfant au chargement du snapshot ;
2. détection explicite des cycles de hiérarchie avant d'accepter un snapshot ;
3. expiration et retrait des tâches REQUESTED dont la deadline est atteinte, au lieu de laisser une tâche périmée bloquer la file ;
4. horodatage de finalisation worker contrôlable dans les tests, refus des résultats tardifs et reprise de l'exécution lorsque le lease est perdu ;
5. détection d'une annulation pendant le handler et interdiction de réactiver l'exécution depuis un résultat tardif.

Les tests de concurrence utilisent des promesses et des barrières asynchrones déterministes. Ils démontrent les garanties du modèle synchrone en processus et les limites de la simulation ; ils ne prouvent pas de verrou distribué, de sandbox de processus, ni de persistance transactionnelle réelle.

## Contrat cible avant tout runtime réel

Chaque exécution devra recevoir un `execution_id` unique et un `task_id` stable, avec les champs suivants :

- `agent_key`, `agent_version`, `parent_agent_key`, `owner_id` et `mission_id` ;
- `execution_mode` explicite (`CONSULTATIVE` ou autre mode autorisé) ;
- `status`, `created_at`, `started_at`, `finished_at`, `deadline_at` ;
- `attempt`, `idempotency_key`, `lease_owner`, `lease_expires_at` ;
- références vers les entrées autorisées, les sorties et les preuves ;
- budget de tokens/requêtes, plafond de durée et politique de retry.

## Isolation obligatoire

1. Un contexte d'exécution distinct par agent ; aucune lecture implicite de la mémoire privée d'un autre agent.
2. Les données partagées sont passées explicitement par le parent avec une classification et une portée.
3. Les permissions sont recalculées côté serveur à chaque exécution ; le manifeste seul n'accorde aucun droit.
4. Aucun agent ne peut s'accorder de droits, appeler une opération interdite, écrire en production, déployer ou engager une dépense.
5. Les adjoints ne sont éligibles qu'avec un parent valide, enregistré, autorisé et sélectionné.
6. L'adjoint métier rend son rapport au responsable parent ; le responsable transmet au Contremaître adjoint ; celui-ci rapporte au Contremaître principal ; OWNER garde la décision finale.
7. Chaque exécution possède ses propres journaux, erreurs, délais, annulations et résultats. Les secrets ne figurent jamais dans les prompts ni les rapports.

## Cycle de vie cible

`REQUESTED -> CLAIMED -> RUNNING -> SUCCEEDED | FAILED | CANCELLED | EXPIRED`

- Le claim doit être atomique et protégé contre les doubles traitements.
- Le lease doit expirer et permettre une reprise sûre.
- Les retries sont bornés et idempotents ; aucune répétition aveugle d'un effet externe.
- Les sorties sont persistées avant de marquer l'exécution `SUCCEEDED`.
- Une exécution partielle ne doit jamais être présentée comme une réussite globale.
- Les tâches enfants sont corrélées à la mission parent et consolidées dans l'ordre hiérarchique.

## Tests isolés requis

Les tests locaux doivent fonctionner sans réseau, sans Supabase, sans Blomp, sans secrets et sans écriture de données. Couvrir au minimum :

- séparation des contextes entre deux agents et absence de fuite croisée ;
- permissions minimales et refus par défaut ;
- parent manquant, parent désactivé et hiérarchie incorrecte ;
- double claim, lease expiré, retry et idempotence ;
- annulation, timeout, résultat partiel et panne du modèle ;
- plafonds de concurrence et budget zéro euro ;
- absence d'accès direct des téléphones aux tables sensibles ;
- traçabilité `mission_id -> task_id -> execution_id -> rapport`.

## Conditions de sortie

Le statut restera `SPECIFIED_NOT_IMPLEMENTED` tant que les tables/queues, leases, worker isolé, contrôle de permissions, persistance des événements et tests de reprise ne sont pas démontrés en environnement local isolé. Le statut ne pourra pas devenir actif par simple présence dans le manifeste.

Aucune migration, écriture Supabase/Blomp, activation d'agent, dépense ou déploiement n'est autorisé par cette spécification.
