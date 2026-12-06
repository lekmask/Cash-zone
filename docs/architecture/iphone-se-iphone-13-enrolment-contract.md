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

1. An authenticated OWNER session requests an enrolment challenge through the canonical server gateway.
2. The gateway issues a short-lived, single-use nonce bound to OWNER ID, requested device slot and expiry.
3. The app generates a device key pair in platform-protected storage where available. Private key material never leaves the device.
4. The app signs the challenge; the gateway verifies the signature and consumes the nonce atomically.
5. OWNER confirms the device record. The gateway issues a revocable device session scoped to the enrolled device.
6. Heartbeats sign a canonical payload containing device ID, session ID, nonce, app version, capability summary and timestamp.
7. The gateway rejects replayed, expired, revoked, malformed or incorrectly signed messages.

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

The existing mobile OWNER command field currently carries a client-declared source label for audit only. It is not an authenticated device identity. The live OWNER gateway/function contract must be reconciled and deployed before this enrolment flow can be activated.
