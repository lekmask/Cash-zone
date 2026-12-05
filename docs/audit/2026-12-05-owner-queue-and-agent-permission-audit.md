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

## État de validation et interdictions

- CI qualité/build sur le commit de correction : réussite.
- Le replay Supabase jetable et les assertions pgTAP du commit précédent : réussite.
- Sur le commit code `b421970`, le replay local Supabase et les 104 assertions pgTAP passent, y compris les trois nouveaux tests de leases/idempotence. Une première exécution a détecté un `search_path` incomplet dans la nouvelle migration; les fonctions ont été corrigées pour placer `pg_temp` en dernier, puis le replay complet a réussi.
- Aucune migration appliquée au projet Supabase distant, aucune fonction déployée, aucune fusion, aucun changement de permission, portefeuille, solde ou transaction.
