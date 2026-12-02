#!/usr/bin/env bash
set -euo pipefail

source "$(dirname "$0")/supabase-remote-guard.sh"
project_ref="$(require_safe_supabase_target "functions deploy")"

npx --yes supabase functions deploy --remote="$project_ref" --use-api
