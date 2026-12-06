# Diagnostic et plan de reprise — Contremaître OWNER
Date: 2026-12-06
Base: `main` / `d272145dfb9609664d6c36158114d34105fdc888`
Branche isolée: `fix/owner-foreman-readiness-2026-12-06`

## Garantie de sécurité
Audit et préparation uniquement. Aucun appel de worker, aucun changement de statut d'agent, aucune transition de tâche/message, aucune lecture de valeur secrète, aucun déploiement Cloudflare/Supabase, aucune migration, aucun transfert ou écriture de production.

## Diagnostic vérifié

### 1. Cron Cloudflare et endpoint
- Le fichier `cloudflare/cash-zone-owner-scheduler/wrangler.toml` déclare `*/15 * * * *` et pointe vers `/functions/v1/owner-agent-scheduler`.
- L'API Cloudflare du compte connecté ne liste que les Workers `cash-zone` et `spring-forest-a369`; `cash-zone-owner-scheduler` n'existe pas.
- La lecture des schedules du Worker `cash-zone` renvoie une liste vide.
- La liste Supabase Edge Functions ne contient pas `owner-agent-scheduler`.
- Conclusion: aucun chemin Cron déployé et relié à l'endpoint prévu n'est établi. La configuration versionnée n'est pas un déploiement.

### 2. Variable OWNER_AGENT_ENABLED
- Le code déployé de `owner-agent-worker` v7 vérifie strictement `Deno.env.get("OWNER_AGENT_ENABLED") === "true"` et renvoie `503 OWNER_AGENT_DISABLED` sinon.
- La valeur secrète n'a pas été lue. L'outillage disponible ne fournit pas de vérification non intrusive de présence/état de ce secret.
- Conclusion: **NON TESTABLE** dans cet audit. Il faut un endpoint de diagnostic minimal retournant uniquement un booléen `configured/enabled`, sans exposer la valeur ni les autres secrets, ou un contrôle par l'administrateur du projet.

### 3. Blocage des statuts et permissions
État Supabase observé:
- `automation`: `enabled=true`, `runtime_status=PLANNED`, grant `workflow.run` présent.
- `owner-control-agent`: `enabled=true`, `runtime_status=CONFIGURED`, grant `models.select` présent.
- `owner_can_agent_perform` exige `runtime_status='ACTIVE'` pour `workflow.run`.
- Le worker v7 vérifie d'abord que `owner-control-agent` est `ACTIVE`, puis contrôle `automation.workflow.run` et `owner-control-agent.models.select`.
- Donc, même avec les grants existants, le worker s'arrête avant la réservation tant que ces statuts ne sont pas actifs. Le passage à ACTIVE doit être une décision d'activation OWNER après recette; ne pas modifier ces statuts automatiquement.

### 4. File, messages et leases
- Tâche `f76b445e-53e9-46dc-b3f0-492ef7f3a98d`: `REQUESTED`, priorité 1000, agent `owner-control-agent`, tentatives 0/3, aucun verrou, aucun début, aucune fin, aucun code d'erreur.
- Deux messages liés à cette tâche sont `QUEUED`: le message OWNER de type `TASK` et le message technique de type `MESSAGE`. Aucun résultat ni horodatage de traitement.
- `owner_agent_resource_locks`: 0 ligne.
- La fonction `owner_agent_claim_task` accepte REQUESTED ou PROCESSING avec lease expiré, incrémente `attempt_count`, crée les verrous de ressources dans la même transaction, exige le rôle PostgreSQL `service_role`, et plafonne à deux tâches actives par OWNER.
- Aucune tâche PROCESSING ni lease expiré n'a été observé. Il n'y a donc rien à « récupérer » côté lease; la tâche n'a jamais été claimée.

### 5. Interface OWNER
- Dans `src/OwnerStudio.jsx`, la barre de tâches affiche un bouton désactivé « Traitement en attente d’activation » avec le texte indiquant que l'exécution reste bloquée jusqu'à l'activation contrôlée du runtime.
- Le composant permet de créer et consulter les tâches, mais ne propose pas de bouton de reprise effectif sur cette vue.
- Le canal Contremaître est présenté comme consultatif/lecture seule. Ne pas confondre réponse conversationnelle et traitement de la file `owner_agent_tasks`.

## Cause racine
Le traitement n'est pas simplement « en retard ». Il est volontairement verrouillé par plusieurs portes qui ne sont pas satisfaites:
1. agent Contremaître pas ACTIVE;
2. agent automation pas ACTIVE alors que workflow.run l'exige;
3. OWNER_AGENT_ENABLED non vérifiable sans contrôle de configuration;
4. scheduler absent dans Cloudflare et endpoint scheduler absent dans Supabase;
5. bouton d'exécution dans OwnerStudio désactivé.
La file reste donc inchangée. Aucun worker n'a été invoqué pour ce diagnostic.

## Correction préparée — séquence sûre
La correction doit se faire en deux modes distincts. Ne pas fusionner ces modes.

### A. Reprise manuelle OWNER (voie recommandée en premier)
1. Ajouter une vérification de disponibilité serveur sans fuite de secrets: statut de configuration des variables requises, feature flag, registre et permissions.
2. Afficher dans OwnerStudio les raisons exactes du blocage; ne jamais activer automatiquement les agents.
3. Après revue des tests, l'OWNER active explicitement `owner-control-agent` et `automation` au statut ACTIVE via une procédure contrôlée et auditée.
4. L'OWNER s'authentifie avec AAL2; un bouton « Traiter la prochaine tâche » appelle le worker existant avec le JWT OWNER. Le bouton reste désactivé tant que toutes les préconditions ne sont pas remplies.
5. Le worker inspecte l'architecture, réserve une tâche, exécute, puis finalise sous contrôle du bail. Le résultat et l'événement d'audit sont affichés.
6. Si un contrôle échoue, la file ne change pas et l'UI montre le code de refus.

