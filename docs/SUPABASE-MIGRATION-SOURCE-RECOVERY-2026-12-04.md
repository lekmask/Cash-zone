# Supabase migration source recovery — 2026-12-04

## Scope

Read-only recovery of migration SQL statements from the live Supabase migration history for project `gsybqmxspsuvtypmhtwr`. The live history contained 48 migrations, while the repository snapshot contained 35 entries. Thirteen applied migrations were missing from the snapshot; eight SQL source files were also missing from the repository.

## Recovered source files

- `20261204080230_revoke_anon_agent_task_access.sql`
- `20261204083919_owner_foreman_realtime_channel.sql`
- `20261204083957_sync_foreman_task_realtime_status.sql`
- `20261204112831_optimize_remaining_auth_rls_policies.sql`
- `20261204161514_shared_owner_account_members.sql`
- `20261204175707_private_chat_quota_require_aal2.sql`
- `20261204175709_validate_active_gift_catalog_purchase.sql`
- `20261204180648_normalize_security_definer_search_paths.sql`

Five additional entries were added to the snapshot because their SQL source files already existed in the repository:
- `20261204150228_security_least_privilege_api_grants.sql`
- `20261204150539_cashzone_pre_security_backup_20261204.sql`
- `20261204150853_revoke_anon_sensitive_table_reads.sql`
- `20261204155419_restore_aal2_owner_account_resolver.sql`
- `20261204155518_remove_redundant_owner_select_policies.sql`

## Safety

- SQL was read from `supabase_migrations.schema_migrations`; no SQL was executed against production.
- No migration was applied, replayed, marked as reconciled, or rolled back.
- No application tables, wallets, balances, transactions, user accounts, or secrets were modified.
- These files document migrations that are **already applied** to production. They are source recovery only, not instructions to run `supabase db push`.
- The migration named `cashzone_pre_security_backup_20261204` creates a schema-level snapshot when run; it must not be replayed on the live project.
- The snapshot maps version/name to source files; it is not a cryptographic checksum comparison.

## Next gate

Keep production migration push blocked until a disposable staging database, backup restoration test, migration dry-run, and USER/OWNER authorization regression tests have been completed.
