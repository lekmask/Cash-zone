# CASH ZONE OWNER gateway and runtime trigger

This is an isolated Cloudflare Worker for OWNER command traffic. It is not the public app Worker and does not replace GitHub Pages or Vercel.

## Phone-to-server path

iPhone SE / iPhone 13 -> Cloudflare Worker `POST /owner/commands` -> Supabase Edge Function `owner-agent-command` -> server-side OWNER checks and queue writes.

The phones do not receive a Supabase URL, publishable key, service-role key, or direct database credentials through this gateway. The source-device field is a client-declared label (`iphone-se` / `iphone-13`), while the authenticated OWNER JWT is the actual identity proof; cryptographic per-device enrollment is a later hardening step. The user's session JWT is forwarded for OWNER and AAL2 validation. This gateway covers the OWNER command channel only; it does not yet migrate the app's existing Auth or all product APIs away from their current Supabase client.

## Runtime path

Cloudflare Cron -> HMAC-signed `owner-agent-runtime` request -> service-role-only queue claim -> agent registry and permission check -> allowlisted executor -> task/event journal -> OWNER status endpoint.

The Worker stores no Supabase service-role/secret key. The service key remains in Supabase Edge Function secrets. The runtime fails closed if the kill switch, signature, unique OWNER, agent status, permission, provider, or executor configuration is missing.

## Setup after review

Set Worker variables/secrets:
- `SUPABASE_URL`: Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: publishable key (not a secret key).
- `OWNER_RUNTIME_SHARED_SECRET`: random 32+ character HMAC secret. Set the same value as Supabase Edge Function secret `OWNER_AGENT_RUNTIME_SECRET`.

Set Supabase Edge Function secrets:
- `SUPABASE_SERVICE_ROLE_KEY` (or the project-supported server secret, if the function is updated to use it).
- `OWNER_AGENT_ENABLED=true`
- `OWNER_AGENT_RUNTIME_ENABLED=true` only after review.
- `OWNER_AGENT_RUNTIME_SECRET` (same value as the Worker secret).
- `GITHUB_READ_TOKEN` only if read-only GitHub adapters are approved; grant only required read scopes.

Deploy only after the additive migration has been reviewed and tested on a disposable staging project. Do not enable the Cron trigger in production until OWNER AAL2, agent registry activation, permissions and secrets are verified. No production migration or deployment is performed by this PR.

## Scope and limits

The command gateway and runtime are isolated. Existing Auth, wallet, missions, withdrawals and product data flows are not silently rewritten. Existing configured AI profiles do not automatically become autonomous processes. Each executor must be allowlisted and permission-checked; unsupported classic agents remain blocked instead of being simulated. External GitHub adapters are read-only. No code writes, PR merges, deployments, financial operations, permission changes or data deletion are available to agents.
