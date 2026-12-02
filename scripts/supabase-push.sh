#!/usr/bin/env bash
set -euo pipefail

# Production safety gate: remote migration versions currently do not match the
# short numeric prefixes used by several repository files. Never auto-replay.
if [ "${CASH_ZONE_MIGRATIONS_RECONCILED:-}" != "true" ]; then
  cat >&2 <<'MESSAGE'
BLOCKED: CASH ZONE migration history has not been reconciled.
The live Supabase project has 26 recorded migrations, while repository
migration filenames use legacy short prefixes and two later files use
different timestamps from the remote history.
Do not run db push until a reviewed, exact version-to-file mapping is committed.
MESSAGE
  exit 4
fi

if [ -f .env.local ]; then
  project_ref=$(node --input-type=module -e '
    import { readFileSync } from "node:fs";
    const line = readFileSync(".env.local", "utf8")
      .split(/\r?\n/)
      .find((entry) => entry.startsWith("VITE_SUPABASE_URL="));
    if (!line) process.exit(0);
    const url = new URL(line.slice(line.indexOf("=") + 1).trim());
    if (url.protocol !== "https:" || !url.hostname.endsWith(".supabase.co")) {
      console.error("VITE_SUPABASE_URL must be an HTTPS Supabase project URL.");
      process.exit(1);
    }
    process.stdout.write(url.hostname.split(".")[0]);
  ')
else
  project_ref=""
fi

project_ref=${SUPABASE_PROJECT_REF:-$project_ref}
database_url=${SUPABASE_DB_URL:-}
case "$database_url" in
  postgres://*) database_url="postgresql://${database_url#postgres://}" ;;
esac
if [ -z "$project_ref" ] && [ -z "$database_url" ]; then
  echo "Set SUPABASE_PROJECT_REF or SUPABASE_DB_URL, or configure VITE_SUPABASE_URL in .env.local." >&2
  exit 1
fi

if [ -n "$database_url" ]; then
  # Supabase CLI uses --db-url for a direct database connection.
  npx --yes supabase db push --db-url "$database_url"
else
  # Hosted projects must be linked before db push; the CLI then targets --linked.
  if [ -n "${SUPABASE_DB_PASSWORD:-}" ]; then
    export SUPABASE_DB_PASSWORD
  fi
  npx --yes supabase link --project-ref "$project_ref"
  npx --yes supabase db push --linked
fi
