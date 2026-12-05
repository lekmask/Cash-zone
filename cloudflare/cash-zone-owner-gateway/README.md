# CASH ZONE OWNER gateway and runtime trigger

This is an isolated Cloudflare Worker for OWNER command traffic. It is not the public app Worker and does not replace GitHub Pages or Vercel.

## Device model: remote command clients only

The iPhone SE and iPhone 13 are OWNER command clients, not worker hosts, local coordinators, or runtime dependencies.

- Each phone may submit an authenticated OWNER instruction, inspect task status, and help coordinate or review results.
- The phones do not execute missions, run agents, own queue state, hold service credentials, or host the Contremaître.
- Once their assigned input/review actions are complete, either phone may disconnect. The queue, scheduler, workers, agent registry, leases, retries, and task journal must continue independently on the server.
- source_device is an optional audit label supplied by the client. It is not trusted identity, authorization, device attestation, a routing dependency, or a worker-selection signal. Missing or unknown labels must not block server execution.
- The authenticated OWNER session plus server-side OWNER, AAL2, and permission checks authorize command intake. The server runtime separately validates its signed scheduler request and agent permissions.

This means the two phones can be on different networks, leave the local network, or be powered off after submitting their work without interrupting an already accepted task. A disconnected phone cannot receive live updates while offline; the task remains server-side and can be inspected again after reconnection.

## OWNER command path

OwnerStudio -> Supabase Edge Function owner-agent-command -> OWNER + AAL2 validation -> service-side RPC -> task and event journal.

The browser no longer writes directly to owner_agent_tasks or owner_agent_task_events. The Edge Function is the authoritative command gateway. The Cloudflare Worker also exposes an optional POST /owner/commands front door for deployments that want Cloudflare to proxy that channel; it is not required by the current OwnerStudio implementation.

The authenticated OWNER JWT is the identity proof. The source-device field is currently a client-declared label (iphone-se / iphone-13 / unknown) and is retained for audit only. This gateway covers the OWNER task channel only; it does not migrate the app's existing Auth or all product APIs away from their current Supabase client.

## Runtime path

Cloudflare Cron -> HMAC-signed owner-agent-runtime request -> service-role-only queue claim -> agent registry and permission check -> allowlisted executor -> task/event journal -> OWNER status endpoint.

The runtime and task worker do not read device labels or require either iPhone to be connected. The Worker stores no Supabase service-role/secret key. The service key remains in Supabase Edge Function secrets. The runtime fails closed if the kill switch, signature, unique OWNER, agent status, permission, provider, or executor configuration is missing.

## Setup after review

Set Worker variables/secrets:
- SUPABASE_URL: Supabase project URL.
- SUPABASE_PUBLISHABLE_KEY: publishable key (not a secret key).
- OWNER_RUNTIME_SHARED_SECRET: random 32+ character HMAC secret. Set the same value as Supabase Edge Function secret OWNER_AGENT_RUNTIME_SECRET.

Set Supabase Edge Function secrets:
- SUPABASE_SERVICE_ROLE_KEY (or the project-supported server secret, if the function is updated to use it).
- OWNER_AGENT_ENABLED=true
- OWNER_AGENT_RUNTIME_ENABLED=true only after review.
- OWNER_AGENT_RUNTIME_SECRET (same value as the Worker secret).
- GITHUB_READ_TOKEN only if read-only GitHub adapters are approved; grant only required read scopes.

Deploy only after the additive migration has been reviewed and tested on a disposable staging project. Do not enable the Cron trigger in production until OWNER AAL2, agent registry activation, permissions and secrets are verified. No production migration or deployment is performed by this PR.

## Scope and limits

The command gateway and runtime are isolated. Existing Auth, wallet, missions, withdrawals and product data flows are not silently rewritten. Existing configured AI profiles do not automatically become autonomous processes. Each executor must be allowlisted and permission-checked; unsupported classic agents remain blocked instead of being simulated. External GitHub adapters are read-only. No code writes, PR merges, deployments, financial operations, permission changes or data deletion are available to agents.

## Explicit readiness boundary

This PR supplies the backend gateway and orchestration runtime, but does not silently declare the whole app migrated:
- The OWNER task queue in OwnerStudio.jsx now uses the authenticated owner-agent-command Edge Function and no longer writes task/event tables directly. Other product screens and Auth still use their existing Supabase client paths; this PR does not migrate every product API through Cloudflare.
- Device labels are audit-only and are not device attestation. The OWNER JWT identifies the authenticated account; a per-device enrollment/registration handshake remains future hardening if device-specific revocation is later required.
- The foreman can dispatch only the currently ACTIVE classic agents with registered read-only GitHub adapters. AI specialist profiles still marked CONFIGURED and classic agents marked CONFIGURED/PLANNED are logged as blocked, never promoted automatically.
- The current adapters collect read-only GitHub evidence. They do not run CI, write code, open/merge PRs, deploy, edit permissions, or perform financial actions. Additional deterministic adapters need their own schemas, least-privilege permissions, tests and review.
- No migration, secret, Cloudflare Worker, Edge Function or Cron trigger is applied/enabled by this PR. Production readiness requires staging tests, frontend gateway integration, secret configuration and explicit OWNER approval.
