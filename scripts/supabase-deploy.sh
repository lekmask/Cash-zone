#!/usr/bin/env bash
set -euo pipefail

project_ref=${SUPABASE_PROJECT_REF:-}
if [ -z "$project_ref" ] && [ -f .env.local ]; then
  project_ref=$(sed -n 's/^VITE_SUPABASE_URL=https:\/\/\([^.]*\).*/\1/p' .env.local)
fi

if [ -n "${SUPABASE_ACCESS_TOKEN:-}" ]; then
  npx --yes supabase login --token "$SUPABASE_ACCESS_TOKEN" --no-browser
fi

npx --yes supabase functions deploy --remote="$project_ref" --use-api
