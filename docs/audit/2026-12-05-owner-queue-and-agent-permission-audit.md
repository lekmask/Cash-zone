# CASH ZONE — audit file OWNER, leases et permissions des agents

Date : 2026-12-05. Audit du dépôt, CI et métadonnées/agrégats Supabase en lecture seule. Aucune écriture de production.

## File persistante et leases

### Garanties observées
- Réservation atomique avec verrou consultatif par OWNER, limite de deux tâches PROCESSING simultanées et sélection `FOR UPDATE SKIP LOCKED`.
- Une tâche ne peut être réservée que si ses dépendances sont terminées avec checkpoint.
- Les ressources demandées sont triées avant acquisition; l'index unique (OWNER, resource_key) empêche deux leases actifs sur la même ressource.
- Le worker doit posséder le bail non expiré pour heartbeat et finalisation.
- Les tentatives sont bornées par `max_attempts`; un échec explicitement retentable revient à REQUESTED, les baux expirés sont récupérables.

### Défauts corrigés sur branche isolée
- Les RPC heartbeat et acquisition de ressource ne rejetaient pas explicitement `p_lease_seconds IS NULL`. Une comparaison SQL `NULL NOT BETWEEN ...` renvoie NULL; le contrôle IF n'entrait donc pas dans la branche de rejet. Une migration additive réinstalle les deux RPC avec un contrôle explicite.
- L'écriture du rapport de recherche ignorait un conflit sur `task_id` mais renvoyait ensuite l'identifiant nul de l'INSERT. Le retry retourne désormais l'identifiant du rapport existant si OWNER et idée correspondent, sinon renvoie un conflit explicite.

### Risques restant à tester
- Le retry est immédiat (`FAILED -> REQUESTED`) sans délai exponentiel ni champ `available_at`. La limite de tentatives borne le nombre d'essais, mais une panne persistante peut provoquer des reprises rapprochées selon la cadence du scheduler.
- Le test pgTAP précédent vérifiait les privilèges et la structure, pas deux workers concurrents réels. Il faut encore des tests d'intégration pour collision de ressources, expiration pendant traitement, heartbeat tardif, retry, dépendances cycliques et reprise après crash.
- Le ledger du scheduler déduplique les `invocation_id` via clé primaire. Si la mise à jour finale du ledger échoue, l'erreur est seulement journalisée et la ligne peut rester STARTED; prévoir une alerte/réconciliation des invocations anciennes.

## Quatre migrations locales en attente

Le snapshot `remote-history.json` n'associe pas ces quatre fichiers à une version distante. Le replay local ne prouve pas qu'ils sont appliqués à distance.

- `20261203080000_owner_research_worker.sql` : tables privées OWNER, claim dédié, lecture d'une idée SHARED et rapport append-only. Le worker exige AAL2, trois contrôles de permission et un proxy egress qui doit épingler l'adresse IP publique validée et refuser les redirections. Le worker n'est pas confirmé comme déployé à distance.
- `20261203120000_offerwall_gg_rewards.sql` : callback signé HMAC côté Edge Function, déduplication crédit/reversal, verrouillage du portefeuille FREE et dette de reversal récupérable. La fonction distante est documentée comme absente; ne pas considérer l'intégration comme opérationnelle.
- `20261204170000_owner_rpc_require_aal2.sql` : remplace les gardes OWNER de 16 RPC privilégiées et renforce les politiques RLS qui utilisent `is_owner()` ou `is_privileged()`. Le replay local passe, mais une validation positive/négative OWNER et l'examen de chaque politique restent requis avant toute application distante.
- `20261204193000_owner_agent_scheduler_run_ledger.sql` : table de déduplication des invocations signées, RLS activée, accès service_role uniquement. Le scheduler retourne une erreur 503 si le registre n'existe pas.

## Manifeste et permissions

