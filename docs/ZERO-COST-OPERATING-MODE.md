# CASH ZONE — Zero-cost operating mode

Last reviewed: 2026-12-04

## Owner policy

The target operating budget is **€0/month**. This means no paid plan, paid inference, paid API, paid storage, paid email/SMS, paid domain, or paid automation may be enabled by default. A free tier is not unlimited: each provider's quotas, inactivity rules, fair-use policy, and terms remain binding.

No service may silently fall back to a billable provider. If a free allowance is exhausted, the affected feature must pause or switch to an explicitly configured free alternative. It must never incur a charge to keep operating.

## Verified repository state (not a claim of live billing status)

- The public frontend is published through GitHub Pages. The repository's latest verified Pages run for commit `95c3db63b754f3c9bd7e21e1b6fa51451c1b775a` completed successfully.
- Supabase is the backend recorded by the repository. Its published Free plan currently includes bounded database, storage, egress and Edge Function allowances; free projects can pause after inactivity. The owner must verify the actual project plan and usage in the dashboard.
- At the `main` snapshot before PR #198, `private-chat`, `prediction-agent`, `owner-control-agent` and `owner-architecture-inspector` still used OpenAI credentials. The PR branch replaces the chat and OWNER agent inference with the shared free-only router and keeps predictions fail-closed. Do not assume those changes are live until the PR is merged and functions are deployed.
- `private-chat` retains the database quota of 30 messages/day. That quota is a product guardrail, not a free-inference entitlement.
- Memory storage is not yet reconciled with the intended SFTP architecture. The worker code and secret documentation still contain Blomp/S3-compatible integration references, while the architecture UI now describes SFTP. Do not represent SFTP as deployed until the runtime is actually migrated and tested.
- No repository inspection can prove that the user's Supabase, storage, inference or email accounts are on a $0 plan or have unused free quota.

## Target zero-cost architecture

1. **Frontend:** keep GitHub Pages while its free usage and terms fit the project.
2. **Database and authentication:** keep the existing Supabase project only while the account is on the Free plan and usage stays inside its allowances. Monitor usage; accept inactivity pausing. Do not upgrade automatically.
3. **Inference:** use the isolated Cloudflare Workers AI adapter added in `cloudflare/cash-zone-ai-free/` only after Workers Free / zero-spend status is confirmed. Cloudflare currently advertises 10,000 Neurons/day at no charge; this is not unlimited, and Workers Paid can bill above the daily allowance. Never fall back to OpenAI or another paid provider.
4. **Authentication:** Supabase Free does not include its built-in leaked-password check. Keep AAL2, login rate limits and password-reset throttling; require long, unique passphrases (at least 12 characters) and never reuse passwords. This is a risk-reduction measure, not an equivalent breached-password database check. Do not send full passwords to third-party checkers.
5. **Backups:** the in-project snapshot is not an independent backup. Until an independent free destination is verified, use encrypted offline exports; never commit auth users, personal data, wallets or transactions to GitHub. Cloudflare R2's free allowance can be evaluated later, but do not enable it until billing and retention controls are verified.
6. **Automation:** use GitHub Actions only within the applicable free minutes and repository limits. The Cloudflare AI adapter security tests now run in the quality workflow. Schedule work conservatively; no always-on worker is promised by a free CI plan.
7. **Email, SMS, domains and integrations:** disabled unless a verified free allowance exists and the owner has explicitly configured it. Never send paid SMS or trigger paid transactional services.

## Required implementation gates

- Add an explicit `AI_PROVIDER`, `AI_BASE_URL`, `AI_MODEL` and server-only `AI_API_KEY` configuration, with an allowlist of supported provider hosts.
- Remove implicit OpenAI fallback. A missing, exhausted or failed free provider must return a clear unavailable response and must not try a billable provider.
- Add per-provider request/token ceilings, daily budget set to zero currency spend, concurrency limits, timeout, retry backoff and usage logging that excludes prompts/secrets.
- Keep paid provider support disabled unless the OWNER deliberately changes the policy through an authenticated, audited action. A chat message alone must not change billing configuration.
- Migrate memory storage to SFTP only after the server endpoint and credentials are supplied directly to the server secret store, then test upload, read, delete, quota handling and restore.
- Verify Supabase plan, current usage, project inactivity and storage provider in their dashboards. These account facts cannot be established from repository source code.
- Test all functions with missing credentials, provider quota exhaustion, network failure and an attempted paid-provider fallback. All must fail closed without charges.

