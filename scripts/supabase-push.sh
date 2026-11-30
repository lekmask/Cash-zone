#!/usr/bin/env bash
set -euo pipefail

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

target=${database_url:-$project_ref}
args=(db push --remote="$target" --include-all --yes)
if [ -z "$database_url" ] && [ -n "${SUPABASE_DB_PASSWORD:-}" ]; then
  args+=(-p "$SUPABASE_DB_PASSWORD")
fi

npx --yes supabase "${args[@]}"
