# Telegram / OWNER incident review — 2026-12-05

## Scope and safety

This review is read-only against the production Supabase project and GitHub `main`.
The accompanying code change adds deterministic regression tests for the shared Telegram
`initData` validator. It does not alter production Edge Functions, database objects,
user identities, roles, Telegram links, wallets, or secrets. No deployment is part of this work.

## Verified deployed inventory

Supabase reports these active versions:

| Function | Active version | verify_jwt |
| --- | ---: | --- |
| telegram-auth | 20 | false |
| link-owner-telegram | 6 | false |
| owner-architecture-inspector | 10 | false |
| owner-control-agent | 26 | true |

The deployment inventory exposes version and source digest metadata, but the deployed
source payload could not be retrieved in this review. Therefore, exact source parity with
GitHub `main` is **not proven**. GitHub files reviewed are the current `main` copies.

## Telegram source review

### telegram-auth (GitHub main)

- Rejects non-POST requests and disallowed browser origins.
- Requires `TELEGRAM_BOT_TOKEN`, `SUPABASE_URL`, and
  `SUPABASE_SERVICE_ROLE_KEY`; returns a deliberate 503 if any are absent.
- Delegates signature and freshness validation to
  `_shared/telegram-init-data.ts`.
- Looks up an existing OWNER Telegram link first and reuses the linked OWNER auth user.
  It verifies the corresponding profile still has role OWNER.
- Otherwise checks the legacy `telegram_accounts` mapping and reuses an existing
  OWNER identity only when its email is confirmed.
- Creates a Telegram-only user only when no existing identity is found; if insertion
  into `telegram_accounts` fails, it attempts to delete the newly-created auth user.
- Generates a magic link and returns its hash for client-side session exchange.

Review note: the helper caps `initData` at 4096 characters and accepts a five-minute
age window plus 30 seconds of future clock skew. The handler itself does not impose a
separate body-size limit before JSON parsing. Consider adding an explicit request-body
limit and structured, non-sensitive failure telemetry in a follow-up code change.

### link-owner-telegram (GitHub main)

- Requires a bearer access token, validates it with `auth.getUser`, verifies profile
  role OWNER, then checks the signed AAL2 claim.
- Validates Telegram `initData` server-side and limits it to 8192 characters.
- Refuses a Telegram ID already linked to another OWNER.
- Uses an upsert with `ignoreDuplicates` to avoid overwriting an existing owner link.
- Does not merge accounts, migrate wallet data, or alter roles.

Security note: `verify_jwt=false` is compensated by explicit bearer-token validation
inside this function. Do not change the gateway JWT setting without reviewing the client
contract and retaining the in-function validation.

## Shared Telegram validation

The helper implements Telegram's documented two-stage HMAC-SHA256 validation:
sort all fields except `hash`, derive the signing key using `WebAppData` and the bot
token, compare the computed hash, reject duplicate keys, and validate `auth_date`
and the parsed positive integer user ID.

A new Node test suite covers valid signed data, tampering, duplicate keys, expiry,
future timestamps, malformed user JSON, invalid user IDs, missing token, and oversized
payloads. It is wired into `npm run check:ci`.

## OWNER 503 investigation

### Observed edge request records

The production Edge request log contains these failures:

- `owner-architecture-inspector`: POST 503 at
  2026-12-05 02:20:17 UTC, 03:04:10 UTC, and 03:24:03 UTC.
- `owner-control-agent`: POST 503 at 2026-12-04 22:02:18 UTC.
- `telegram-auth`: recent POST requests returned 200, including
  2026-12-05 15:59:12 UTC.

These are HTTP request records; they do not contain the JSON response body or the
application's selected error code. Runtime function logs available in the queried
window contained boot/shutdown records but no application stack trace or error payload.
Consequently, the exact production 503 branch is not proven.

### Known 503 branches in GitHub main

`owner-architecture-inspector` can return 503 when:

1. `OWNER_AGENT_ENABLED` is not exactly `true`.
2. Supabase URL, publishable/anon key, service-role key, AI provider/model configuration,
   or the provider-specific zero-spend prerequisites are missing.
3. The OWNER profile lookup fails, or the unique OWNER cannot be resolved for a CI-key
   invocation.
4. RPC `owner_architecture_inspect` fails or returns no snapshot.
5. The active specialist roster or agent registry cannot be queried.

The AI request itself is mapped to 502/504 by this source, not a 503.

`owner-control-agent` can return 503 when:

1. `OWNER_AGENT_ENABLED` is not exactly `true`.
2. Supabase URL, publishable/anon key, service-role key, AI provider/model configuration,
   or provider-specific zero-spend prerequisites are missing.
3. The OWNER profile lookup fails.
4. The OWNER agent permission check fails for a reason other than explicit denial.
5. The conversation history, runtime settings, or secure message persistence query fails.
6. Its required call to `owner-architecture-inspector` receives any non-2xx response;
   this is deliberately converted to `ARCHITECTURE_INSPECTION_REQUIRED` (503).

The 2026-12-04 OWNER control 503 is temporally close to an inspector 503. That is
consistent with the upstream-inspector failure branch, but the logs do not establish
the request correlation, so this remains a hypothesis, not a confirmed root cause.

## Required safe diagnostic follow-up

1. Retrieve the deployed source for each active function and compare it with the GitHub
   commit; record the exact diff and deployed source digest.
2. Inspect **secret names / presence only**, never values, for the configuration keys
   listed above. Do not print or export secret values.
3. Add structured error codes and a request correlation ID to the inspector's known
   503 branches. Log only the branch code, function version, request ID, and dependency
   status; never log tokens, initData, emails, prompts, or secret values.
4. Preserve the OWNER control agent's fail-closed behavior when the inspector is
   unavailable. Do not bypass the architecture inspection to make the endpoint return 200.
5. Exercise the failure matrix in a non-production environment with missing-config,
   disabled-agent, RPC-failure, registry-failure, permission-failure, and upstream-503
   cases. Assert that no task, message, wallet, or account mutation occurs on failures.
6. Only after the above evidence exists should a narrowly scoped runtime fix be proposed.

## Current conclusion

Telegram's GitHub source has explicit identity and signature checks, and recent production
requests to `telegram-auth` returned 200. The main unresolved issue is not a proven flaw
in the HMAC algorithm: it is missing regression coverage (now added) and the inability
to correlate the observed OWNER 503 request records to a specific application error
branch. No production fix or deployment is claimed by this PR.