## Current status

**The code conversion is prepared in PR #198 but is not yet live.** The branch adds Groq/OpenRouter routing, a gated Cloudflare Worker adapter, a private Ollama tunnel adapter, AAL2 enforcement for the OWNER chat, and a regression check that blocks direct OpenAI call sites. The Cloudflare Worker and Supabase Edge Functions are not deployed; the connected Cloudflare API still lacks Billing Read, so Workers plan and spend policies cannot be confirmed. Predictions remain disabled pending an approved source. The memory runtime still has Blomp references. No secrets, Supabase data, balances, transactions or production Edge Functions were changed.



## Cloudflare AI evaluation (2026-12-04)

- The connected Cloudflare account contains an existing `cash-zone` Worker serving static assets. Its current settings show no AI binding and no script secrets. Do not overwrite or repurpose it.
- A separate isolated Worker source is prepared at `cloudflare/cash-zone-ai-free/`. It uses the Workers AI model `@cf/zai-org/glm-4.7-flash`, validates the Supabase session and the `is_owner_aal2()` RPC, and returns a Responses-compatible payload.
- Cloudflare's published free allocation is 10,000 Neurons per day. The `glm-4.7-flash` model is listed among models available on Workers Free. The allocation resets daily; usage beyond it can be billed on Workers Paid.
- The Cloudflare API connection does not currently have Billing Read permission. Account subscription, payment profile and spend policies returned 403. Therefore the actual Workers plan and any spending guardrail cannot be confirmed from this connection.
- **No Worker has been deployed and no AI inference has been invoked.** Do not activate the adapter until the account is confirmed to be on Workers Free (or a strict zero-spend guardrail is confirmed). The existing OpenAI integrations remain a separate conversion task; they must not be enabled under the €0 policy.
- Tests: `npm run test:cloudflare-ai`.

## Official references

- Supabase pricing and Free plan: https://supabase.com/pricing
- Ollama local model quickstart: https://ollama.readthedocs.io/en/quickstart/
- Ollama download and local/cloud distinction: https://ollama.com/download


## Routeur IA zéro coût — branche feature/zero-cost-ai-router

- Un module commun Edge Functions est ajouté dans supabase/functions/_shared/ai-provider.js.
- Les seuls endpoints autorisés sont Groq et OpenRouter, codés en dur ; aucune URL de fournisseur fournie par le client.
- OpenRouter est limité aux modèles dont l'identifiant se termine par :free. Groq exige une liste blanche de modèles et le secret AI_ZERO_SPEND_CONFIRMED=true après contrôle du compte.
- private-chat et les deux agents OWNER utilisent le routeur ; aucune clé OPENAI_API_KEY n'est lue par ces chemins.
- prediction-agent est suspendu : l'ancien service combinait inférence payante et recherche web avec citations. Il reste indisponible tant qu'une recherche gratuite et vérifiable n'est pas branchée.
- Les appels gratuits restent soumis aux quotas et conditions des fournisseurs. Ce changement ne prouve pas le statut de facturation des comptes externes et ne garantit pas une disponibilité illimitée.
- Aucun secret n'a été ajouté et aucune Edge Function n'a été déployée. Le runtime de production reste inchangé tant que cette branche n'est pas fusionnée puis configurée/testée.


## Mise à jour des cinq chantiers IA (2026-12-04)

- Le routeur partagé prend en charge Groq, OpenRouter :free, Cloudflare Workers AI (Worker dédié avec AAL2) et Ollama privé via Cloudflare Access.
- Les appels Cloudflare exigent une confirmation explicite `AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED=true` côté Edge Function et Worker. Le Worker dédié est défini dans `cloudflare/cash-zone-ai-free/wrangler.toml`, sans toucher au Worker statique existant.
- Le routeur Ollama exige un hôte HTTPS strictement égal à `OLLAMA_ALLOWED_HOST` et un service token Cloudflare Access. L'instance locale doit être disponible en permanence ; cela n'est pas un hébergement gratuit illimité.
- La fonction de pronostics reste suspendue. Open-Meteo gratuit est réservé à l'usage non commercial ; ses conditions excluent les applications commerciales et publicitaires. CASH ZONE ne doit pas l'utiliser sans licence commerciale.
- Aucun secret réel n'a été ajouté. Aucun Worker Cloudflare, tunnel Ollama ou Edge Function Supabase n'a été déployé. Aucun portefeuille, solde ou transaction n'a été modifié.
