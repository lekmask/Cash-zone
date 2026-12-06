# CASH ZONE provider adapter registry

This first registry is a server-side **catalog and admission guard**, not a universal integration bus.

## What is registered

- Metadata-only provider catalog: Supabase, Blomp, Cloudflare, GitHub, Telegram, Groq, OpenRouter, OpenAI, Anthropic, Stripe, PostHog and Ollama.
- Two existing implementation references: the shared AI provider router and the GitHub read-only runtime.
- An explicit operation allowlist and capability check (`read` / `write`).
- Fail-closed resolution for unknown adapters, provider mismatches, unapproved operations, missing capabilities and every adapter not yet explicitly OWNER-validated.
- A lifecycle vocabulary from `DISCOVERED` through OWNER validation and publication, with `BLOCKED` / `SUSPENDED` safety states.

## Important boundaries

- A provider appearing in the catalog does **not** mean it is connected, credentialed, contract-tested or published.
- The AI router only accepts provider identifiers actually implemented in `ai-provider.js`. OpenAI and Anthropic remain catalog entries only; they are not falsely advertised as working adapters.
- GitHub runtime access is read-only. No write operation is registered.
- Blomp remains the selected memory-storage provider and its required protocol remains FTP/SFTP. This registry does not silently substitute S3, MEGA or another storage service.
- Credentials are never represented in this catalog. Runtime secrets must stay in server-side secret storage.
- The registry is not yet wired into every Edge Function or UI workflow. Do not treat this commit as activating provider integrations. Even the current `REVIEWED` adapters are denied at invocation time until a future OWNER-approved state transition is implemented.

## Required before activation

1. Server-side OWNER/AAL2 and per-agent permission checks before every operation.
2. Versioned input/output schemas, size/time bounds, idempotency, retries and webhook signature verification.
3. Secret isolation, quotas/cost ceilings, kill switch and revocation.
4. Append-only redacted audit events with actor, device, approval, provider, operation and outcome.
5. Contract, security, failure, quota and revocation tests.
6. Independent OWNER approval before moving an adapter to `OWNER_VALIDATED` and `PUBLISHED`.

## Test

Run `npm run test:provider-adapter-registry`. The test is included in `check:ci`.

This branch is a draft implementation and requires CI and security review before merge.