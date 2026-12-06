# Scheduler automatique OWNER — durcissement avant activation
Date: 2026-12-06
Branche de travail: `feat/owner-scheduler-hardening-2026-12-06`
Base: PR #333 (commit `fc34a569deba3b605d54321bb6a0a89aa57bc1d0`)

## Découverte importante : endpoint déjà présent dans main
Le dépôt contient déjà:
- `supabase/functions/owner-agent-scheduler/index.ts`
- `supabase/functions/owner-agent-scheduler/signature.ts`
- `supabase/migrations/20261204193000_owner_agent_scheduler_run_ledger.sql`
- `cloudflare/cash-zone-owner-scheduler/src/index.js`
- `cloudflare/cash-zone-owner-scheduler/src/signature.js`
- `cloudflare/cash-zone-owner-scheduler/wrangler.toml`
- `cloudflare/cash-zone-owner-scheduler/README.md`

Donc l'endpoint n'est pas manquant dans le code versionné. Ce qui manque est son activation distante vérifiée et surtout une autorisation OWNER explicite de délégation planifiée, indépendante des simples feature flags et permissions d'agents.

La configuration Wrangler déclare un Cron `*/15 * * * *`; cela ne prouve pas qu'il est déployé. L'audit Cloudflare précédent a observé le Worker scheduler absent du compte, aucun Cron sur le Worker `cash-zone`, et aucun endpoint Edge Function scheduler listé dans le projet distant. Aucun déploiement n'est proposé ici.

## Invariant non négociable : pas de contournement OWNER/AAL2
Le scheduler ne doit jamais fabriquer, stocker, réutiliser ou simuler un JWT humain OWNER, ni appeler le worker humain en prétendant disposer d'une session AAL2.

L'exécution automatique ne peut exister que comme délégation distincte, explicitement créée par une session OWNER authentifiée AAL2 récente, avec consentement limité et révocable. AAL2 est exigé à la création, à chaque modification sensible, à la révocation et à toute reprise manuelle interactive. Le scheduler ne « devient » pas OWNER : il agit comme un principal machine limité par un mandat signé et audité.

Si la délégation n'est pas explicitement autorisée par l'OWNER, le scheduler ne fait qu'un heartbeat sans réservation de tâche.

## Architecture cible

### A. Worker Cloudflare `cash-zone-owner-scheduler`
- Trigger Cron configuré uniquement après autorisation.
- Construit un payload canonique minimal: `version`, `invocation_id` UUID, `scheduled_at` ISO UTC, `cron`, `audience`.
- Signe les octets exacts du corps, avec HMAC-SHA256.
- En-têtes: `X-CZ-Scheduler-Timestamp`, `X-CZ-Scheduler-Id`, `X-CZ-Scheduler-Signature`, `Content-Type`.
- Pas de JWT OWNER, pas de service-role key, pas de secrets Supabase dans Cloudflare.
- Timeout court, pas de retry aveugle sur POST; le tick suivant a un nouvel ID et le registre de bail gère la reprise.
- `fetch()` public reste 404.

### B. Signature HMAC v2
Format recommandé:
`v2\nPOST\n/functions/v1/owner-agent-scheduler\n<timestamp_ms>\n<invocation_uuid>\n<sha256(raw_body)>`

