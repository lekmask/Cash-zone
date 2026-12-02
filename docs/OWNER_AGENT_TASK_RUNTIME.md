# OWNER task runtime — queue, leases et limites

## État de la proposition

Cette branche ajoute une migration SQL additive et un fichier de tests de privilèges pour le runtime des tâches OWNER. La migration n'a pas été appliquée au projet Supabase connecté.

## Cycle d'une tâche

1. L'OWNER crée une tâche `REQUESTED` avec une catégorie, des clés de ressources (`domain:<catégorie>`), une priorité et des dépendances.
2. Un worker serveur authentifié par `service_role` appelle `owner_agent_claim_task`.
3. Le RPC réserve une seule tâche avec `FOR UPDATE SKIP LOCKED`, respecte l'ordre de priorité et refuse les dépendances qui ne sont pas terminées avec checkpoint.
4. Dans la même transaction, le RPC prend atomiquement les verrous de toutes les ressources demandées dans un ordre stable. Si une ressource est déjà détenue, toute la réservation est annulée ; aucune tâche ne reste partiellement verrouillée. Les tâches d'une même catégorie partagent `domain:<catégorie>`, les catégories différentes peuvent avancer en parallèle.
5. Le worker renouvelle le bail avec `owner_agent_heartbeat_task`, puis libère une ressource via `owner_agent_release_resource_lock` ou termine la tâche via `owner_agent_finish_task`.
6. Une tâche échouée peut être remise en file explicitement si le nombre de tentatives reste inférieur à `max_attempts`. Les baux expirés sont récupérables ; les tentatives épuisées passent à `FAILED`.

## RPC et sécurité

| RPC | Rôle autorisé | Fonction |
|---|---|---|
| `owner_agent_claim_task` | `service_role` | Réservation atomique d'une tâche |
| `owner_agent_acquire_resource_lock` | `service_role` | Verrou exclusif par OWNER et ressource |
| `owner_agent_heartbeat_task` | `service_role` | Renouvellement du bail de tâche et des ressources |
| `owner_agent_release_resource_lock` | `service_role` | Libération contrôlée d'un verrou |
| `owner_agent_finish_task` | `service_role` | Succès, échec ou remise en file contrôlée |

Les RPC sont `SECURITY DEFINER`, utilisent un `search_path` fixe et vérifient `auth.role() = 'service_role'`. Le rôle `authenticated` ne peut ni appeler les RPC ni accéder directement à la table des verrous. La table de verrous a RLS activé et aucun accès client.

Les durées de bail sont bornées entre 15 et 300 secondes. Les identifiants worker et clés de ressources ont des longueurs maximales. Les tâches sont isolées par `owner_id` et le compte cible doit être un profil OWNER.

## Tests

`supabase/tests/owner_agent_task_leases.sql` vérifie :
- RLS activé sur la table de verrous ;
- absence de privilèges directs pour `authenticated` ;
- privilèges nécessaires pour `service_role` ;
- présence, sécurité et grants des cinq RPC ;
- présence de l'index unique OWNER/ressource.

Ce test doit être exécuté dans une base locale ou staging jetable après application de la migration. Il n'a pas été exécuté contre la base de production.

## Ce qui reste nécessaire

- Le worker Edge Function \`owner-agent-worker\` est proposé dans la PR console OWNER (#68). Il appelle ces RPC avec une clé service-role conservée exclusivement côté serveur et délègue le rapport à \`owner-control-agent\`. Il doit rester non déployé jusqu'à la validation de la migration et des secrets.
- Ajouter des tests de concurrence d'intégration : deux workers réclament simultanément, collision de ressource, expiration, heartbeat, retry et dépendances cycliques. Le test SQL actuel vérifie la présence du verrou atomique mais ne simule pas encore deux workers réels.
- Ajouter une file d'événements/audit, un kill switch, un budget de tokens/coût et une limite de workers.
- Relier le worker à des adaptateurs limités. Aucun agent ne doit recevoir un token général ou un accès global.
- Les écritures GitHub/cloud doivent d'abord se faire dans des branches et environnements isolés ; les opérations de production restent soumises à l'approbation OWNER.

## Livraison

Aucune tâche n'a été créée sur la base connectée, aucune migration appliquée, aucun worker déployé et aucun solde/donnée financière modifié.
