# Supabase migration source recovery

This note records the recovery of four SQL source files that were present in the remote Supabase migration history but missing from the repository's `main` branch.

## Recovered files

| Remote version | Repository file | Source branch |
|---|---|---|
| `20261202003642` | `supabase/migrations/20261202003642_add_ayet_rewards_integration.sql` | `development` |
| `20261202035748` | `supabase/migrations/20261202035748_021_profiles_access_hardening.sql` | `development` / `security/secrets-and-hardening` |
| `20261202040208` | `supabase/migrations/20261202040208_022_rls_policy_initplan_optimization.sql` | `development` / `security/secrets-and-hardening` |
| `20261202073354` | `supabase/migrations/20261202073354_secure_integration_admin.sql` | `development` / `feat/secure-integration-admin-implementation` |

## Filename discrepancy

The recovered secure integration administration SQL was originally stored in Git as `20261202060000_secure_integration_admin.sql`, while the remote Supabase history records version `20261202073354` with name `secure_integration_admin`.

The recovered file is therefore stored under the remote version number so the repository filename corresponds to the migration history. Its SQL body was recovered from the original branch. This is a source-recovery operation, not a new database migration.

## Safety status

- The four versions already exist in the remote Supabase migration history.
- Read-only inspection confirmed the AYET reward event table and function, plus the OWNER integration administration tables and audit trigger function, exist in the live schema.
- No SQL was executed against production during this recovery.
- Do not run `supabase db push` or manually replay these files as part of this recovery.
- Before any future schema deployment, compare the complete local migration list against the remote history and run a reviewed dry-run in a separate staging project.
