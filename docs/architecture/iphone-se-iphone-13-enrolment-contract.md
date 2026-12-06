# iPhone SE / iPhone 13 enrolment contract

Status: implementation contract only. No device is enrolled by this document.

## Separate device records

Create one server-owned record per physical device. Required fields:
- opaque server-generated `device_id`
- OWNER user ID and immutable device label (`iphone-se` or `iphone-13`)
- public-key fingerprint / attestation result when supported
- created, last-seen, expires and revoked timestamps
- allowed capabilities and app build metadata
- current session ID and enrolment state

The label is descriptive metadata. It is not proof that a request originated from that physical model.

## Proposed ceremony

1. An authenticated OWNER AAL2 session starts enrollment through the canonical `owner-device-command` Edge Function.
2. The browser generates an ECDSA P-256 key pair, re-imports the private key as non-extractable, and stores it in IndexedDB. Only the public JWK is sent to the server.
3. The gateway validates OWNER role, AAL2, canonical OWNER workspace, label and key format, then returns a server-generated device ID.
4. Every command, list request, approval and revocation is signed by the enrolled device key and checked server-side with a timestamp window.
5. The gateway rejects replayed, revoked, malformed, cross-account or incorrectly signed requests. Exact retries are idempotent; altered payloads with the same request ID are rejected.
6. A task enters `PILOTAGE_REVIEW`; only a different enrolled device can sign the independent approval or rejection.
7. Worker claims are limited to commands that have an approved pilotage decision.

If the platform cannot provide hardware-backed key protection or attestation, record that limitation; do not silently claim Secure Enclave assurance.

## Dual-device approval

- Acknowledgement, delivery, read receipt and approval are distinct event types.
- A dual-control approval must be signed by a second enrolled device with a fresh session and a unique one-time challenge.
- The requesting device cannot approve its own request by changing a client-side label.
- Offline, revoked, stale or un-enrolled devices cannot approve.
- The server records approver device ID, request hash, challenge ID, timestamp and decision in an append-only audit event.

## Privacy and revocation

Collect only app health and capabilities needed for the feature. Do not collect location, microphone, camera, contacts or sensor streams by default. OWNER can pause telemetry and revoke each device session independently. Revocation is enforced server-side.

## Acceptance tests before rollout

- Two independently enrolled device identities with no shared private key.
- Wrong-device signature, replay, expired challenge and revoked-session rejection.
- Stale heartbeat becomes STALE/OFFLINE and never HEALTHY.
- Acknowledgement cannot satisfy a dual-approval requirement.
- SE cannot impersonate iPhone 13 by changing a local setting.
- Separate physical validation evidence for each handset.

## Activation blockers

The existing mobile OWNER command field currently carries a client-declared source label for audit only. It is not an authenticated device identity. The `owner-device-command` contract is implemented in the draft branch but still requires CI, disposable staging replay, physical SE/13 tests and explicit production approval before activation.
