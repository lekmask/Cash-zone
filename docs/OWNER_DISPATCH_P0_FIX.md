# Correctif P0 — passerelle OWNER et dispatch

Date : 2026-12-09  
Branche de livraison : `fix/owner-dispatch-runtime-repair-2026-12-09`  
Branche source auditée : `integration/p0-owner-dispatch-2026-12-09`  
Périmètre : code, tests et documentation uniquement.

## Corrections portées

1. Réconciliation des messages `TASK` et des messages `MESSAGE` déjà liés par UUID. Un message déjà lié réutilise sa tâche existante ; aucun doublon n'est créé.
2. Vérification que la tâche liée existe, appartient au même OWNER et cible `owner-control-agent`. Le passage à `DELIVERED` est conditionné par l'identifiant du message, le propriétaire, `QUEUED` et le `task_id` attendu.
3. Les identifiants iPhone envoyés par le client restent non fiables ; la provenance est fixée à `unknown` sans enrôlement serveur vérifiable.
4. Les chemins de commande et worker exigent AAL2 avec preuve MFA TOTP/OTP horodatée de moins de cinq minutes. Le helper AAL2 historique est conservé pour les autres flux OWNER.
5. Le worker renouvelle le bail de 180 secondes avant l'appel agent. Si le renouvellement échoue, l'appel agent est refusé. Les délais bornés de 112 s pour l'agent et 12 s pour l'écriture mémoire restent sous le bail.
6. Les tests statiques couvrent la sélection `message_type`, la réconciliation, l'état ACTIVE et les permissions avant inspection/claim, et le renouvellement du bail.

## Migrations : fichiers présents, application distante manquante

Les fichiers de migration sont déjà présents dans `main`. Cette livraison ne modifie aucun fichier de migration et n'applique aucune migration.

- `supabase/migrations/20261205240000_owner_agent_orchestration_runtime.sql` ajoute `source_device` et `requested_by` à `owner_agent_tasks`, crée `owner_agent_task_events` et `owner_agent_runtime_runs`, avec RLS et privilèges service-role.
- `supabase/migrations/20261205250000_owner_task_transitions.sql` étend les types d'événements et crée `owner_agent_owner_submit_task` et `owner_agent_owner_transition_task`, avec contrôle OWNER et journalisation transactionnelle.

L'inspection en lecture seule du projet Supabase connecté a constaté que `owner_agent_task_events`, `owner_agent_runtime_runs`, `owner_agent_owner_submit_task` et `owner_agent_owner_transition_task` sont absents à distance. Les RPC `owner_agent_claim_task`, `owner_agent_heartbeat_task` et `owner_agent_finish_task` ont été retrouvées. L'ordre attendu, après autorisation distincte, est `20261205240000` puis `20261205250000`.

## État P0 observé

La mission `f76b445e-53e9-46dc-b3f0-492ef7f3a98d` était `REQUESTED`, sans tentative et sans bail actif. Les messages `deef87f6-3596-4c21-b915-d446f782c593` (`TASK`) et `d35b3982-e453-469a-af6b-3a6674cf00df` (`MESSAGE`) pointaient vers cette tâche. Son `task_key` est une clé métier distincte des identifiants de message ; la réconciliation utilise donc le lien `task_id` existant.

Les agents `automation` et `owner-control-agent` étaient `PLANNED` et `CONFIGURED`. Le worker reste fermé tant que les agents ne sont pas explicitement `ACTIVE` et autorisés. Ce correctif ne change aucun de ces états.

## CI source et limites

Le workflow du commit source `86fcf254f82db49c93866b13cee0511fdd35813d` a échoué sur `test:owner-runtime` : l'assertion attendait `select("id,body,metadata,task_id")`, alors que la requête sélectionne aussi `message_type`. Le test de permission du worker avait réussi ; les étapes ultérieures, dont type-check Deno, tests MFA et build, ont été ignorées. Seul le workflow de la branche de livraison pourra valider cette correction.

- Aucun appel de la passerelle ou du worker de production.
- Aucune ligne Supabase modifiée ; aucune migration appliquée.
- Aucun secret lu ou modifié ; aucune permission changée ; aucun agent activé.
- Aucun Cron ou Worker Cloudflare modifié ou déployé.
- Aucun changement de `main`, aucun merge ni publication.
- Aucun test physique iPhone SE / iPhone 13 revendiqué.
- Budget engagé : 0 €.

La mise en service reste soumise à une autorisation OWNER séparée.
