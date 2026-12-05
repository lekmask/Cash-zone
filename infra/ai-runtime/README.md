# CASH ZONE — Cloud multi-engine AI runtime

Status: **foundation only — not deployed**  
Target mode: **autonomous agent model selection, OWNER-governed actions**  
Target engines: Ollama, llama.cpp, vLLM, LocalAI  
Gateway: LiteLLM

## Existing resources verified

- The production branch already contains `src/AIArchitecture.jsx` and `src/ai-architecture.css`.
- The current graph editor still saves its editable layout to browser `localStorage`; it is not yet a collaborative server-backed graph. This branch adds a live read-only event feed from the existing `owner_agent_messages` table, using the existing Realtime publication. That feed synchronizes foreman task/message status, not graph layout.
- Supabase already contains the agent registry, permission catalog/grants, task queue, resource locks, agent messages and architecture audit snapshots.
- The current `owner_architecture_snapshots` table is an audit snapshot store. Do not repurpose it as mutable graph state.
- The shared AI provider adapter supports Groq, OpenRouter, Cloudflare and Ollama, and this branch adds a guarded LiteLLM gateway adapter for four fixed aliases. Ollama's direct provider path still requires a private HTTPS endpoint protected by Cloudflare Access. llama.cpp, vLLM and LocalAI still require deployed backend endpoints behind LiteLLM.
- Google Cloud Terraform currently defines a read-only GitHub audit identity. It does not provision GPU/CPU inference capacity or deploy these engines.

## Target topology

1. Browser / Telegram clients use the existing OWNER UI.
2. Supabase remains the source of truth for accounts, agent registry, permissions, tasks, audit and graph metadata.
3. The Contremaître dispatches work to the existing agent profiles. Each agent may select only from its server-side model allowlist.
4. A private LiteLLM gateway exposes stable model aliases. It is not reachable directly from the public browser.
5. Ollama, llama.cpp, vLLM and LocalAI run as private inference services. The gateway is the only permitted ingress.
6. Blomp remains the user's chosen memory-file storage. Supabase stores references, ownership, metadata and access policy; do not silently migrate memory files to another provider.

## Model selection and autonomy

Autonomy applies to choosing a model and carrying out pre-authorized, reversible, low-risk analysis. It does **not** grant agents new permissions.

- Map `agent_key -> allowed model aliases` on the server, never from browser-supplied URLs.
- Preserve the existing permission check before every tool/action.
- Keep wallet, withdrawals, commissions, identity, permission grants, production deploys and destructive operations behind OWNER approval and fresh AAL2.
- Keep financial/KYC/credential data out of model prompts. Reuse the existing redaction and data-classification controls.
- No model may read provider secrets or receive a service-role key.
- Use one selected provider per request. No automatic paid fallback.

## LiteLLM gateway policy

The adjacent `litellm.config.yaml.example` is an uncredentialed template:
- private network only;
- master key supplied through runtime secret storage;
- provider API keys supplied through runtime secret storage;
- zero retries and an empty fallback list;
- one model alias per backend, so agents can choose explicitly;
- no model or endpoint supplied directly by end users.

Do not expose LiteLLM's admin UI or management API publicly. Restrict management to OWNER-authenticated server-side workflows.

## Cloud deployment design

The existing GCP project configuration is read-only audit automation, not an inference deployment. Before provisioning:
1. Confirm the cloud project, region, budget ceiling and billing owner.
2. Estimate accelerator needs. vLLM generally requires GPU capacity; Ollama, llama.cpp and LocalAI may use CPU or GPU depending on model and throughput.
3. Deploy the gateway and each inference backend in private services/subnets with authenticated service-to-service traffic. Put vLLM behind an authenticated reverse proxy or service mesh: its own API-key option does not authenticate every server endpoint.
4. Put model weights on persistent, access-controlled storage; this is separate from the Blomp memory archive.
5. Publish only the gateway's private service address to the backend application.
6. Add health probes, concurrency limits, quotas, per-agent model allowlists and usage telemetry without logging prompts or secrets.

Cloud hosting and open-source software do not imply zero infrastructure cost. GPU hours, persistent disks, egress and monitoring may incur charges.

## Shared online-only memory drive for iPhone SE and iPhone 13