- HMAC-SHA256 sur UTF-8.
- Signature base64url sans padding.
- Secret aléatoire >= 32 octets, stocké uniquement dans secrets Cloudflare et Supabase.
- Comparaison via `crypto.subtle.verify`, jamais comparaison de chaînes ordinaire.
- Timestamp numérique 13 chiffres, fenêtre de ±120 secondes (tolérance d'horloge documentée).
- UUID strictement canonique; audience et version obligatoires.
- Limite de corps 2 KiB; rejet Content-Type inattendu.
- Rejeter toute signature invalide avant parsing JSON ou appel DB.
- Rotation: accepter temporairement clé active + clé de rotation identifiée par key id, durée courte, puis supprimer l'ancienne; ne jamais envoyer la clé en réponse ou logs.

Le code actuel signe `timestamp.requestId.rawBody`, vérifie une fenêtre de 5 minutes et valide une forme UUID permissive. Le v2 resserre la canonicalisation et la fenêtre anti-rejeu temporelle; il ne remplace pas l'anti-rejeu persistant.

### C. Endpoint Edge Function `owner-agent-scheduler`
L'endpoint existe déjà; il doit être durci avant déploiement:
1. POST uniquement, aucun CORS, `Cache-Control: no-store`, `Content-Type: application/json`.
2. Lire le corps brut avec plafond strict; vérifier HMAC avant JSON.
3. Vérifier `OWNER_AGENT_ENABLED` et `OWNER_AGENT_SCHEDULER_ENABLED`; si absents ou false, retourner 503 sans DB mutation.
4. Charger le mandat de délégation OWNER actif (voir section D). Aucun mandat = 403/423 et aucune tâche claimée.
5. Contrôler expiration, révocation, owner_id, scope, fréquence max, catégories, nombre maximal de tâches par tick, coût maximal et fournisseur autorisé.
6. Contrôler registres et permissions: `automation` ACTIVE + `workflow.run`; `owner-control-agent` ACTIVE + `models.select`.
7. Vérifier inspection d'architecture en lecture seule.
8. Enregistrer l'invocation dans le ledger anti-rejeu avec clé primaire UUID, avant tout claim.
9. Claim atomique d'au plus une tâche par invocation; bail borné, locks de ressources, tentatives limitées.
10. Modèle strictement consultatif, sans tools, code execution, GitHub, Supabase, shell, navigation, paiement ou mutation.
11. Finalisation seulement si le worker possède encore le lease; sinon 409 et reprise sur tick ultérieur.
12. Enregistrer statut, résultat, error_code non sensible, temps, owner_id, grant_id et task_id dans audit privé.
13. Réponses/logs ne contiennent jamais signature, secret, token, prompt privé complet ou contenu de mémoire.

### D. Mandat de planification OWNER — nouvelle barrière obligatoire
Ajouter une table privée service-role-only, par exemple `owner_agent_scheduler_authorizations`:
- `id uuid primary key`
- `owner_id uuid not null`
- `approved_by uuid not null` (doit être le même OWNER authentifié)
- `created_at`, `aal2_verified_at`, `expires_at`, `revoked_at`
- `enabled boolean`
- `allowed_categories text[]` limité à audit/architecture/qualité/maintenance non sensible
- `max_tasks_per_tick smallint` (1 par défaut, plafond 1)
- `max_runs_per_hour smallint` (4 max pour Cron 15 min)
- `max_daily_runs smallint`
- `max_daily_ai_calls smallint`
- `provider_policy` enum/valeur allowlist sans dépenses
- `policy_version`, `approval_event_id`, `last_used_at`

Création/réactivation/révocation par une route dédiée authentifiée:
- JWT valide, rôle OWNER vérifié côté serveur.
- `aal = aal2` et `auth_time` récent (<= 10 min).
- Confirmation explicite de l'OWNER, affichage de la portée, fréquence, coûts et expiration.
- RPC atomique `owner_agent_scheduler_authorize` / `owner_agent_scheduler_revoke`; aucune écriture directe depuis le client.
- Durée courte par défaut (24 h), expiration automatique; renouvellement exige nouvelle approbation AAL2.
- Toute modification de scope invalide le mandat existant et exige nouvelle approbation.
- Journal append-only de création, renouvellement, révocation et refus.
- Aucun mandat par défaut à la migration; aucune activation implicite par les secrets ou les permissions d'agents.

Le scheduler n'est autorisé qu'à agir dans la portée du mandat. Le mandat n'accorde aucun pouvoir OWNER interactif et ne peut pas appeler les endpoints humains protégés par AAL2.

### E. Anti-rejeu et idempotence
- Ledger `owner_agent_scheduler_runs` avec PK `invocation_id` existe déjà dans la migration versionnée.
- Insérer l'invocation après validation HMAC et mandat, avant toute réservation.
- Doublon UUID => 409 `SCHEDULER_REPLAY_REJECTED`.
- Une même invocation ne peut créer qu'un seul claim; contrainte DB + RPC atomique.
- Un `STARTED` ancien ne doit pas être rejoué avec le même UUID; la reprise se fait avec une nouvelle invocation après expiration du lease.
- Vérifier les invocations concurrentes: lock advisory/transactionnel par owner, max 1 claim/tick, pas de double tâche pour la même ressource.
- Purge/archivage du ledger uniquement après rétention définie; conserver les empreintes/audits nécessaires.

### F. Autorisations d'exécution
Toutes les portes doivent être vraies:
- flags serveur explicites;
- mandat OWNER AAL2 actif, non expiré, non révoqué;
- owner_id du mandat égal au compte OWNER canonique;
- agents enabled + runtime_status ACTIVE;
- grants actifs workflow.run et models.select;
- fournisseur IA allowlisté, sans dépense ou budget explicitement approuvé;
- inspection d'architecture OK;
- quotas et kill switch OK.
Une permission d'agent seule ne vaut pas délégation OWNER. Un secret HMAC seul ne vaut pas autorisation métier.

## Tests Cron et sécurité (staging uniquement)

### Signature / transport
- T-01 signature correcte -> 202/200, invocation enregistrée.
- T-02 corps altéré après signature -> 401, aucun ledger/claim.
- T-03 timestamp >120s / trop ancien -> 401.
- T-04 signature tronquée, mauvaise base64url, UUID non canonique -> 401.
- T-05 audience/version/path/méthode incorrects -> 401.
- T-06 corps >2 KiB ou mauvais Content-Type -> 413/415.
- T-07 secret absent/trop court -> 503 fail closed, aucune fuite.
- T-08 rotation clé: active acceptée, ancienne acceptée uniquement pendant fenêtre de rotation, puis rejetée.

### Délégation OWNER/AAL2
- T-09 pas de mandat -> 403/423, aucune mutation.
- T-10 session USER -> création mandat 403.
- T-11 OWNER AAL1 -> création mandat 403.
- T-12 OWNER AAL2 mais auth_time >10 min -> refus et nouvelle authentification.
- T-13 OWNER AAL2 frais, portée affichée et confirmation -> mandat créé.
- T-14 mandat expiré/révoqué/désactivé -> aucune réservation.
- T-15 mandat appartenant à un autre owner -> refus.
- T-16 catégorie hors scope, quotas dépassés ou provider interdit -> refus.
- T-17 changement de scope -> mandat précédent invalidé, nouvelle approbation requise.
- T-18 révocation pendant l'attente -> aucune nouvelle tâche claimée au prochain contrôle atomique.

### Anti-rejeu / files / leases
- T-19 même invocation UUID envoyée deux fois -> première acceptée, seconde 409.
- T-20 deux invocations concurrentes -> une seule peut prendre le verrou owner.
- T-21 aucune tâche REQUESTED/lease expiré -> NO_TASK, aucun claim.
- T-22 tâche REQUESTED -> claim unique, attempt_count +1, lease et resource lock cohérents.
- T-23 lease expiré -> nouvelle invocation reprend si max_attempts non atteint.
- T-24 lease non expiré -> aucune reprise.
- T-25 max_attempts atteint -> tâche non relancée, état terminal documenté.
- T-26 crash après STARTED avant claim -> invocation reste auditée; tick suivant peut travailler avec un nouvel UUID.
- T-27 crash après claim -> lease expire puis reprise bornée, pas de double finalisation.
- T-28 worker perd son lease avant finish -> 409, résultat non marqué COMPLETED.
- T-29 kill switch pendant une exécution -> aucune nouvelle réservation; exécution en cours respecte le bail et la règle d'annulation définie.
- T-30 inspection/DB/provider timeout -> aucune fausse confirmation, erreur expurgée, retry borné.

### Cron Cloudflare
- T-31 Cron simulé en test unitaire: horaire UTC, payload exact, request ID unique.
- T-32 appel fetch direct public -> 404.
- T-33 endpoint absent ou 404 -> log d'erreur sans secret; pas de retry aveugle.
- T-34 429/5xx/timeouts -> prochain tick récupère via lease, sans doublon.
- T-35 Cron désactivé / flag false -> aucune requête de claim.
- T-36 deux ticks rapprochés -> verrou d'exécution et idempotence.
- T-37 observabilité Cloudflare: invocation ID, status, latency, HTTP status, error code non sensible.
- T-38 vérification de la fréquence réelle: max 4 exécutions/heure et quotas quotidiens respectés.

### Tests d'acceptation
- Aucun test n'utilise la mission réelle en attente.
- Projet Supabase staging jetable, Worker preview isolé, données et clés synthétiques.
- Tests des scénarios USER, OWNER AAL1, OWNER AAL2, permission manquante, révocation et concurrence.
- Vérifier ledger, tasks, messages, locks et audit avant/après.
- Test de restauration de la file sans écraser un statut plus récent.
- Test d'arrêt complet avec flags off et Cron suspendu.
- Test de coûts fournisseur avant toute activation; aucune hypothèse de gratuité.

## Retour arrière
1. OWNER désactive/révoque le mandat AAL2.
2. Mettre `OWNER_AGENT_SCHEDULER_ENABLED=false` (et garder `OWNER_AGENT_ENABLED=false` si l'exécution globale doit s'arrêter).
3. Suspendre/supprimer le Cron Trigger du Worker scheduler.
4. Vérifier via lecture seule qu'aucune nouvelle invocation n'arrive.
5. Laisser finir ou expirer les leases en cours; ne jamais supprimer les tâches ni messages.
6. Si un lease est bloqué, utiliser uniquement la procédure OWNER auditée de récupération après expiration; ne pas modifier directement les lignes.
7. Conserver ledger et événements d'audit; ne pas dropper les tables.
8. Retourner à la reprise manuelle OWNER+AAL2 du worker existant.
9. Pour revenir au code précédent, revert ciblé du commit scheduler après analyse des migrations; ne pas appliquer un rollback SQL destructif.
10. Vérifier flags, Cron, queue, leases, permissions et logs; documenter le point de restauration.

## Écarts observés dans l'implémentation actuelle à corriger avant tout déploiement
- Le scheduler actuel exécute des tâches via service-role et modèle machine sans mandat de planification explicitement approuvé par OWNER+AAL2. C'est le principal écart avec l'invariant de délégation.
- La permission agent et les deux feature flags ne prouvent pas le consentement OWNER à une exécution périodique.
- La signature actuelle est HMAC-SHA256, mais la canonicalisation n'inclut pas explicitement version, méthode, chemin ni audience; fenêtre actuelle de 5 min et regex UUID permissive.
- Le ledger d'idempotence existe comme migration versionnée; état de cette migration sur le projet distant à revérifier avant déploiement. Ne pas supposer qu'elle est appliquée.
- La config Wrangler contient le Cron et endpoint, mais l'activation Cloudflare distante n'est pas observée.
- Les tests référencés dans package.json doivent être présents et réellement exécutés en CI avant validation.
- L'endpoint ne doit pas être déclaré « sécurisé/validé » tant que le mandat OWNER/AAL2, le ledger distant, les tests de reprise et les preuves Cron staging ne sont pas établis.

## Interdictions pendant ce chantier
Aucun Worker ou Edge Function déployé; aucune variable secrète lue ou modifiée; aucun Cron distant modifié; aucune migration poussée; aucun db push; aucune activation de flags ou agents; aucune tâche/message/lease de production consommé ou modifié; aucune fusion.

**Statut:** conception de durcissement et plan de tests préparés en branche isolée. Implémentation non déployée et non validée.
