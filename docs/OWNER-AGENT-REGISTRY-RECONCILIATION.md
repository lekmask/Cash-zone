# CASH ZONE — OWNER agent registry reconciliation

Audit date: 2026-12-05  
Scope: read-only comparison of `supabase/functions/_shared/owner-agent-domains.json` with the live `public.ai_agent_registry` table.

## Observed counts

| Source | Count |
|---|---:|
| Declared roles in manifest | 62 |
| Registered roles in Supabase | 56 |
| Missing registrations | 6 |
| AI_SPECIALIST / CONFIGURED / enabled | 49 |
| AUTOMATION / ACTIVE / enabled | 4 |
| AUTOMATION / CONFIGURED / enabled | 1 |
| AUTOMATION / PLANNED / enabled | 2 |

The lead agent `owner-control-agent` is currently `CONFIGURED`. The `automation` role is `PLANNED`. The runtime intentionally blocks non-ACTIVE agents; this is a fail-closed control, not a reason to grant permissions automatically.

## Missing manifest roles

- `system-cartographer`
- `assistant-system-cartographer`
- `blomp-memory-manager`
- `assistant-blomp-memory-manager`
- `execution-integration-main`
- `assistant-supabase-integration`

## Required OWNER decisions

1. Confirm whether each missing role is still required or has been superseded.
2. Confirm assistant-to-parent relationships before inserting registry rows.
3. If retained, register them initially as disabled / PLANNED with no permission grants.
4. Review the lead agent and automation activation separately. Do not mark either ACTIVE merely to make the queue run.
5. Grant only the minimum read-only permissions needed for the first staging test; keep GitHub writes, migrations, deployment, wallet, payment, and user-data mutations unavailable.

## Activation prerequisites

- No dedicated CASH ZONE staging Supabase project was found. The connected account contains the CASH ZONE production project and a separate CENTRAL BLUMP project; CENTRAL BLUMP must not be used as CASH ZONE staging. The OWNER must provide a dedicated CASH ZONE staging project before activation.
- Deploy the reviewed runtime and command Edge Functions to that dedicated staging project.
- Configure HMAC and Supabase secrets through the secret manager; never store values in Git.
- Activate `owner-control-agent` and the selected read-only agents only after explicit OWNER approval.
- Run a no-op task, verify event ordering, replay protection, lease recovery, and independent review.
- Keep production read-only until staging evidence and OWNER sign-off are complete.

## Safety boundary

This document records an observed registry mismatch only. It does not create agents, change statuses, grant permissions, modify user data, or activate any worker.
