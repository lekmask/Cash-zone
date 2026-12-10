# CASH ZONE OWNER server scheduler

This is a separate, server-side scheduler. It does not modify the existing public `cash-zone` Worker and does not run on the OWNER phone.

## What it does

- Cloudflare Cron triggers every 15 minutes (UTC).
- The Cloudflare Worker signs a short-lived request with HMAC-SHA256; a service-only database ledger rejects reused invocation IDs.
- A dedicated Supabase Edge Function validates the signature, checks the OWNER service gates and AI permissions, runs the existing read-only architecture inspection, and claims at most one queue task.
- The task is sent to the shared AI adapter as untrusted input. The scheduled agent has no tools and cannot modify code, database records, wallets, permissions, deployments or payments.
- Results are written only to the existing OWNER task queue through its service-role-only claim/finalize RPCs.
- Failed tasks return to REQUESTED only while their configured attempt limit allows it. Expired leases can be reclaimed on a later tick.

## Fail-closed requirements

The scheduler does not claim tasks unless all of these are true:

- `OWNER_AGENT_ENABLED=true`
- `OWNER_AGENT_SCHEDULER_ENABLED=true`
- `OWNER_INSPECTOR_INGEST_KEY` exists
- `SUPABASE_SERVICE_ROLE_KEY` is available to the Edge Function
- the unique OWNER profile can be resolved
- the automation agent has `workflow.run`
- the owner-control-agent has `models.select`
- the architecture inspector returns a valid report
- a supported free provider is explicitly configured

Scheduled AI currently supports only:
- OpenRouter with a model identifier ending in `:free`; or
- Groq with an allowlisted model and `AI_ZERO_SPEND_CONFIRMED=true`.

Cloudflare AI and Ollama remain blocked for scheduled execution because the current shared adapter requires a human AAL2 bearer token for those providers. The scheduler never impersonates an OWNER or bypasses human AAL2.

## Database prerequisite

The new migration `20261204193000_owner_agent_scheduler_run_ledger.sql` must be reviewed and applied to the intended Supabase project before the scheduler function is deployed or enabled. It creates only a service-role-only idempotency ledger. Do not replay the migration or use an unreviewed bulk migration push. Validate it on a disposable staging project first, then use the normal approved migration process.

## Secret setup (manual approval required)

Generate one random secret of at least 32 characters in a password manager or local secure generator. Use the exact same value in both places; never commit it, put it in this repository, or send it in chat.

1. Supabase project secrets:
   - `OWNER_AGENT_SCHEDULER_SECRET` = the generated shared secret
   - `OWNER_AGENT_SCHEDULER_ENABLED` = `true`
   - Confirm `OWNER_INSPECTOR_INGEST_KEY` already exists. Do not replace it unless deliberately rotating the inspector key.
   - Confirm `OWNER_AGENT_ENABLED` is already `true`; do not turn it on without reviewing the provider and permissions.
2. Cloudflare Worker secret:
   - `SCHEDULER_SHARED_SECRET` = the exact same generated shared secret.
3. Deploy the Edge Functions with the checked-in config:
   - `supabase functions deploy owner-architecture-inspector --project-ref gsybqmxspsuvtypmhtwr`
   - `supabase functions deploy owner-agent-scheduler --project-ref gsybqmxspsuvtypmhtwr`
4. Deploy this isolated Worker:
   - From this directory, run `npx wrangler secret put SCHEDULER_SHARED_SECRET` and paste the secret when prompted.
   - Run `npx wrangler deploy`.
5. Check Cloudflare Workers > cash-zone-owner-scheduler > Triggers > Cron Triggers and Cron Events. Confirm the first scheduled invocation and then inspect the OWNER task queue for a completed consultative report.

Do not put the Supabase service-role key in Cloudflare. It stays inside Supabase Edge Function secrets. Do not disable AAL2 on any human OWNER endpoint.

## Costs and limits

The Worker performs one small signed HTTPS request every 15 minutes. This design does not use Workers AI. Cloudflare free-plan quotas and Supabase Edge Function quotas still apply and can change; verify the current account plan before enabling the trigger. AI calls are blocked unless the selected provider is explicitly in its free mode, but free-provider quotas and availability are not guaranteed.

## Protocol v2 and tests

The Worker and Edge Function must use the same HMAC-SHA256 v2 canonical message:

`v2\\nPOST\\n/functions/v1/owner-agent-scheduler\\n<timestamp_ms>\\n<invocation_uuid>\\n<sha256(raw_body)>`

The signature is unpadded base64url (32-byte digest), timestamp tolerance is 120 seconds, the invocation ID is an RFC 4122 v4 UUID, and the raw UTF-8 body is limited to 2 KiB. Requests are HTTPS-only and target the exact Edge Function path. The v1 `timestamp.requestId.body` signature is rejected.

From the repository root:

```sh
npm run test:owner-scheduler
npm run test:owner-scheduler-policy
```

The suite covers HMAC v2/tampering/legacy rejection, a mocked Cron delivery, duplicate invocation IDs, concurrent claim simulation, expired lease recovery, stale-worker finalization rejection, and a rollback simulation. The concurrency/lease/rollback cases use a deterministic in-memory harness plus source-policy assertions; they do not replace integration tests against PostgreSQL RPCs in a disposable staging database.

The scheduler is intentionally not deployed or enabled by this PR. A human must configure the two matching secrets and enable the server gate after review.
