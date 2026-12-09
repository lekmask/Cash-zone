# OWNER device validation runbook — iPhone SE / iPhone 13

## Scope and safety
This runbook validates two independent OWNER command consoles through the single `owner-device-command` gateway. A selected label or user-agent string is not proof of the physical handset model. Browser WebCrypto keys are not Secure Enclave attestation.

Run only against a disposable staging project with a test OWNER account and AAL2 enabled. Never use production credentials, real customer data, or production database tables for test mutations. Keep the two device sessions and browser profiles separate.

## Required setup
- Apply `20261206020000_owner_device_gateway_v2.sql` to disposable staging only, after its prerequisite migrations have been replayed in order.
- Deploy `owner-device-command` to staging only and configure the exact staging origin in `OWNER_AGENT_ALLOWED_ORIGINS`.
- Sign in to the same OWNER account independently on the iPhone SE and iPhone 13, each with a fresh AAL2 session.
- Open OWNER → Environnement on each phone. Select the matching handset label only after physically checking which phone is in use.
- Record app version, browser/OS version, test operator, timestamp, staging project reference, function version and commit SHA. Never record tokens, private keys or raw signatures.

## Independent device matrix
| Case | iPhone SE | iPhone 13 | Expected result |
|---|---|---|---|
| Initial state | Not enrolled | Not enrolled | No device can submit or approve commands |
| Enroll SE | Enrolled | Not enrolled | SE gets a distinct server device ID and local key |
| Enroll iPhone 13 | Enrolled | Enrolled | Second phone gets a different device ID and key |
| Submit from SE | Command in PILOTAGE_REVIEW | Sees pending command | Worker cannot claim before approval |
| Approve from iPhone 13 | Unchanged requester | Signed approval accepted | Task enters REQUESTED only after second device approval |
| Self-approval attempt | Submit from SE | Try approve from SE | Rejected: requester device cannot approve its own command |
| Reverse direction | Submit from iPhone 13 | Approve from SE | Independent approval succeeds |
| Revoke SE | Revoked | Still active | SE requests rejected; iPhone 13 remains usable |
| Revoke iPhone 13 | Revoked | Revoked | Both records remain auditable; no device can approve |

## Security and failure tests
1. No OWNER role: enroll/list/submit/approve/revoke rejected.
2. OWNER without AAL2: rejected with `OWNER_MFA_REQUIRED`.
3. Invalid Origin: rejected; no permissive CORS response.
4. Unknown device ID or invalid slot: rejected.
5. Timestamp outside the allowed five-minute window: signed request rejected.
6. Replayed request ID with identical payload: idempotent response; no duplicate command.
7. Reused request ID with different payload: rejected.
8. Signature changed by one byte: rejected.
9. Public JWK containing private `d`: rejected.
10. Requesting device attempts to approve its own command: rejected.
11. Unenrolled, revoked, or wrong second device attempts approval: rejected.
12. Cross-account device ID: denied; no inventory disclosure.
13. Reload browser: key remains usable only in that browser profile; private key export must fail.
14. Remove browser profile/site data: device can no longer sign; recovery requires explicit server-side revoke/re-enroll procedure.
15. Confirm no direct browser DML to OWNER command/device tables; mutations go through the authenticated Edge Function and restricted RPCs.

## Approval and evidence
- Run the full matrix on the physical iPhone SE, then independently on the physical iPhone 13.
- A successful run on one handset does not validate the other.
- Capture sanitized request/response status, timestamps and device ID prefixes only. Never capture private keys or bearer tokens.
- A command receipt is not approval. Only the other enrolled device's signed decision satisfies pilotage review.
- Keep the foreground phone as the only audio-speaking console; helper console remains silent.
- Record each case as PASS / FAIL / BLOCKED with evidence URL and tester. Do not mark hardware attestation, Secure Enclave protection, production readiness or deployment as passed unless separately demonstrated.

## Current gate
Code is integrated on a draft branch. CI and disposable migration replay must pass after this integration. Physical iPhone SE and iPhone 13 enrollment, signed submission, second-device approval, rejection, revocation and dual-device behavior remain NOT RUN until each handset is actually operated and its evidence recorded. No production migration, Edge Function deployment, merge or publication is authorized by this runbook.