`src/MemoryCloud.jsx` contains an online-only shared-drive UI layer for the same CASH ZONE OWNER account + AAL2, with a 20-second inventory refresh and no offline mirror. A fresh production inspection on 2026-12-05 confirms `memory-cloud` (v2) and `blomp-account-manager` (v2) are ACTIVE Edge Functions, and the multi-account registry tables/migration are present. However, the production `memory_storage_accounts`, `memory_storage_objects`, `memory_storage_routes` and `memory_storage_settings` tables currently have zero rows: no Blomp account, route, or write policy has been configured, and no encrypted storage round-trip has been verified. The current UI still does not expose the multi-account manager controls. Do not enable writes until an OWNER+AAL2 session adds an account, verifies connectivity, runs the encrypted write/read/decrypt/delete round-trip, configures every required namespace route, and explicitly enables writes. The production functions enforce OWNER/AAL2; do not bypass them or loosen RLS. The account registry is deployed, but real Blomp storage is not yet operational.

## Real-time Architecture Live persistence

The existing graph editor is local-only. The target server-backed design is additive:
- create a dedicated graph-state table rather than reusing audit snapshots;
- store graph JSON, owner/workspace, revision, updated timestamp and actor;
- enforce OWNER read/write with RLS and server-side AAL2 for mutations;
- publish only the necessary graph-state changes to Supabase Realtime;
- use optimistic concurrency (revision check) to prevent the iPhone SE and iPhone 13 from overwriting one another;
- append immutable audit snapshots for graph changes;
- keep secrets, API keys and private endpoint credentials out of graph JSON.

Production schema additions for `owner_architecture_configs`, `assistant_conversations` and `assistant_messages` are now present in the live migration history. The `user-assistant` Edge Function (v3) persists CASH ZONE chat turns through `append_assistant_messages`; the production conversation/message tables were empty at the time of this read-only check. This history does not itself implement Blomp archival of chat transcripts: messages currently persist in Supabase, and the Blomp-backed journal/export/import path remains a separate delivery item. The live project reports 59 applied migrations through `20261205165504`; compare every local migration filename and SQL body against production before further DDL. Never replay, fake-mark, or delete migrations merely to make counts match.

## Migration history reconciliation — blocking

A fresh read-only check on 2026-12-05 confirms that production already has `memory_storage_objects`, `memory_storage_audit`, `ai_memory_records` and `ai_memory_audit`. Its migration history includes `memory_cloud_storage_metadata` and `ai_memory_blomp_metadata` under versions `20261205004230` and `20261205004232`, which differ from the local filenames `20261203030000` and `20261203070000`. This resolves the earlier assumption that the memory tables were absent, but it does not prove that every local SQL file is equivalent to the applied production migration. Reconcile exact SQL contents and all remaining history differences before further DDL. Do not replay, fake-mark, or delete migrations merely to make counts match.

## Rollout gates

- [ ] Confirm cloud provider, region and monthly spend limit.
- [ ] Verify current PR 165 and 166 work; do not merge them as a batch.
- [ ] Reconcile exact local/production migration contents and run disposable Supabase replay/pgTAP.
- [ ] Add OWNER UI controls for the already-deployed Blomp account manager; add a Blomp account only through the authenticated UI and never paste credentials into chat/GitHub.
- [ ] Implement and test Blomp archival of assistant conversation transcripts, including explicit ChatGPT export/import; keep the ChatGPT app boundary explicit.
- [ ] Add and test the dedicated graph-state migration.
- [ ] Add LiteLLM adapter and provider tests without changing the existing provider defaults.
- [ ] Validate each engine with a health check and a harmless synthetic prompt.
- [ ] Verify per-agent model allowlists and that forbidden operations remain blocked.
- [ ] Test live graph edits from two sessions and stale-revision conflict handling.
- [ ] Run build, security tests, agent tests and end-to-end OWNER AAL2 tests.
- [ ] Deploy to a staging environment; obtain OWNER approval before production.

## Non-destructive change policy

This branch adds documentation, configuration examples, a guarded LiteLLM provider adapter with automated tests, and a live read-only foreman activity feed in Architecture Live. It does not modify production data, migrations, secrets, existing agents, wallets, or deployed services. Do not delete or overwrite existing runtime files as part of this phase.
