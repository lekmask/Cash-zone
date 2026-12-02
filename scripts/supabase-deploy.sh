#!/usr/bin/env bash
set -euo pipefail

project_ref=${SUPABASE_PROJECT_REF:-}
if [ -z "$project_ref" ] && [ -f .env.local ]; then
  project_ref=$(sed -n 's/^VITE_SUPABASE_URL=https:\/\/\([^.]*\).*/\1/p' .env.local)
fi

if [ -z "$project_ref" ]; then
  echo "Set SUPABASE_PROJECT_REF or configure VITE_SUPABASE_URL in .env.local." >&2
  exit 1
fi

npx --yes supabase functions deploy --project-ref "$project_ref" --use-api
