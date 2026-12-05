# CASH ZONE — audit file OWNER, leases et permissions des agents

Date : 2026-12-05. Audit statique du dépôt et CI uniquement. Aucune lecture directe de données de production pendant cette séquence.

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
- Le SQL de gouvernance historique et la documentation décrivent encore 56 rôles, 27 liens assistant/parent et 618 attributions. Ce décalage doit être réconcilié avant une synchronisation OWNER/AAL2; l'état du registre distant n'a pas été relu pendant cet audit.
- Les spécialistes et assistants ne sont pas 56 workers autonomes. Ils sont des profils consultatifs exécutés par le runtime partagé. `owner-control-agent` vérifie `models.select` via `requireAgentPermission` pour chaque spécialiste sélectionné; le chemin actuel limite la sélection à trois principaux et un assistant par demande.
- `owner-agent-worker` exige AAL2 et `automation.workflow.run`; le scheduler vérifie la signature, `automation.workflow.run` et `owner-control-agent.models.select`; le chercheur vérifie AAL2, `tools.invoke.read`, `network.allowlisted` et `memory.read.shared`.
- Les profils IA incluent `memory.write.own` dans plusieurs rôles : ce droit est circonscrit à leur propre mémoire et ne constitue pas un droit d'écriture sur les données métier. Il doit rester séparé des permissions d'outils d'écriture.

## État de validation et interdictions

- CI qualité/build sur le commit de correction : réussite.
- Le replay Supabase jetable et les assertions pgTAP du commit précédent : réussite.
- La nouvelle série d'assertions doit encore être validée par le workflow de replay après la mise à jour de la branche.
- Aucune migration appliquée au projet Supabase distant, aucune fonction déployée, aucune fusion, aucun changement de permission, portefeuille, solde ou transaction.
