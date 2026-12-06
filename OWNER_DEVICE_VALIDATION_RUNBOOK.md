# OWNER device validation runbook — iPhone SE / iPhone 13

## Scope and safety
This runbook validates the two independent OWNER command consoles against the shared environment-awareness service. It does not treat a user-agent string or a selected slot as proof of the physical handset model. Browser WebCrypto keys are not Secure Enclave attestation.

Run only against a disposable staging project with a test OWNER account and AAL2 enabled. Never use production credentials, real customer data, or production database tables for test mutations. Keep the two device sessions separate.

## Required setup
- Deploy the reviewed `owner-device-enrollment` Edge Function to staging only.
- Apply the additive `20261206030000_owner_device_enrollment` migration to staging only.
- Configure the exact staging origin in `OWNER_AGENT_ALLOWED_ORIGINS`.
- Sign in to the same OWNER account independently on the iPhone SE and iPhone 13, each with a fresh AAL2 session.
- Record app version, browser/OS version, test operator, timestamp, staging project reference, function version and commit SHA. Do not record tokens, private keys or raw challenge signatures.

## Independent device matrix
| Case | iPhone SE slot | iPhone 13 slot | Expected result |
|---|---|---|---|
| Initial snapshot | Empty | Empty | Both slots shown independently; services remain UNKNOWN until verified telemetry exists |
| Enroll SE | Enrolled | Empty | Only SE slot receives a device ID and fingerprint |
| Enroll iPhone 13 | Enrolled | Enrolled | Second slot is independent; first remains unchanged |
| Heartbeat SE | HEALTHY with fresh last_seen_at | Unchanged | Only SE timestamp/status changes |
| Heartbeat iPhone 13 | Unchanged | HEALTHY with fresh last_seen_at | Only iPhone 13 timestamp/status changes |
| Revoke SE | REVOKED | Still active | SE heartbeat rejected; iPhone 13 remains active |
| Re-enroll SE after revocation | New active enrollment | Still active | A new fingerprint/device record can occupy the SE slot |
| Revoke iPhone 13 | REVOKED | REVOKED | Both revocations are independent |

## Security and failure tests
1. No OWNER role: snapshot/challenge/enroll/heartbeat/revoke rejected.
2. OWNER without AAL2: rejected with `OWNER_MFA_REQUIRED`.
3. Invalid Origin: rejected; no permissive CORS response.
4. Unknown slot or purpose: rejected.
5. Expired challenge (wait >90 seconds): enroll/heartbeat rejected.
6. Replayed challenge: second use rejected with conflict.
7. Signature changed by one byte: rejected.
8. Public JWK containing private `d`: rejected.
9. Heartbeat for another slot/device ID: rejected.
10. Revoked device heartbeat: rejected.
11. Revoke unknown/already revoked device: not found response; no other slot changed.
12. Cross-account device ID: denied; no inventory disclosure.
13. Reload browser: device key remains usable only in the same browser profile; private key export must fail.
14. Remove browser profile/site data: device can no longer sign; recovery requires explicit revoke/re-enroll procedure.
15. Confirm no direct browser DML to enrollment tables; all mutations go through the authenticated Edge Function.

## Approval and evidence
- Run the full matrix on the physical iPhone SE, then independently on the physical iPhone 13.
- A successful run on one handset does not validate the other.
- Capture sanitized request/response status, timestamps and device fingerprint prefixes only. Never capture private keys or bearer tokens.
- Require two separate OWNER approvals for any promotion beyond staging. A message receipt is not an approval.
- Keep the foreground phone as the only audio-speaking console; helper console remains silent.
- Record each case as PASS / FAIL / BLOCKED with evidence URL and tester. Do not mark hardware attestation, Secure Enclave protection, production readiness or deployment as passed unless separately demonstrated.

## Current gate
Code/CI and disposable local migration replay are automated checks only. Physical iPhone SE and iPhone 13 enrollment, heartbeat, revocation and dual-approval tests remain NOT RUN. The Cloudflare OWNER command gateway and the device-enrollment Edge Function are not yet consolidated behind one canonical production gateway. Do not deploy or apply migrations to production until that contract is reconciled and staging evidence is reviewed.
