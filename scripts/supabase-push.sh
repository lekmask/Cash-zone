#!/usr/bin/env bash
set -euo pipefail
readonly SUPABASE_CLI_VERSION="3.5.0"
if [[ "${CASH_ZONE_MIGRATIONS_RECONCILED:-}" != "true" ]]; then
  echo "BLOCKED: review the committed remote migration baseline, then set CASH_ZONE_MIGRATIONS_RECONCILED=true." >&2
  exit 4
fi
node scripts/verify-migration-history.mjs
project_ref="${SUPABASE_PROJECT_REF:-}"
if [[ -z "$project_ref" && -f .env.local ]]; then
  project_ref=$(node --input-type=module -e '
    import { readFileSync } from "node:fs";
    const line = readFileSync(".env.local", "utf8").split(/\r?\n/).find((entry) => entry.trim().startsWith("VITE_SUPABASE_URL="));
    if (!line) process.exit(0);
    const raw = line.slice(line.indexOf("=") + 1).trim().replace(/^["\x27]|["\x27]$/g, "");
    const url = new URL(raw);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".supabase.co")) process.exit(1);
    process.stdout.write(url.hostname.split(".")[0]);
  ')
fi
database_url="${SUPABASE_DB_URL:-}"
if [[ -n "$database_url" ]]; then
  if [[ "$database_url" != postgres://* && "$database_url" != postgresql://* ]]; then echo "Invalid SUPABASE_DB_URL scheme." >&2; exit 1; fi
  target="$database_url"; target_label="direct database URL (redacted)"
else
  if [[ ! "$project_ref" =~ ^[a-z]{20}$ ]]; then echo "Set SUPABASE_PROJECT_REF or VITE_SUPABASE_URL in .env.local." >&2; exit 1; fi
  target="$project_ref"; target_label="$project_ref"
fi
supabase_cli=(npx --yes "supabase@${SUPABASE_CLI_VERSION}")
if [[ "${CASH_ZONE_APPLY_MIGRATIONS:-}" == "true" ]]; then
  [[ "${CASH_ZONE_MIGRATION_CONTENTS_VERIFIED:-}" == "true" ]] || { echo "BLOCKED: verify migration SQL contents first." >&2; exit 5; }
  [[ "${CASH_ZONE_BACKUP_VERIFIED:-}" == "true" ]] || { echo "BLOCKED: verify a restorable backup first." >&2; exit 6; }
  echo "Applying reviewed migrations to ${target_label}. This changes the remote database."
  "${supabase_cli[@]}" db push --remote="$target" --yes
else
  echo "Read-only migration dry-run for ${target_label}. No database changes will be applied."
  "${supabase_cli[@]}" db push --dry-run --remote="$target"
fi
