#!/usr/bin/env bash
set -euo pipefail

source "$(dirname "$0")/supabase-remote-guard.sh"
project_ref="$(require_safe_supabase_target "db push")"

args=(db push --remote="$project_ref" --include-all --yes)
if [ -n "${SUPABASE_DB_PASSWORD:-}" ]; then
  args+=(-p "$SUPABASE_DB_PASSWORD")
fi

npx --yes supabase "${args[@]}"