- Le manifeste actuel contient 54 entrées spécialistes (dont 30 assistants dédiés), 7 agents classiques déterministes et un Contremaître principal distinct : 62 rôles déclarés au total.
- Le test CI confirme 30 assistants, 7 agents classiques, des slugs uniques, des liens assistant/parent complets et l'absence de permissions critiques interdites.
- Le registre Supabase distant a été relu en lecture seule : 56 rôles (49 AI_SPECIALIST dont 27 assistants, 7 AUTOMATION), 618 attributions. Comparaison exacte des clés : six entrées du manifeste déployé ne sont pas dans le registre : `system-cartographer`, `assistant-system-cartographer`, `blomp-memory-manager`, `assistant-blomp-memory-manager`, `execution-integration-main`, `assistant-supabase-integration`. Les autres clés correspondent. Ne pas synchroniser ces six entrées sans validation OWNER/AAL2.
- Les spécialistes et assistants ne sont pas 56 workers autonomes. Ils sont des profils consultatifs exécutés par le runtime partagé. `owner-control-agent` vérifie `models.select` via `requireAgentPermission` pour chaque spécialiste sélectionné; le chemin actuel limite la sélection à trois principaux et un assistant par demande. Les équipes et spécialistes sont ensuite regroupés dans des appels de synthèse, pas lancés comme 56 processus autonomes.
- `owner-agent-worker` exige AAL2 et `automation.workflow.run`; le scheduler vérifie la signature, `automation.workflow.run` et `owner-control-agent.models.select`; le chercheur vérifie AAL2, `tools.invoke.read`, `network.allowlisted` et `memory.read.shared`.
- Le endpoint `ai-permission-control?action=status` annonce `server_enforced:false` : le registre de droits n'est pas un middleware global. Les chemins qui appellent `requireAgentPermission` sont notamment `owner-control-agent`, `owner-agent-worker`, `owner-agent-scheduler`, `owner-research-worker` et `ai-memory`. D'autres chemins OWNER utilisent un contrôle AAL2, une double approbation ou une signature HMAC selon leur fonction; les routes USER s'appuient sur l'authentification/quota.
- Les profils IA incluent `memory.write.own` dans plusieurs rôles : ce droit est circonscrit à leur propre mémoire et ne constitue pas un droit d'écriture sur les données métier. Il doit rester séparé des permissions d'outils d'écriture.


## Vérifications directes Supabase — lecture seule

