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
