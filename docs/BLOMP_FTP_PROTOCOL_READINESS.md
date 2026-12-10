# Blomp FTP Protocol Readiness

Status: isolated engineering note; no account setup or storage writes.
User constraint: Blomp is the selected memory-storage provider. Do not substitute another host without explicit agreement.
Architecture: Supabase may retain account/index/metadata; memory archive payloads remain on the user-approved Blomp storage path.

## Verified observations (read-only audit, 2026-12-06)

- Production metadata counts were zero for memory storage accounts, routes, objects, and settings.
- The deployed `memory-cloud` Edge Function was version 2 at the time of the inventory.
- PR #330 contains a newer Blomp archive implementation and passed its reported CI checks on commit `9e9e90f71660e99ac8dd6dd44819eecea3f517a4`.
- The inspected PR #330 code uses AWS SDK S3 client operations (`PutObject` / `GetObject`) and a `blomp_s3` provider path.
- Therefore the code inspected proves an S3-compatible path, not an FTP/FTPS connection. Do not describe it as FTP.
- No live Blomp account was configured, no credential values were read, and no real object was uploaded, downloaded, decrypted, or deleted.

## Protocol decision gate

The required user-facing contract is Blomp FTP. Before implementing or activating an adapter, verify from current Blomp account documentation and the user's actual account plan:

1. Supported protocol(s): FTP, FTPS, SFTP, and/or S3-compatible API. Do not treat these as interchangeable.
2. Endpoint hostname, port, TLS mode, passive-mode requirements, and certificate validation rules.
3. Whether the account supports the selected protocol and any API enablement prerequisites.
4. Authentication format and rotation/revocation process. Secret values must remain in server-side secret storage and must never be logged or displayed.
5. File/path naming constraints, maximum object size, quotas, retention, and deletion semantics.
6. Whether upload completion and listing are strongly consistent enough for a safe read-after-write verification.

Do not infer that SFTP exists merely because the user says FTP. Do not silently fall back to S3. If Blomp's current account plan does not expose the requested protocol, report the exact incompatibility and request an explicit OWNER decision; do not switch providers.

## Required adapter contract

- Server-side only. iPhone SE and iPhone 13 are remote consoles and must never receive Blomp credentials or connect directly to the storage endpoint.
- Supabase stores only minimal account reference, route metadata, object metadata, integrity hash, status, and audit provenance.
- Upload flow: validate OWNER AAL2 and pilotage approval -> encrypt before transfer -> upload to Blomp over the explicitly approved protocol -> verify remote object metadata/listing -> read back -> decrypt server-side -> compare SHA-256 -> mark verified only after every check passes.
- Use a unique immutable object key. Never overwrite an existing archive object; new snapshots receive new keys.
- Use bounded retries and idempotency. A failed/partial transfer must remain visibly pending/failed, never be represented as archived.
- Download/restore flow: authorize -> fetch exact immutable object -> verify ciphertext integrity -> decrypt in isolated server-side memory -> verify plaintext digest -> provide controlled restore/export.
- Do not store plaintext archive payloads, FTP passwords, access tokens, or encryption keys in Supabase metadata.
- Redact credentials and connection strings from logs and diagnostics.

## Required validation matrix (only after OWNER configures an authorized Blomp account)

| Test | Expected result |
|---|---|
| Credential presence preflight | Boolean only; no value disclosure |
| TLS/certificate validation | Valid certificate required for encrypted transport |
| Upload encrypted test fixture | Unique immutable object created |
| Remote list/stat | Exact object key and size found |
| Read-back | Downloaded ciphertext matches expected digest |
| Decrypt | Plaintext fixture recovered server-side only |
| SHA-256 | Exact expected digest match |
| Duplicate upload request | Idempotent; no overwrite |
| Interrupted transfer | Explicit failed/pending state and safe retry |
| Wrong credentials | Safe failure; no credential leakage |
| Unauthorized OWNER/AAL2 | Rejected before storage access |
| Restore after service restart | Exact snapshot recoverable |
| Delete test fixture | Only explicit cleanup of the dedicated test object |

The round-trip must use a dedicated test fixture and must not touch real memory archives.

## Exit gates

- Current Blomp documentation and actual account plan confirm the chosen protocol.
- The adapter implementation matches that protocol exactly.
- Secrets are configured by the OWNER through an approved secret-management path; they are never pasted into chat or committed.
- Tests pass against a dedicated test object, including read-back, decrypt, and SHA-256.
- Independent review verifies encryption, immutable key handling, authorization, logging redaction, and restore semantics.
- Explicit OWNER approval is recorded before any production storage write or deployment.

## Current decision

BLOCKED pending protocol/account verification and authorized credentials. PR #330's S3-compatible implementation must not be labelled FTP or activated as FTP without evidence.


## Official Blomp protocol documentation check (2026-12-06)

The current public Blomp homepage describes Blomp's own storage integrations as S3-compatible and OpenStack Swift. Its listed client integrations and technical routes are S3 or Swift; the page does not document a native Blomp FTP, FTPS, or SFTP endpoint.

The same page mentions SFTPGo as a self-hosted web/file-server option backed by Blomp S3. That is a separately operated gateway, not evidence that Blomp itself exposes an FTP/SFTP service. Do not label such a gateway "native Blomp FTP".

Source: https://www.blomp.com/ (official Blomp homepage, checked 2026-12-06).

Decision update:
- Native Blomp S3/Swift support is publicly documented.
- Native Blomp FTP/FTPS/SFTP support is not established by the public documentation reviewed.
- A Blomp-backed self-hosted SFTP gateway is a distinct architecture with its own hosting, credentials, security, availability, and maintenance requirements; it must not be introduced without explicit OWNER agreement.
- Preserve Blomp as provider. No protocol substitution, gateway creation, credentials, or storage writes are authorized by this finding.
- Before implementation, ask OWNER whether the strict requirement means a native FTP endpoint (currently undocumented) or whether an explicitly approved Blomp-backed gateway would satisfy the intent. Until then, the FTP-specific adapter remains blocked.
