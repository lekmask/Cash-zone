# Blomp multi-account storage — implementation contract

## Goal

CASH ZONE Memory Cloud is one logical cloud USB shared by the iPhone SE and iPhone 13 while online. OWNER can register multiple Blomp accounts/buckets to add capacity. Blomp remains the selected storage provider; no provider substitution is allowed without OWNER approval.

## Account model

- A provider account represents one Blomp credential pair and one bucket. Support multiple named accounts.
- OWNER can add, verify, enable/disable, set a preferred account, inspect health/usage metadata, and remove an account only after checking that it owns no objects.
- Never expose access keys or secret keys after creation. Never store plaintext credentials in Postgres, browser storage, logs, Git, or API responses.
- Store credentials encrypted with authenticated encryption (AES-256-GCM) using a dedicated server-only BLOMP_CREDENTIALS_ENCRYPTION_KEY; keep ciphertext, nonce, tag, key version, masked access-key hint, bucket, and status in a private table. Reject weak/missing keys and unknown key versions. Document a rotation procedure.
- All account CRUD and connectivity tests run in an OWNER+AAL2 Edge Function. Verify the signed user token, OWNER role, and per-action authorization on every request.
- Do not let the browser supply arbitrary S3 endpoints, regions, or path-style settings. Pin the Blomp endpoint and region server-side.

## Object placement and capacity

- Add a nullable provider-account reference to file metadata and AI memory metadata. Existing rows with a null reference continue to resolve through the legacy single-account configuration until explicitly migrated.
- New objects are assigned to one enabled, healthy account at creation and remain pinned there for reads, updates, and deletes. Never silently move or delete existing objects when an account is disabled or removed.
- Selection policy: preferred healthy account first; otherwise choose an enabled healthy account with the most recently verified free capacity if reliable capacity data is available; if not, use deterministic round-robin among healthy accounts. Do not invent capacity figures or promise that multiple accounts merge into one Blomp quota.
- Aggregate logical inventory across accounts, while displaying per-account status and any provider-reported quota only when the provider reliably reports it.
- Deleting an account is blocked while any file or AI-memory object references it. Provide an explicit, separately confirmed migration workflow before reassignment.

## Shared-device behavior

- Both iPhones authenticate to the same CASH ZONE OWNER account with AAL2.
- One shared object index is the source of truth. No independent offline copy or offline write queue. When a phone is offline, cloud reads/writes are unavailable; reconnect triggers a refresh.
- The 20-second inventory refresh is a fallback, not claimed as instant synchronization. Realtime notifications can be added later without changing object ownership.

## Safe rollout gates

1. Reconcile local and production migration histories and inspect existing table definitions before any DDL.
2. Build and test the account registry, encryption/decryption, account health check, sticky object routing, and account-removal guard in a disposable Supabase branch.
3. Test old objects that have no account reference against the legacy Blomp configuration.
4. Test two-device OWNER+AAL2 access, concurrent upload/list/download, offline rejection, credential rotation, and restore.
5. Keep writes disabled until Blomp credentials, bucket permissions, quotas, backup/restore, and the complete test suite are verified.
6. Deploy only after review and explicit production rollout approval. Do not modify wallet, reward, mission, or withdrawal data.

## Current verified baseline

- Production already has memory_storage_objects, memory_storage_audit, ai_memory_records, and ai_memory_audit.
- Production migration history contains entries named memory_cloud_storage_metadata and ai_memory_blomp_metadata, under versions that differ from the local migration filenames. This is a reconciliation item, not permission to replay or fake-mark migrations.
- Fresh production inspection confirms `memory-cloud` (v2) and `blomp-account-manager` (v2) are ACTIVE Edge Functions. The multi-account registry tables and management endpoint are deployed. The OWNER UI now exposes add/list/connectivity-test/encrypted-round-trip/disable actions on the working branch; this UI change is not yet merged or CI-verified. Production currently has zero configured accounts/routes/settings, so no Blomp account is operational yet. Routing and write-policy controls still need to be added to the UI before the full multi-account workflow can be configured without direct API tooling.
- Existing object metadata and Blomp contents must be preserved. No automatic migration or cleanup is permitted.