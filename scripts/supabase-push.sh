#!/usr/bin/env bash
set -euo pipefail

if [ -f .env.local ]; then
  project_ref=$(sed -n 's/^VITE_SUPABASE_URL=https:\/\/\([^.]*\).*/\1/p' .env.local)
else
  project_ref=""
fi

project_ref=${SUPABASE_PROJECT_REF:-$project_ref}
if [ -z "$project_ref" ]; then
  echo "Set SUPABASE_PROJECT_REF or configure VITE_SUPABASE_URL in .env.local." >&2
  exit 1
fi

if [ -n "${SUPABASE_ACCESS_TOKEN:-}" ]; then
  npx --yes supabase login --token "$SUPABASE_ACCESS_TOKEN" --no-browser
fi

args=(db push --remote="$project_ref" --include-all)
if [ -n "${SUPABASE_DB_PASSWORD:-}" ]; then
  args+=(-p "$SUPABASE_DB_PASSWORD")
fi

npx --yes supabase "${args[@]}"