### B. Scheduler automatique (phase ultérieure, non activable maintenant)
1. Déployer séparément le Worker Cron uniquement après création et revue d'un endpoint `owner-agent-scheduler`.
2. Ne jamais transmettre un JWT OWNER inventé, ne jamais contourner AAL2, et ne jamais utiliser un secret partagé comme substitut silencieux à l'approbation OWNER.
3. Définir un mandat de planification explicite, révocable, limité dans le temps, à portée et permissions strictes, audité côté serveur. Si ce mandat ne peut pas préserver le modèle OWNER/AAL2, conserver la reprise manuelle.
4. Vérifier la signature HMAC, l'horodatage, la fenêtre anti-rejeu, l'identifiant d'invocation, l'idempotence, les quotas, le verrouillage, la reprise après expiration et le kill switch.
5. Ne configurer le Cron `*/15` qu'après tests en staging, preuves d'exécution et approbation OWNER distincte.

## Plan de tests de reprise — staging uniquement

| ID | Test | Résultat attendu |
|---|---|---|
| F-01 | Feature flag absent/désactivé | 503 explicite, tâche et messages inchangés |
| F-02 | OWNER absent ou JWT invalide | 401, aucune mutation |
| F-03 | Rôle utilisateur non OWNER | 403, aucune mutation |
| F-04 | OWNER AAL1 | 403 AAL2, aucune mutation |
| F-05 | Contremaître CONFIGURED | 423 FOREMAN_NOT_ACTIVE, aucune mutation |
| F-06 | Automation PLANNED | refus workflow.run, aucune mutation |
| F-07 | Permission manquante/inactive | 403, audit DENIED, aucune réservation |
| F-08 | Inspection indisponible/incomplète | 503, aucune réservation |
| F-09 | Toutes portes satisfaites et tâche REQUESTED | une seule réservation, PROCESSING, attempt_count +1, lease et resource locks cohérents |
| F-10 | Deux workers concurrents même ressource | un seul claim; l'autre ne prend pas cette ressource |
| F-11 | Lease expiré et tentatives restantes | reprise atomique, nouvel owner de lease, attempt_count +1 |
| F-12 | Lease expiré et max_attempts atteint | FAILED/MAX_ATTEMPTS_EXCEEDED, verrous libérés |
| F-13 | Dépendance non terminée | tâche ignorée, file préservée |
| F-14 | Modèle timeout/erreur | retry borné; aucune double finalisation |
| F-15 | Résultat réussi | COMPLETED uniquement si worker possède encore le lease |
| F-16 | Double invocation / même invocation_id scheduler | idempotence; aucune tâche traitée deux fois |
| F-17 | Cron absent / endpoint 404 | alerte visible, pas de fausse confirmation d'exécution |
| F-18 | Kill switch désactivé pendant reprise | aucune nouvelle réservation |

### Critères d'acceptation
- Le test de reprise ne doit pas consommer la mission réelle en attente. Utiliser une tâche synthétique dans un projet de staging isolé.
- Vérifier les états avant/après, les événements, les locks, les compteurs et les logs expurgés.
- Répéter avec USER, OWNER AAL1, OWNER AAL2, permission manquante, panne réseau et concurrence.
- Le retour arrière doit désactiver le runtime et le Cron, sans supprimer les tâches ni les résultats.
- La mission réelle reste `REQUESTED` tant que l'OWNER n'a pas autorisé explicitement son traitement.

## Éléments à ne pas faire
- Ne pas mettre `automation` ou `owner-control-agent` en ACTIVE sans recette et approbation.
- Ne pas lancer le worker depuis cet audit.
- Ne pas créer de JWT AAL2 synthétique pour le Cron.
- Ne pas déployer le Worker, la fonction Edge ou des secrets.
- Ne pas modifier les deux messages QUEUED ni la tâche existante.
- Ne pas lancer de migration ni de db push.

## Preuves / sources
- Cloudflare API: liste des Workers = `cash-zone`, `spring-forest-a369`; schedules du Worker `cash-zone` = `[]`; lecture du schedule `cash-zone-owner-scheduler` = 404 Worker absent.
- Supabase Edge Functions: `owner-agent-worker` ACTIVE v7; `owner-control-agent` ACTIVE v26; `owner-architecture-inspector` ACTIVE v10; aucune fonction `owner-agent-scheduler`.
- Supabase SQL: tâche REQUESTED 0/3, messages QUEUED x2, locks x0, automation PLANNED, owner-control-agent CONFIGURED.
- GitHub: `cloudflare/cash-zone-owner-scheduler/wrangler.toml`, `cloudflare/cash-zone-owner-scheduler/src/index.js`, `supabase/functions/owner-agent-worker/index.ts`, `src/OwnerStudio.jsx`.
- Le code déployé du worker et le code versionné doivent être comparés avant toute mise à jour; aucun déploiement n'est autorisé par ce plan.

**Statut:** diagnostic confirmé; correction préparée comme procédure et matrice de recette. Pas de modification de runtime ou de production.
