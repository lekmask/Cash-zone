# CASH ZONE — paired OWNER device gateway v2

Status: implementation branch / draft PR only. Not merged, not deployed, and not applied to hosted Supabase.

## End-to-end flow

1. An OWNER member signs in and completes AAL2.
2. On each iPhone, the OWNER console generates a separate ECDSA P-256 key pair. The private key is re-imported as non-extractable and stored in IndexedDB. Only the public JWK is sent to the server.
3. The server registers the device against the canonical OWNER workspace and returns a server-generated device UUID.
4. Commands are signed by the enrolled browser key. The Edge Function independently verifies JWT, profile role, AAL2, canonical OWNER membership, device revocation state, timestamp and ECDSA signature.
5. The SQL RPC atomically creates the command, a task in `PILOTAGE_REVIEW`, and the first append-only event. A unique (owner_id, request_id) plus SHA-256 payload hash makes exact retries idempotent and rejects a reused key with altered content.
6. Pilotage approval must be signed from a different active enrolled device. The same OWNER login may be used on both devices; each device key remains distinct. Approval changes the task to `REQUESTED`; rejection cancels it.
7. The worker claim RPC now selects only tasks linked to an `APPROVED` device command. Legacy tasks without an approved command remain untouched and unclaimable.
8. A database trigger synchronizes terminal worker task states to the command journal. Device revocation is a server-side RPC with a journal event; revoking a requester device also cancels its pending pilotage orders atomically.

## Signed request format

The browser utility signs UTF-8 canonical strings using ECDSA P-256 / SHA-256:
- submit: `submit\n{device_id}\n{request_id}\n{issued_at}\n{command_text}`
- approve: `approve\n{device_id}\n{command_id}\n{decision}\n{issued_at}`
- list: `list\n{device_id}\n{issued_at}`
- revoke: `revoke\n{device_id}\n{target_device_id}\n{issued_at}`

The gateway rejects timestamps outside a five-minute window, invalid signatures, unknown/revoked devices, non-OWNER sessions, and non-AAL2 sessions.

## Security properties in this branch

- RLS + FORCE RLS on server-owned device, command, approval and event tables.
- No direct anon/authenticated access to device records or command journal.
- Authenticated clients can read owner-scoped tasks but cannot INSERT/UPDATE/DELETE task rows directly.
- State-changing RPCs are executable only by service_role; direct service-role table grants are minimal, with command, approval and journal writes confined to definer RPCs.
- Append-only event journal: no INSERT/UPDATE/DELETE/TRUNCATE grants to the Edge service role and a mutation-rejection trigger.
- Exact-payload idempotency; atomic command/task/first-event creation.
- Separate approval and approved-only worker claim gate.
- No client-supplied owner ID, actor ID, permission, or approval is trusted.

## Important limits

- A browser-generated key proves possession of the enrolled browser key, not Apple Secure Enclave hardware attestation. The labels “iPhone SE” and “iPhone 13” are selected during deliberate OWNER enrollment; physical device identity must still be checked in separate real-device tests.
- The private key is stored in browser IndexedDB, not backed by a device-attestation certificate.
- The event journal is append-only but does not yet have a cryptographic hash chain.
- The UI is now wired into the OWNER Studio under “Appareils”, but it still requires a real AAL2 login and independent enrollment on both iPhones.
- The migration depends on earlier orchestration migrations present in the repository. The hosted database has outstanding migrations; do not push this migration until a full remote history reconciliation and explicit OWNER approval.
- The pgTAP tests and static CI check are authored. Passing CI is not a substitute for disposable local Supabase replay, Edge Function integration tests, and physical iPhone SE / iPhone 13 validation.

## Validation commands

The pgTAP suite contains 14 assertions. The static check is part of `npm run check:ci`.

- `npm run test:owner-device-gateway` — static contract checks only.
- `supabase/tests/owner_device_gateway_v2.sql` — pgTAP checks in a disposable local Supabase environment.
- Run the repository's complete `npm run check:ci` and migration replay before proposing merge.

No production data, secrets, payments, wallet balances, live migrations or deployments are touched by this branch.
