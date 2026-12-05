# CASH ZONE — OWNER conversation archive

## Implemented on this branch
- The OWNER foreman conversation is stored in `assistant_conversations` and `assistant_messages` in Supabase.
- The OWNER UI uses the shared `foreman` conversation scope and Supabase Realtime to refresh messages across sessions authenticated as the same OWNER.
- A manual **Archive to Blomp** action reads the current conversation from Supabase, creates a versioned JSON snapshot, and sends it to the existing `memory-cloud` Edge Function using its multipart `upload` action.
- The server enforces OWNER + AAL2, the configured OWNER namespace route, the global storage write policy, authenticated encryption before storing the object in Blomp, and an audit record. The browser never receives Blomp credentials.
- Each archive is a separate immutable object key. It does not overwrite or delete prior snapshots.

## Preconditions
- A Blomp account must be added in the Memory Cloud OWNER interface.
- The account must pass both connectivity and encrypted write/read/decrypt/delete verification.
- The `OWNER` namespace must be routed to an active, round-trip-verified Blomp account.
- The server-side storage write policy must be explicitly enabled after all six required namespaces are routed to verified accounts.
- iPhone SE and iPhone 13 are remote command/coordination clients only. They are not runtime hosts, workers, schedulers, local coordinators, or required persistent nodes. Device compatibility tests are one-time client checks before detachment; after that, server-side tasks and memory continue without either phone online.

## Explicit boundary
This archives the CASH ZONE OWNER/foreman conversation. It does not automatically read the private ChatGPT application thread. Importing a ChatGPT data export is now available in the OWNER chat: the user selects the exported `conversations.json`, sees a preview, duplicate exchanges are filtered, and messages are appended only after explicit confirmation. CASH ZONE does not automatically read the private ChatGPT application thread.

## Validation still required
- CI/build and security checks on this branch, including parser tests for the ChatGPT export format.
- Live OWNER+AAL2 test with a configured Blomp account and all required namespace routes.
- Upload an archive, verify it appears in the Memory Cloud inventory, download it, decrypt it through the server, and compare the payload hash.
- Import a ChatGPT export with preview and confirmation; verify retries are idempotent and existing exchanges are not duplicated.
- Confirm a second iPhone sees the same Supabase conversation via Realtime and can read the Blomp archive online.
- Confirm offline reads/writes are rejected and no local transcript cache is created.
- Do not enable production writes or merge this change until the tests above pass.

## Remote-terminal architecture
- Phones submit commands through authenticated server gateways and read persisted status; they are not sources of truth.
- No task lease, worker dispatch, scheduler, agent registry, or memory operation may depend on a phone session, browser tab, local filesystem, or device-specific routing.
- `source_device` is optional audit metadata only; it is never authentication, authorization, routing, or worker selection.
- The shared conversation is server-persisted in Supabase; Blomp stores immutable encrypted snapshots. No local transcript persistence is required.

## Read-only production audit — 2026-12-06
- Supabase project `cash-zone` is ACTIVE_HEALTHY; the deployed `memory-cloud` Edge Function is ACTIVE (version 2) with JWT verification enabled.
- The deployed Blomp account manager is ACTIVE and exposes a separate `verify-roundtrip` action. That action writes and deletes a temporary object and updates verification metadata; it was deliberately NOT called during this read-only audit.
- Read-only metadata counts: 0 Blomp accounts, 0 active accounts, 0 namespace routes, 0 indexed objects, 0 audit events, 0 settings rows, 0 write-enabled rows, and 0 verified round-trips. No credential or encryption-key values were queried.
- The remote `memory_storage_objects.checksum_sha256` column exists. The branch now reserves object metadata with INSERT (not UPSERT), stores the plaintext SHA-256, and checks it after server-side decryption. This branch code is not deployed.
- Because no Blomp account or route is configured, a real read-only bucket inventory and the round-trip/restore test cannot be performed yet. Do not call `verify-roundtrip`, add credentials, create routes, or enable writes without an explicit next-step authorization.

## Round-trip and restoration runbook (prepared, not executed)
1. Read-only preflight: verify the OWNER storage-account list, namespace routes, write flags, indexed object count, and round-trip timestamps. Never return or log Vault payloads or credentials.
2. Before any external write, require explicit OWNER approval and a recent AAL2 session. Confirm the selected bucket/account belongs to the OWNER and that no existing object key will be reused.
3. Run the account manager's `verify-roundtrip` only after that approval. This is NOT read-only: it writes an encrypted random health-check object to Blomp, reads it back, decrypts it, compares the payload, deletes the temporary object, and updates Supabase verification metadata.
4. Assign the required namespaces to an ACTIVE, round-trip-verified account. Keep both storage-write flags disabled until every route has been independently checked.
5. For the archive acceptance test, upload one synthetic OWNER snapshot using a fresh UUID object key; verify the inventory row and SHA-256; download through `memory-cloud`; compare byte count and SHA-256 after decryption; restore only into an isolated temporary test workspace; verify JSON parse, message count and canonical content; do not overwrite or import into the live conversation.
6. Disable writes again after the acceptance test, verify the flags are false, and retain the audit trail. Production AI-memory writes remain disabled until a separate OWNER approval.

