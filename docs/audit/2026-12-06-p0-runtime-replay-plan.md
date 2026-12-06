# CASH ZONE — Préparation du replay P0 isolé

**Commande :** `CASHZONE-20261206-SE-342-362-03`  
**Instance propriétaire :** `iphone-se`  
**PR de référence :** [#342](https://github.com/lekmask/Cash-zone/pull/342)  
**HEAD initial contrôlé :** `04a195f548d253a7e706587497814e1f0791186c`  
**Statut :** PLAN PRÉPARÉ — replay additionnel non exécuté dans cette commande.  
**Environnement autorisé :** GitHub Actions / Supabase local jetable uniquement.

## 1. État de départ prouvé

L'audit lecture seule du 2026-12-06 a relevé dans le projet Supabase de production :

- dernière version de migration distante enregistrée : `20261206000122`;
- `owner_agent_task_events` et `owner_agent_runtime_runs` absentes;
- RPC `owner_agent_owner_transition_task` et `owner_agent_owner_submit_task` absentes;
- colonne `owner_agent_tasks.next_attempt_at` absente;
- une tâche `REQUESTED`, aucune `PROCESSING` ni `FAILED`;
- Edge Function `owner-agent-scheduler` absente; worker `owner-agent-worker` v7 et `owner-control-agent` v26 présents;
- registre Automation `PLANNED`, Contremaître `CONFIGURED`;
- aucun Cron Trigger sur les Workers Cloudflare recensés.

Ces observations sont des métadonnées et lectures de schéma/agrégats. Aucune ligne de tâche ni valeur secrète n'a été lue.

## 2. Migrations à rejouer dans le bac à sable

| Version | Fichier | Dépendance / résultat attendu |
|---|---|---|
| `20261205240000` | `owner_agent_orchestration_runtime.sql` | Colonnes d'origine de l'appareil et demandeur; tables privées append-only `owner_agent_task_events` et `owner_agent_runtime_runs`; RLS et privilèges service_role |
| `20261205250000` | `owner_task_transitions.sql` | RPC service_role-only de soumission idempotente et transitions OWNER; écritures d'événements dans la même transaction |
| `20261206040000` | `owner_task_retry_requeue_fix.sql` | `next_attempt_at`, reprise FAILED→REQUESTED, reset du budget/lease, contrôles heartbeat et resource lease, claim avec retry borné |

**Ordre obligatoire :** respecter l'ordre de versions accepté par Supabase CLI et les dépendances SQL réelles. Le préfixe horaire `25` du fichier `20261205250000` est non standard; confirmer le tri effectif et l'ordre de replay dans la CLI avant de lancer. Ne pas renommer un fichier de migration déjà partagé. Si la CLI refuse le format ou détecte une collision d'ordre, arrêter et proposer une migration de réparation distincte.

## 3. Procédure de replay isolé

1. Vérifier le HEAD de la branche #342 et que le workflow `Supabase local migration test` cible bien ce HEAD.
2. Démarrer une instance Supabase locale/jetable depuis zéro; aucune URL, clé ou donnée du projet de production.
3. Vérifier la liste de migrations locale et le tri lexical effectif avant application.
4. Appliquer le jeu complet des migrations du dépôt sur la base vierge; ne pas simuler l'historique de production et ne pas utiliser `db push`.
5. Vérifier les objets/colonnes, les fonctions et leurs privilèges; confirmer l'absence d'exécution par `anon` et `authenticated` pour les RPC service_role-only.
6. Exécuter tous les tests pgTAP, y compris leases, transitions, retry/requeue, heartbeat, resource lock et concurrence de claim.
7. Vérifier les invariants : pas de double claim, bail expiré non renouvelable, ressource libérée ou récupérable selon les règles, retry différé et borné, reset OWNER journalisé, événements append-only.
8. Arrêter la stack jetable et archiver logs, versions, SHA, job IDs et résultats.
9. Si un test échoue, conserver l'échec, ouvrir une correction isolée, relancer toute la recette sur un nouveau HEAD.

## 4. Points d'attention à vérifier avant toute demande OWNER

- Migration de transition : les fonctions sont SECURITY DEFINER et doivent conserver `search_path` fixe et privilèges minimum.
- `owner_agent_owner_submit_task` accepte seulement la catégorie et l'agent attendus; vérifier l'autorisation OWNER dans la passerelle avant tout appel.
- La clé d'idempotence de tâche doit être stable pour une même intention et ne pas permettre un payload différent sous le même request ID.
- Le claim et le bail doivent rester transactionnels; tester deux workers concurrents et le cas de lease expiré.
- Les écritures mémoire Blomp du worker ne sont pas incluses dans cette recette; aucun GET/PUT/DELETE réel.
- Le scheduler doit rester absent/inactif tant que son endpoint, secret HMAC, protection anti-rejeu, cron et observabilité ne sont pas tous validés.

## 5. Gate OWNER — aucune exécution production

Ce document ne donne aucune autorisation de migration. Avant tout changement distant, produire un dossier séparé comprenant : diff SQL final, versions distantes/locales, sauvegarde et restauration vérifiées, fenêtre de maintenance, plan de rollback, contrôle AAL2/OWNER, impact attendu et approbation explicite.

Interdictions maintenues : pas de `db push`, DDL/DML de production, déploiement, activation, merge, traitement de la tâche en attente, changement de secrets, écriture/transfert Blomp ou dépense.

## 6. Événements de registre — instance iphone-se

| event_id | action | statut | preuve |
|---|---|---|---|
| `SE-342-03-01` | Relecture HEAD PR #342 et CI existante | RÉUSSI | HEAD `04a195f548d253a7e706587497814e1f0791186c`; runs 47609245267, 47609245291, 47609245268, 47609245270 |
| `SE-342-03-02` | Comparaison migrations locales et schéma distant en lecture seule | RÉUSSI | Rapport d'audit dans commentaire PR #342 |
| `SE-342-03-03` | Préparation de la séquence de replay isolé et des gates | RÉUSSI | Présent document |
| `SE-342-03-04` | Replay additionnel de la séquence | EN ATTENTE | Ne sera exécuté que dans Supabase local/CI jetable après validation de l'ordre |
| `SE-342-03-05` | Toute migration ou activation production | EN ATTENTE OWNER | Non autorisée par la présente commande |

Les événements sont append-only. Les nouveaux essais devront créer de nouveaux event_id; aucun échec antérieur ne doit être effacé.
