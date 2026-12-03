# Supabase production target and release gates

Last repository inspection: 2026-12-03.

## Canonical target recorded in this repository

The repository currently records `gsybqmxspsuvtypmhtwr` as its production Supabase project reference in both:

- `.github/workflows/deploy-pages.yml` (`VITE_SUPABASE_URL` used for the Pages build)
- `supabase/migrations/remote-history.json` (read-only migration-history snapshot)

The Supabase project name in `supabase/config.jsonc` is `cash-zone`.

A Supabase Preview check on GitHub has linked to project reference
`fgcceegdnrtdgskvwjlr`. That is a different project reference. The repository
cannot inspect the connected Supabase GitHub App installation or change its
Dashboard integration. Treat this as an integration/preview target discrepancy
until an OWNER verifies which project the Preview integration is intended to use.
Do not copy the Preview reference into production configuration just to make the
check green.

## Safe release sequence

1. Confirm the production project in Supabase Dashboard is
   `gsybqmxspsuvtypmhtwr` before changing anything.
2. Confirm the Supabase GitHub integration is connected to the intended project
   and branch. If Preview is intentionally a separate staging project, document
   that separately and seed its migration history intentionally.
3. Read the actual remote migration history from the confirmed project. Compare
   every version and SQL source with the repository; the committed snapshot is
   version/name evidence, not a live query or checksum.
4. Take a backup and prove it can be restored before applying migrations.
5. Deploy Edge Functions only after their local source, remote dependencies,
   environment variables, and secrets have been reviewed.
6. Add Blomp credentials only through Supabase Function Secrets. Keep memory
   writes disabled until upload, read, delete, quota, and restore tests pass.
7. Verify email redirect URLs and SMTP in the same confirmed Supabase project.
   Repository config alone does not update Dashboard Auth settings.

## Existing guardrails

- `scripts/supabase-push.sh` blocks writes unless migration reconciliation,
  SQL-content verification, backup verification, and explicit apply flags are
  supplied. Dry-run is the default.
- `scripts/supabase-deploy.sh` requires source verification and explicit
  deployment confirmation; it does not prune remote functions.
- `scripts/verify-supabase-project-ref.mjs` verifies that the Pages build
  target matches the repository's recorded production migration reference.

These checks reduce accidental cross-project operations. They do not prove
that a remote Dashboard, GitHub Preview integration, Auth provider, database,
Edge Function, or Blomp bucket is configured or deployed.