## iPhone SE / iPhone 13 detachment acceptance matrix (prepared, not physically executed)
- On each phone, verify OWNER sign-in and AAL2, submit a harmless test command through the server gateway, and confirm the server returns a persisted task ID.
- Close the browser/app and disconnect the phone completely. Confirm from server-side logs and queue state that the worker lease, task execution, inspector, and scheduler continue without any phone session or browser tab.
- Reconnect from the other phone and verify it reads the same persisted task/event state through the server; neither phone may be required to complete the task.
- Repeat with both phones offline. The server runtime must continue independently; commands may wait until a remote terminal reconnects, but task execution and memory storage must not stop.
- Confirm `source_device` is audit metadata only, never an authorization, routing, worker-selection, or scheduling condition.
- Confirm no conversation transcript, task queue, worker lease, or memory archive is persisted in browser local storage. The only current local-storage use found in `src/App.jsx` is the optional draggable assistant-position preference `cash-zone-owner-assistant-position`.
- Physical iOS/Telegram checks require the actual devices and cannot be certified by CI or static source inspection.


## Verrou architectural OWNER — Blomp et terminaux iPhone (décision du 2026-12-06)

Cette règle est une contrainte d'architecture, pas une préférence facultative :

1. **iPhone SE et iPhone 13 sont des terminaux distants uniquement.** Aucun traitement d'agent, orchestration, scheduler, worker, indexation, archivage ou conservation de mémoire ne doit être exécuté sur les téléphones.
2. **Calcul et orchestration côté serveur.** Les commandes sont envoyées à une passerelle authentifiée ; les tâches sont exécutées par les workers cloud et leur état est persisté côté serveur. Le traitement doit continuer lorsque les deux téléphones sont éteints ou hors ligne.
3. **Blomp est le stockage persistant choisi pour les fichiers de mémoire IA, archives conversationnelles et artefacts qui lui sont affectés.** Les objets sont chiffrés côté serveur, versionnés, non écrasables, vérifiés par SHA-256 et restaurables. Aucun fournisseur de remplacement ne peut être adopté sans décision OWNER explicite.
4. **Supabase reste le plan de contrôle**, limité aux comptes, rôles, permissions, index/métadonnées, conversations partagées, files de tâches et états d'exécution. Il ne remplace pas Blomp pour les fichiers mémoire persistants.
5. **Aucune donnée métier ne doit être mise en cache durablement sur iOS ou dans le navigateur.** Pas de file locale, de transcript local, de mémoire locale, de synchronisation en arrière-plan ni de polling agressif. Les terminaux ne téléchargent que les données nécessaires à l'écran demandé ; les mises à jour passent par événements/realtime ou rafraîchissement à la demande. La préférence purement visuelle de position du bouton flottant reste l'unique exception locale documentée.
6. **Mode hors ligne :** aucune écriture métier locale ni rejeu automatique depuis un cache. Une commande hors ligne attend une reconnexion avant envoi ; les tâches déjà acceptées continuent côté serveur.
7. **Verrou de changement :** toute modification qui réintroduit une dépendance au téléphone, au navigateur, au stockage local, à un calcul local ou à un fournisseur mémoire autre que Blomp doit échouer aux contrôles CI et être refusée en revue. Une dérogation exige une décision OWNER explicite et documentée.

### Critères de preuve avant activation réelle
- Tests CI vérifiant l'absence de calcul et de persistance métier locale dans les deux parcours clients et dans tous les workers/schedulers.
- Tests réseau montrant qu'aucun polling ou téléchargement massif n'a lieu en arrière-plan ; mesure du volume de données par commande et par session.
- Test d'indépendance : tâche acceptée, deux iPhones déconnectés, exécution et archivage serveur confirmés par journaux et identifiants de tâche.
- Compte Blomp configuré et validé par un round-trip chiffré autorisé, puis test d'archive/restauration isolé avec comparaison SHA-256.
- Tests physiques iPhone SE et iPhone 13, puis revue OWNER+AAL2. Tant que ces preuves manquent, la règle est documentée dans la branche mais le basculement opérationnel Blomp n'est pas déclaré terminé.

**Interdictions maintenues :** aucun secret lu ou exposé, aucun compte créé, aucun objet envoyé, aucune écriture activée, aucune migration, aucun déploiement et aucun changement de production dans le cadre de cette étape.
