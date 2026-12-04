# Supabase backup readiness — 2026-12-04

## Read-only production verification

The configured Supabase project has an internal schema named `cashzone_backup_20261204_01`, recorded by migration `cashzone_pre_security_backup_20261204` at 2026-12-04 15:05:39 UTC.

Its manifest reports:
- 46 public tables copied;
- 765 rows copied;
- approximately 1,859,584 bytes of source table storage at capture time.

The snapshot schema and tables are not accessible to `anon`, `authenticated`, or `service_role` according to current privilege checks; `postgres` has schema USAGE. This is a useful internal, same-database forensic snapshot with restricted application access.

## Why this is not a restorable backup

The recorded migration creates table copies using `CREATE TABLE ... AS TABLE`, plus metadata copies of function definitions, RLS policies, and default privileges. It does not create an independent off-site backup, and the copied tables do not constitute a complete PostgreSQL restore package with all original constraints, indexes, triggers, ownership, extensions, roles, and platform configuration. It is also stored in the same production database and is therefore not protection against project/database loss.

It does not cover Supabase Storage binary objects, Edge Function secrets, OAuth/SMTP credentials, DNS, Telegram configuration, or partner-provider settings.

## External backup workflow status

The repository contains:
- `.github/workflows/supabase-free-artifact-backup.yml`
- `.github/workflows/supabase-blomp-backup.yml`

Both are explicitly opt-in and disabled unless their GitHub Actions variable is set to `true`. Current workflow artifact inventory (101 artifacts across all pages) showed GitHub Pages build artifacts and Gitleaks reports, but no `cash-zone-postgres` backup artifact. No verified Blomp backup object or completed staging restore was confirmed.

## Required configuration — keep secrets out of chat

For the short-retention GitHub artifact fallback, an authorized repository maintainer must configure:
- Actions variable `CZ_FREE_BACKUP_ENABLED=true` only after the remaining settings are ready;
- Actions variable `CZ_BACKUP_AGE_RECIPIENT` with the public age recipient;
- Actions secret `CZ_BACKUP_DATABASE_URL` with the dedicated PostgreSQL connection URI.

For the separate Blomp backup account, configure:
- Actions variable `BLOMP_BACKUP_ENABLED=false` initially;
- Actions variable `BLOMP_S3_ENDPOINT` with the endpoint confirmed for the backup account;
- Actions variable `BLOMP_BACKUP_BUCKET` with its bucket;
- Actions secret `BLOMP_BACKUP_ACCESS_KEY_ID`;
- Actions secret `BLOMP_BACKUP_SECRET_ACCESS_KEY`;
- the same dedicated database URI and public age recipient settings above.

Do not reuse the AI account's `AI_BLOMP_*` secrets. Never paste secrets into issues, pull requests, code, logs, or ChatGPT. Keep the age private key offline.

## Validation sequence

1. Confirm the dedicated backup account, bucket, S3 keys, endpoint, PostgreSQL connection URI, and offline age private key.
2. Run one manual encrypted backup only after the required GitHub settings are in place.
3. Download the object and checksum; verify SHA-256.
4. Decrypt with the offline age private key.
5. Restore into an isolated empty staging database.
6. Verify schema, row counts, RLS, functions, triggers, and application smoke tests.
7. Only then mark the backup path as operational and consider production memory migrations.

## Explicit non-actions

No production rows, wallet balances, transactions, migrations, secrets, feature flags, or backup settings were changed during this verification. Neither backup workflow was enabled or dispatched.