- La liste distante contient 59 migrations (l'ancien document AI_MEMORY en compte encore 58). Les quatre migrations en attente listées plus haut ne sont pas présentes dans l'historique distant.
- Le helper `public.is_owner()` vérifie déjà le rôle OWNER, l'appartenance `owner_account_members` et le claim JWT `aal2`. `public.is_privileged()` délègue à `public.is_owner()`. Les 16 RPC ciblées par la migration AAL2 utilisent 13 fois `is_owner()` et 3 fois `is_privileged()`; les 21 politiques RLS qui utilisent ces helpers héritent donc aussi du contrôle AAL2. La migration `20261204170000_owner_rpc_require_aal2.sql` est une explicitation/défense en profondeur, pas un trou AAL1 constaté dans l'état distant actuel.
- Le registre distant contient 49 rôles AI_SPECIALIST tous `CONFIGURED`, 7 rôles AUTOMATION (4 `ACTIVE`, 1 `CONFIGURED`, 2 `PLANNED`). Le registre `owner_agent_specialists` contient 0 ligne ACTIVE. L'inspecteur déployé peut peupler ce registre à partir de son manifeste lors d'une inspection OWNER; je n'ai pas déclenché cette écriture.
- La file distante contient 1 tâche `REQUESTED`, 0 `PROCESSING`, 0 `FAILED`, 0 `COMPLETED`; aucun verrou de ressource n'est actif ou expiré. Le registre `owner_agent_scheduler_runs` n'existe pas.
- La liste Edge Functions distante comporte les fonctions de contrôle OWNER, worker manuel, inspecteur, mémoire, etc. Les slugs `owner-agent-scheduler`, `owner-research-worker` et `offerwall-gg-rewards` ne sont pas déployés/actifs. La tâche en attente n'a donc pas de planificateur distant actif confirmé.
- L'inspecteur Edge Function déployé embarque déjà les 54 entrées spécialistes et 30 assistants du manifeste actuel, mais les six clés ci-dessus ne sont pas encore présentes dans `ai_agent_registry`. Les contrôles de permission empêcheront leur exécution tant que les droits ne seront pas synchronisés.


## Suite de l'audit — 503, assistants et dérive du code déployé

### Erreurs 503 observées dans les logs distants (fenêtre par défaut des dernières 24 h)
- 6 réponses HTTP 503 sur `owner-architecture-inspector`, version déployée 10, de 2026-12-04 22:01:37 à 2026-12-05 19:23:52 UTC.
- 1 réponse HTTP 503 sur `owner-control-agent`, version 25, le 2026-12-04 22:02:18 UTC.
- Les sept réponses portent le code de passerelle `EDGE_FUNCTION_ERROR`. Les logs internes de ces exécutions ne contiennent que Boot/Shutdown (`EarlyDrop`) et aucun message d'exception/stack. Cause racine non établie; ne pas attribuer arbitrairement ces erreurs à une migration ou à une variable d'environnement. Le chemin de refus d'un spécialiste non enregistré dans le Contremaître produit un 502 explicite, pas ces 503 de passerelle; il s'agit d'un défaut distinct et non d'une explication prouvée des sept 503.
- Le code worker manuel et le Contremaître renvoient eux-mêmes 503 lorsque l'inspecteur ne répond pas en 2xx. Le 503 du Contremaître est donc compatible avec une propagation de l'indisponibilité de l'inspecteur, sans corrélation causale prouvée.
- La RPC `owner_architecture_inspect(uuid,text,text,jsonb,jsonb)`, la table `owner_agent_specialists`, la table `ai_agent_assistant_links` et la RPC `owner_sync_ai_agent_permissions` existent bien dans la base distante. Les logs ne permettent pas de départager une exception d'exécution, une configuration manquante ou un échec d'accès aux données. Les valeurs de secrets n'ont pas été consultées.

### Six profils absents du registre : permissions déclarées vs effectives
- Clés absentes de `ai_agent_registry` : `system-cartographer`, `assistant-system-cartographer`, `blomp-memory-manager`, `assistant-blomp-memory-manager`, `execution-integration-main`, `assistant-supabase-integration`.
- Les six sont déclarés dans le manifeste en mode `CONSULTATIVE`, sous `deputy-foreman`. Les trois assistants pointent vers leur parent déclaré dans le même manifeste.
- Leurs permissions déclarées sont toutes dans l'allowlist SQL AI_SPECIALIST (lecture, recherche, catalogues, sélection de modèle, classification et mémoire propre). Aucune permission sensible de type `workflow.run`, écriture métier ou paiement n'est déclarée.
- Aucun droit effectif ne peut leur être accordé actuellement : sans ligne de registre, aucune ligne de `ai_agent_permission_grants` ne peut les viser et `owner_can_agent_perform` renvoie false. Ne pas les traiter comme activés.
- Les 27 liens assistant/parent distants sont cohérents : 27 assistants, 27 lignes de lien, parents présents, zéro relation orpheline.

### Chemins d'exécution et dérive de version
- Le Contremaître prend d'abord les profils principaux, associe les assistants des parents sélectionnés, puis limite la sélection à un seul assistant; chaque profil retenu doit passer `requireAgentPermission(..., "models.select")` avant l'appel IA groupé.
- `ai-memory` exige AAL2 et contrôle `memory.read.own` / `memory.write.own` pour la clé fournie; les assistants ne reçoivent pas de droit mémoire global.
- Le worker manuel vérifie `automation.workflow.run` avant d'appeler l'inspecteur, ce qui protège l'effet secondaire de synchronisation de la table des spécialistes.
- Dérive constatée : les fonctions distantes `owner-architecture-inspector` v10 et `owner-control-agent` v26 sont toutes deux en retard sur le contrat renforcé de la branche. L'inspecteur distant n'ajoute pas les drapeaux d'enregistrement et de hiérarchie; le Contremaître distant sélectionne encore les rôles à partir de `assistant_of` seul. Un profil absent du registre peut donc être proposé à la sélection; le `requireAgentPermission` ultérieur le refusera (le catch du Contremaître convertit ce refus en 502), mais l'expert est sélectionné inutilement et le rapport est dégradé.
- La branche isolée corrige ce chemin : l'inspecteur enrichit le roster avec `registered`, `enabled`, `runtime_status`, parent du manifeste et `hierarchy_match`; le Contremaître ne conserve que les profils enregistrés, activés et dont le parent concorde. Les six clés absentes sont donc écartées avant sélection. Des tests couvrent les six clés, les permissions allowlistées, la cohérence parent/assistant et le branchement des deux fonctions. Le code distant n'a pas été modifié.

### Procédure de synchronisation — non exécutée
- L'inspecteur appelle `owner_architecture_inspect`, qui ne met à jour que `owner_agent_specialists`; elle ne répare pas les six lignes de gouvernance.
- La synchronisation de `ai_agent_registry`, des attributions et des liens assistants passe par `ai-permission-control?action=sync`, puis par `owner_sync_ai_agent_permissions`. L'endpoint exige un JWT OWNER avec AAL2 récent (5 minutes); la RPC est réservée à `service_role`, vérifie l'OWNER, valide le payload et les permissions, remplace les grants des agents fournis, et écrit un événement d'audit.
- Cette synchronisation est transactionnelle et peut remplacer les grants des agents envoyés. Avant toute future approbation, il faut comparer l'ensemble complet agents/grants, le nombre de permissions, les clés parentales et les permissions de chaque profil; ne jamais envoyer seulement les six ajouts si l'interface remplace les attributions des rôles présents.
- Aucune synchronisation, inspection avec effet secondaire, activation, migration ou appel de worker n'a été exécuté pendant cette étape.

### Conditions préalables au scheduler
- La fonction `owner-agent-scheduler` n'est pas déployée et la table `owner_agent_scheduler_runs` est absente. Contrôle Cloudflare en lecture seule : le compte ne liste que les Workers `cash-zone` et `spring-forest-a369`; `cash-zone-owner-scheduler` n'existe pas et l'API renvoie 404 sur ses Cron Schedules. Le `wrangler.toml` du dépôt prévoit pourtant `*/15 * * * *` : c'est une configuration de dépôt, pas une planification active.
- Préconditions du code : secret de signature, variables Supabase, clé d'ingestion de l'inspecteur, drapeaux serveur `OWNER_AGENT_ENABLED=true` et `OWNER_AGENT_SCHEDULER_ENABLED=true`, fournisseur IA sans dépense explicitement autorisé, unique compte OWNER, permissions `automation.workflow.run` et `owner-control-agent.models.select`, table anti-rejeu présente.
- Le Worker Cloudflare prévu utilise `SCHEDULER_ENDPOINT` et `SCHEDULER_SHARED_SECRET`, puis envoie un HMAC à chaque tick de 15 minutes. Côté Supabase, le vérificateur exige `OWNER_AGENT_SCHEDULER_SECRET` identique, signature HMAC, horodatage et identifiant d'invocation. Les valeurs des secrets et drapeaux n'ont pas été lues. Il n'y a pas de tentative d'activation.

## État de validation et interdictions

- CI qualité/build sur le commit de correction : réussite.
- Le replay Supabase jetable et les assertions pgTAP du commit précédent : réussite.
- Sur le commit code `b421970`, le replay local Supabase et les 104 assertions pgTAP passent, y compris les trois nouveaux tests de leases/idempotence. Une première exécution a détecté un `search_path` incomplet dans la nouvelle migration; les fonctions ont été corrigées pour placer `pg_temp` en dernier, puis le replay complet a réussi.
- Aucune migration appliquée au projet Supabase distant, aucune fonction déployée, aucune fusion, aucun changement de permission, portefeuille, solde ou transaction.


## Compléments — 503, permissions effectives et activation

### Journaux Supabase (fenêtre glissante de 24 h, lecture seule)
- 6 réponses HTTP 503 sur `owner-architecture-inspector`, version distante 10, même longueur de réponse (112 octets), entre le 4 décembre 22:01 UTC et le 5 décembre 19:23 UTC.
- 1 réponse HTTP 503 sur `owner-control-agent`, version distante 25, 107 octets, le 4 décembre à 22:02 UTC.
- Le gateway marque ces réponses `EDGE_FUNCTION_ERROR`. Les journaux d'exécution associés ne contiennent que Boot/Shutdown, sans exception ni code applicatif. La cause exacte des 503 ne peut donc pas être attribuée à une branche précise à partir des logs disponibles. Ne pas les présenter comme des erreurs IA ou des erreurs de permission confirmées.
- Les codes 503 connus dans le code incluent configuration manquante, erreur de lecture du profil OWNER, RPC d'inspection indisponible, registre illisible et paramètres de concurrence absents. Une instrumentation serveur structurée (étape + code Supabase, sans contenu utilisateur ni secrets) est nécessaire pour trancher.

### Permissions effectives des six profils manquants
- Comparaison SQL exacte des 54 entrées du manifeste : 48 enregistrées, 6 absentes, 0 divergence de relation parent/enfant parmi les profils enregistrés, 0 profil enregistré désactivé et 0 profil enregistré sans `models.select`. Les six clés absentes ont chacune zéro ligne de grant et donc aucune permission effective.
- Les 49 lignes `AI_SPECIALIST` présentes sont toutes `enabled=true`, `runtime_status=CONFIGURED`, et possèdent `models.select` ainsi que `tools.invoke.read`.
- Les 7 lignes `AUTOMATION` sont réparties en 4 ACTIVE, 1 CONFIGURED et 2 PLANNED. Le rôle `automation` est PLANNED et possède une attribution `workflow.run`, mais `owner_can_agent_perform` exige explicitement `runtime_status='ACTIVE'` pour cette permission : le worker manuel et le scheduler ne peuvent donc pas obtenir ce droit tant que ce rôle reste PLANNED.
- Les profils manquants sont : `system-cartographer`, `assistant-system-cartographer`, `blomp-memory-manager`, `assistant-blomp-memory-manager`, `execution-integration-main`, `assistant-supabase-integration`.

### Défaut de hiérarchie des assistants corrigé sur la branche
- L'inspecteur enrichissait `assistant_of` uniquement depuis `ai_agent_registry`. Pour les profils absents, le parent devenait `null`; un assistant absent pouvait donc être interprété comme un agent principal par `owner-control-agent`.
- Le Contremaître sélectionnait ensuite les spécialistes depuis la liste ACTIVE sans vérifier que la clé existait, était activée et avait une relation parent/enfant cohérente dans le registre. Le contrôle `requireAgentPermission` finissait par refuser la clé absente et l'exception remontait en erreur générique 502, ce qui pouvait masquer un refus de permission.
- Correctif branche : le nouvel utilitaire `owner-specialist-roster.js` conserve le parent issu du manifeste, expose `registered`, `enabled`, `runtime_status` et `hierarchy_match`; seuls les profils enregistrés, activés et dont la relation hiérarchique correspond sont sélectionnables. Les assistants non enregistrés ne sont plus reclassés en rôles principaux.
- Tests ajoutés : six profils absents inéligibles, assistants correctement rattachés, profil désactivé exclu, dérive de parent exclue, sélection d'un assistant enregistré autorisée uniquement si sa relation concorde.

### Point de vigilance majeur : l'inspecteur écrit dans le registre
- Malgré son nom et son rôle de pré-vérification, `owner_architecture_inspect` fait un UPSERT de chaque entrée du manifeste dans `owner_agent_specialists`, puis archive les entrées absentes. L'Edge Function `owner-architecture-inspector` appelle cette RPC à chaque inspection, et `owner-control-agent` l'appelle à chaque demande OWNER.
- Cela signifie qu'une requête ordinaire au Contremaître peut provoquer une synchronisation du registre métier comme effet secondaire. Cette écriture n'a pas été déclenchée pendant le présent audit. Une séparation explicite entre snapshot strictement en lecture seule et synchronisation de manifeste, avec action OWNER/AAL2 distincte, est requise avant toute réactivation.
- Le workflow CI ne notifie l'inspecteur que sur un push vers `main`; les exécutions pull_request de cette branche ne déclenchent pas ce hook.


### Cloudflare Cron et ordre de garde du worker manuel
- Lecture Cloudflare API : seuls les Workers `cash-zone` et `spring-forest-a369` sont présents dans le compte consulté. Le Worker `cash-zone-owner-scheduler` n'existe pas.
- Les deux Workers existants ont chacun une liste de Cron Triggers vide. Le Cron `*/15 * * * *` existe uniquement dans le fichier local `cloudflare/cash-zone-owner-scheduler/wrangler.toml`; il n'est pas activé dans le compte Cloudflare.
- Le Worker manuel Supabase `owner-agent-worker` est déployé, mais il appelait l'inspecteur (qui synchronise le registre métier) avant de vérifier `automation.workflow.run`. Comme le rôle automation distant est PLANNED, une requête bloquée pouvait tout de même provoquer la synchronisation préalable.
- Correctif branche : déplacement du contrôle `workflow.run` avant l'appel à l'inspecteur, avec test de régression vérifiant l'ordre. Cela garantit qu'un worker refusé ne déclenche pas l'effet de bord de l'inspecteur.
- Aucun Worker Cloudflare n'a été créé/modifié, aucun Cron n'a été configuré, aucune fonction Supabase n'a été déployée et aucun secret n'a été consulté.

### Conditions d'activation du scheduler — non satisfaites
- La fonction Edge `owner-agent-scheduler` n'existe pas dans la liste des fonctions distantes.
- La table `owner_agent_scheduler_runs` est absente.
- Le rôle `automation` est PLANNED alors que le contrôle SQL exige ACTIVE pour `workflow.run`.
- Les flags serveur `OWNER_AGENT_ENABLED` et `OWNER_AGENT_SCHEDULER_ENABLED`, la signature/HMAC et les paramètres fournisseur zéro-dépense n'ont pas été lus ni modifiés. Leur configuration réelle reste non vérifiée.
- Conclusion : aucune activation possible ou recommandée avant migration locale validée, registre anti-rejeu, permission active et grant confirmé, secret HMAC, fournisseur zéro-dépense vérifié, test de replay, observation et autorisation OWNER explicite.

### CI des nouveaux correctifs
- Le test de hiérarchie et d'éligibilité des assistants passe dans le workflow qualité.
- Une première vérification Deno a révélé des types JSDoc trop stricts dans le helper; les types ont été ajustés. Le nouveau type-check et le replay SQL sur le dernier commit sont en cours au moment de la mise à jour de ce rapport.


### Corrélation finale des sept HTTP 503 — journaux unifiés (lecture seule)

- Projet Supabase confirmé : `gsybqmxspsuvtypmhtwr` (cash-zone, eu-west-3). Les sept POST 503 ont des identifiants de requête distincts et six execution_id uniques dans `function_edge_logs` (les deux derniers POST inspecteur, espacés de 18,4 s, partagent le même execution_id) :
  - Inspecteur v10 : 2026-12-04 22:01:37.504 UTC, 34 ms, 112 octets.
  - Contremaître v25 : 2026-12-04 22:02:18.462 UTC, 32 ms, 107 octets.
  - Inspecteur v10 : 2026-12-05 02:20:17.166 UTC, 26 ms, 112 octets.
  - Inspecteur v10 : 2026-12-05 03:04:10.074 UTC, 30 ms, 112 octets.
  - Inspecteur v10 : 2026-12-05 03:24:03.868 UTC, 28 ms, 112 octets.
  - Inspecteur v10 : 2026-12-05 19:23:33.839 UTC, 36 ms, 112 octets.
  - Inspecteur v10 : 2026-12-05 19:23:52.225 UTC, 31 ms, 112 octets.
- Les sept réponses portent `EDGE_FUNCTION_ERROR`. Les identifiants d'exécution correspondent à des événements `shutdown` dans les journaux de fonction, mais aucun message applicatif/stack trace n'est enregistré. Les réponses très rapides (26–36 ms) sont compatibles avec un échec au démarrage ou au début du handler, sans permettre de prouver lequel.
- Pour chaque fenêtre d'incident contrôlée (± quelques minutes), les journaux PostgreSQL ne montrent aucune erreur SQL/RPC corrélée. Ils ne montrent que des événements normaux de checkpoint/realtime. Il n'y a donc pas de preuve que les sept 503 proviennent de `owner_architecture_inspect`, des tables de registre ou d'un refus SQL.
- Le 503 du Contremaître survient 41 secondes après un 503 de l'inspecteur, mais il possède son propre `execution_id` et son propre `request_id`. Le code du Contremaître propage explicitement l'indisponibilité de l'inspecteur sous `ARCHITECTURE_INSPECTION_REQUIRED`; cette voie est plausible, mais la corrélation temporelle seule ne prouve pas qu'il s'agit de la cause de ce 503 gateway.
- Les versions Edge sont explicitement confirmées par `deployment_id` : inspecteur v10 (6 réponses), Contremaître v25 (1 réponse). Le Contremaître v26 constaté lors de l'inventaire ultérieur n'est pas la version de cet incident du 4 décembre à 22:02 UTC. La dérive entre le code déployé et le contrat renforcé de la branche reste un problème séparé des 503 gateway.
- Conclusion diagnostic : cause racine des sept 503 non déterminable avec la télémétrie historique. L'absence de logs applicatifs empêche de distinguer exception non capturée, échec d'initialisation runtime ou arrêt avant le premier log. Aucun lien causal Postgres n'est établi.

### Correctif de diagnostic préparé sur branche isolée

- Sur la branche `audit/queue-lease-idempotency-hardening-2026-12-05`, l'inspecteur et le Contremaître ont maintenant un garde-fou externe autour du handler : en cas d'exception non capturée, ils écrivent un événement JSON `owner_edge_unhandled_exception` avec nom de fonction, identifiant de requête, étape fonctionnelle et classe d'erreur seulement.
- Le journal n'inclut ni message brut d'exception, ni prompt, JWT, en-tête, identifiant OWNER, clé, secret ou donnée métier. La réponse de secours utilise le code `OWNER_EDGE_UNHANDLED` et un identifiant de corrélation.
- Les étapes instrumentées couvrent validation, configuration, authentification/permissions, RPC d'inspection, lecture du registre, appel inspecteur et paramètres de concurrence. Les erreurs déjà gérées gardent leurs réponses fonctionnelles existantes.
- Un test statique vérifie la présence de l'événement structuré, des champs de corrélation et l'absence de journalisation brute du message d'erreur.
- Ce correctif n'est pas déployé. Il permettra d'identifier le prochain incident, pas de reconstituer rétroactivement la cause des sept anciens 503.

### Conditions de synchronisation des six profils — recontrôle SQL

- Relecture SQL directe des six clés : 6/6 absentes du registre, 0 grant chacune, aucun `models.select` ni `tools.invoke.read` effectif. Elles restent donc non enregistrées et non exécutables.
- Le code `ai-permission-control?action=sync` exige une session OWNER valide, un compte OWNER canonique et un JWT AAL2 dont `auth_time` est âgé de cinq minutes maximum. Le payload doit contenir les tableaux complets `agents` et `grants`; la RPC `owner_sync_ai_agent_permissions` est appelée uniquement après ces contrôles.
- La synchronisation peut remplacer les grants des agents inclus. Il faut préparer et comparer le jeu complet des agents et grants, vérifier les parents, le profil de permission, les permissions allowlistées et les collisions avant toute future approbation OWNER/AAL2. Un simple ajout des six lignes sans le jeu complet n'est pas sûr.
- Aucun endpoint `sync`, aucune RPC de synchronisation, aucun test de permission avec effet d'audit, aucune inspection qui écrit, aucune activation et aucune migration n'ont été appelés pendant cette vérification.

### CI après instrumentation

- Le dernier commit a déclenché les workflows qualité, migration locale et construction de l'artefact Pages. La CI est en cours au moment de cet addendum; le résultat final doit être confirmé avant de déclarer ce correctif validé.
- Le workflow Pages sur pull_request ne fait que construire et téléverser un artefact; le job de déploiement est conditionné à un push sur `main` ou à un lancement manuel sur `main`. Aucun déploiement n'a été exécuté.


## Mise à jour du runtime scheduler — 2026-12-10 (lecture seule)

### État distant vérifié après les déploiements récents

- Supabase CASH ZONE expose maintenant l'Edge Function `owner-agent-scheduler` en état ACTIVE, version 1, ainsi que `owner-agent-worker` en état ACTIVE, version 8. Le précédent passage indiquant que le scheduler Edge Function était absent est donc obsolète.
- La table `public.owner_agent_scheduler_runs` existe désormais. Son agrégat de contrôle retourne 0 invocation, 0 exécution en cours et 0 échec enregistré. Aucune exécution réelle du scheduler n'a été déclenchée pendant cet audit.
- Le code déployé du scheduler exige une requête POST signée HMAC (timestamp, identifiant d'invocation et corps), les drapeaux serveur `OWNER_AGENT_ENABLED=true` et `OWNER_AGENT_SCHEDULER_ENABLED=true`, un fournisseur explicitement gratuit/autorisé, un compte OWNER unique, les permissions `automation.workflow.run` et `owner-control-agent.models.select`, et les registres d'agents actifs. Les valeurs de secrets et de variables n'ont pas été lues; l'aptitude réelle à traiter une tâche n'est donc pas confirmée.
- Le scheduler est consultatif : ses instructions interdisent les outils d'action et les modifications de production, de portefeuille, de solde, de retrait, de paiement ou de jeu d'argent. Il peut néanmoins réserver/finaliser une tâche et écrire son résultat consultatif dans la file et le ledger. Il ne faut donc pas le lancer à l'aveugle.
- Le contrôle Cloudflare API liste toujours uniquement les Workers `cash-zone` et `spring-forest-a369`. Aucun Worker `cash-zone-owner-scheduler` n'est présent. Les Cron Triggers du Worker `cash-zone` sont vides; le compte ne fournit pas de déclencheur Cloudflare actif pour le scheduler. Une requête SQL de vérification indique également que la relation `cron.job` n'existe pas dans ce projet, donc aucun planning pg_cron n'a été confirmé.
- La table de ledger vide et l'absence de déclencheur signifient que la fonction est déployée mais pas démontrée comme planifiée. Ne pas confondre statut Edge Function ACTIVE et automatisation périodique opérationnelle.
- Le projet CENTRAL BLUMP a 0 appartenance OWNER active au moment de la vérification. Les fonctions `central-assistant`, `claim-owner-invite` et `blomp-storage-manager` sont ACTIVE, mais l'accès OWNER ne peut pas être considéré comme prêt avant qu'une appartenance soit effectivement revendiquée avec MFA/AAL2.
- Les contrôles de sécurité Supabase ont signalé des fonctions SECURITY DEFINER exécutables par authenticated (35 dans CASH ZONE, 5 dans CENTRAL BLUMP) et la protection des mots de passe compromis désactivée sur CASH ZONE. Ces alertes nécessitent une revue fonction par fonction : plusieurs fonctions contrôlent explicitement `auth.uid()`, le rôle OWNER et/ou AAL2 dans leur corps. Ne pas révoquer globalement EXECUTE ni remplacer SECURITY DEFINER sans analyser les contrats d'appel.
- Inspection ciblée des fonctions de portefeuille : `convert_free_to_poker` exige une session authentifiée, verrouille les deux portefeuilles et applique le ratio 2:1; `request_withdrawal` applique les contrôles de juridiction, revue juridique, âge et KYC avant de débiter REWARD; `owner_adjust_wallet` vérifie le rôle OWNER et journalise l'ajustement. `simulate_poker_deposit` est explicitement une opération de démonstration marquée `payment_processed=false`. Aucune de ces fonctions n'a été appelée et aucun solde n'a été modifié.
- Le projet CENTRAL BLUMP présente toujours 5 alertes de fonctions SECURITY DEFINER exécutables par authenticated. Les trois RPC d'assistant examinées exigent une identité utilisateur, une appartenance OWNER active et un JWT AAL2 dans leur corps; les alertes du linter ne suffisent donc pas à conclure à une vulnérabilité exploitable.

### État CI et hébergement

- Sur le commit `58698924057756654c4edcdeb031fa7368f90dd8`, les workflows qualité, agent de file sérialisée, scan des secrets et construction de l'artefact Pages ont tous terminé avec succès.
- Le job de publication GitHub Pages reste conditionnel et n'a pas publié de site.
- Render reste lié au fork `krs93bangbang-lab/Cash-zone`, pas au dépôt canonique `lekmask/Cash-zone`; son dernier déploiement live est l'ancien commit du 28 novembre. Aucun outil connecté disponible ne permet de changer le dépôt source du service en sécurité.
- Vercel ne retourne aucun namespace GitHub connecté pour l'équipe. Le dernier déploiement CASH ZONE reste en erreur `git_info_fail`. Les paramètres de build Vite sont configurés, mais la reconnexion GitHub nécessite l'autorisation de l'application Vercel dans le compte.
- Aucune migration distante, aucun secret, aucune fonction, aucun trigger Cloudflare, aucun solde et aucune donnée métier n'ont été modifiés dans cette mise à jour.

### Actions bloquées / conditions de reprise

1. Reconnecter le dépôt canonique dans Render et accorder l'accès GitHub à Vercel; les changements de source peuvent déclencher un déploiement et doivent être suivis.
2. Choisir et configurer explicitement un déclencheur du scheduler (Cloudflare Worker dédié ou mécanisme Supabase officiellement pris en charge), après confirmation des secrets, flags, permissions, fournisseur gratuit et procédure de rollback.
3. Revendiquer l'invitation OWNER CENTRAL BLUMP, activer MFA/AAL2, puis refaire un test d'accès.
4. Réconcilier les migrations CENTRAL BLUMP en comparant les corps SQL, sans replay ni modification de l'historique tant que le mapping n'est pas prouvé.
5. Examiner les alertes SECURITY DEFINER individuellement, avec tests d'accès autorisé/refusé; ne pas appliquer de révocation globale.
