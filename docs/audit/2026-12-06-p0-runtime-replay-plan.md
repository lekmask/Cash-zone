# CASH ZONE — Préparation du replay P0 isolé

**Commande :** `CASHZONE-20261206-SE-342-362-03`  
**Instance propriétaire :** `iphone-se`  
**PR de référence :** [#342](https://github.com/lekmask/Cash-zone/pull/342)  
**HEAD de la preuve :** `9705b3363526f647d45cb7755b0d0d2cbd37ac1d`  
**Statut actualisé :** REPLAY LOCAL JETABLE RÉUSSI — aucun changement de production.

## 1. Résultat vérifié sur le HEAD

Workflow GitHub Actions `Supabase local migration test` :
- Run : `47610126171`
- Job : `145957655788`
- Conclusion : `success`
- Étapes réussies : vérification des noms/version de migrations, démarrage de la stack Supabase jetable, replay de toutes les migrations, assertions sécurité/schéma, vérification de l'historique et arrêt de la stack.

Sur ce même HEAD :
- `CASH ZONE - Quality checks` run `47610126097` : SUCCESS
- `Secret scan` run `47610126032` : SUCCESS
- `Deploy Cash Zone to GitHub Pages` run `47610126076` : SUCCESS pour la vérification/build; aucun déploiement de Pages demandé par cette preuve.

**Portée exacte :** succès du replay sur Supabase local jetable en CI. Cela ne prouve ni l'application des migrations en production, ni l'activation du scheduler, ni la validation physique sur les iPhone.

## 2. État de départ et écarts de production (audit lecture seule antérieur)

- dernière version de migration distante enregistrée : `20261206000122`;
- `owner_agent_task_events` et `owner_agent_runtime_runs` absentes;
- RPC `owner_agent_owner_transition_task` et `owner_agent_owner_submit_task` absentes;
- colonne `owner_agent_tasks.next_attempt_at` absente;
- une tâche `REQUESTED`, aucune `PROCESSING` ni `FAILED`;
- Edge Function `owner-agent-scheduler` absente; worker `owner-agent-worker` v7 et `owner-control-agent` v26 présents;
- registre Automation `PLANNED`, Contremaître `CONFIGURED`;
- aucun Cron Trigger sur les Workers Cloudflare recensés.

Ces observations proviennent d'un audit lecture seule antérieur et ne sont pas modifiées par le replay local réussi.

## 3. Migrations couvertes par le plan

| Version | Fichier | Résultat attendu |
|---|---|---|
| `20261205240000` | `owner_agent_orchestration_runtime.sql` | tables d'événements/runtime, RLS et privilèges |
| `20261205250000` | `owner_task_transitions.sql` | RPC de soumission idempotente et transitions OWNER |
| `20261206040000` | `owner_task_retry_requeue_fix.sql` | `next_attempt_at`, reprise et leases |

Le replay CI a réussi l'ensemble des migrations du dépôt sur une base jetable. Le point de vigilance sur le préfixe horaire `25` est donc couvert par ce résultat pour le chemin d'exécution de ce workflow; ne pas renommer le fichier partagé.

## 4. Contrôles encore nécessaires avant production

1. Revoir le diff SQL et les privilèges avec une revue humaine.
2. Vérifier la sauvegarde et effectuer une restauration de test.
3. Produire un plan de migration distante et rollback.
4. Confirmer l'environnement staging et ses variables dédiées.
5. Exécuter les tests d'intégration sur staging isolé.
6. Obtenir l'approbation explicite OWNER/AAL2 pour toute opération distante.
7. Après approbation seulement, planifier une fenêtre et un déploiement contrôlé.

## 5. Gate OWNER — inchangée

Aucune autorisation de migration production n'est donnée. Pas de `db push`, DDL/DML production, activation, déploiement, merge, traitement de tâche en attente, changement de secrets, écriture/transfert Blomp ou dépense.

## 6. Événements append-only — instance iphone-se

| event_id | action | statut | preuve |
|---|---|---|---|
| `SE-342-03-01` | Relecture HEAD et CI antérieure | RÉUSSI | HEAD précédent et runs archivés |
| `SE-342-03-02` | Audit migrations et schéma distant en lecture seule | RÉUSSI | Commentaire PR #342 |
| `SE-342-03-03` | Préparation du plan de replay | RÉUSSI | Document initial |
| `SE-342-03-04` | Replay complet sur Supabase local jetable | RÉUSSI | Run `47610126171`, job `145957655788` |
| `SE-342-03-05` | Migration ou activation production | EN_ATTENTE_OWNER | Non autorisée |
