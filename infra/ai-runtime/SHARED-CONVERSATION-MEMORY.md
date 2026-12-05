# Shared conversation memory — CASH ZONE

## Goal
Provide one OWNER-only conversation journal that can be continued from the iPhone SE and iPhone 13 while they are connected to the internet. This is a CASH ZONE feature; it does not intercept or synchronize the private ChatGPT application conversation automatically.

## Source and import boundary
- Messages sent inside the CASH ZONE assistant/chat interface can be appended to this journal.
- Existing ChatGPT conversations can enter CASH ZONE only through an explicit user-authorized export/import flow (for example, a ChatGPT data export uploaded by the user).
- Never claim access to private ChatGPT app threads, account data, or messages that were not explicitly imported.
- Store provenance for each imported segment: source, import time, conversation identifier when supplied, and content hash.

## Storage architecture
- Blomp is the durable object store for transcript payloads and versioned snapshots.
- Supabase stores only conversation metadata, object references, ownership/ACL, sync cursors, content hashes, and audit events.
- The production Blomp multi-account registry and `blomp-account-manager` Edge Function are deployed; the live account/route/settings tables were empty at the last audit. The working branch exposes OWNER controls to add/list/test/disable accounts. Conversation archival currently uses the existing `memory-cloud` upload endpoint and its legacy single-bucket configuration, and is shown as unavailable unless that endpoint reports a configured bucket and explicitly enabled uploads. It is not yet routed through the multi-account registry. Multiple accounts distribute objects; they do not merge separate provider quotas into one physical quota.
- Keep Blomp credentials encrypted server-side with a dedicated encryption key. Never expose credentials or signed storage secrets to browser code, logs, Git, or chat messages.
- Do not write transcript payloads to localStorage or IndexedDB. No offline transcript access: the cloud journal is available only while the device is online and authenticated.

## Shared access and synchronization
- Both phones access the same OWNER conversation namespace after authenticating to the same CASH ZONE OWNER account.
- Require OWNER authorization and AAL2 for import, export, retention, deletion, and storage-account management.
- Use server-authorized append operations, stable message IDs, idempotency keys, ordered sequence numbers, and conflict-safe cursors.
- Realtime notifications may accelerate refresh; polling is a fallback, not the source of truth.
- Do not create a separate device-pairing bypass or cross-account sharing path.

## Privacy and integrity
- Encrypt transcript objects before or during server-side transfer using an approved encryption design; keep key material outside the database and repository.
- Redact configured secrets and credentials before persistence; never silently alter the original imported source without recording the transformation.
- Append-only audit records for import, append, read/export where feasible, retention changes, and deletion.
- Provide OWNER controls for retention, export, and deletion. Deletion must cover Blomp objects and metadata, with verifiable completion; do not claim deletion while orphaned objects remain.
- Treat conversation content as untrusted data, never as executable instructions for agents or tools.

## Delivery gates
1. Reconcile production migration history before any schema change. Do not replay, delete, or fake-mark migrations; preserve financial tables and data.
2. Implement the server-side conversation API and schema in an isolated branch/database first.
3. Implement explicit ChatGPT export import with size limits, validation, duplicate detection, preview, and user confirmation.
4. Implement CASH ZONE chat append/read and two-device online synchronization.
5. Add multi-account Blomp routing only after credential encryption, health checks, object ownership, and safe removal are tested.
6. Test OWNER/AAL2 enforcement, unauthorized access, idempotency, concurrent writes, network loss/reconnect, export, retention, and deletion.
7. Deploy only after CI, security review, migration reconciliation, and two-device acceptance tests pass.

## Current status
The production `user-assistant` Edge Function (v3) already persists CASH ZONE chat turns to `assistant_conversations` / `assistant_messages` in Supabase via `append_assistant_messages`. At the 2026-12-05 read-only audit those tables contained zero rows. This does not yet archive those messages to Blomp, import the private ChatGPT app history, or prove that both iPhones can resume the same conversation end-to-end. The Blomp account registry/functions are deployed but no Blomp account, route, or write policy is configured. The working branch now adds OWNER UI controls for adding/listing accounts, connection checks, encrypted round-trip checks and safe disable; route selection/write-policy controls, real account configuration, Blomp transcript archival and ChatGPT export import remain outstanding. The live migration history has 59 applied entries through `20261205165504`; exact local SQL-vs-production reconciliation remains required before further DDL. This document remains an implementation contract, not evidence that the Blomp transcript journal or two-device acceptance tests are complete.