#!/usr/bin/env bash
set -euo pipefail

# Refuse remote Supabase changes unless the target and intent are explicit.
# The production project is protected by a second, separate confirmation.
require_safe_supabase_target() {
  local action="${1:-opération distante}"
  local project_ref="${SUPABASE_PROJECT_REF:-}"
  local production_ref="${SUPABASE_PRODUCTION_PROJECT_REF:-gsybqmxspsuvtypmhtwr}"

  if [[ -z "$project_ref" ]]; then
    echo "Refus: définis explicitement SUPABASE_PROJECT_REF. Le .env.local n'est jamais utilisé comme cible implicite." >&2
    return 2
  fi
  if [[ ! "$project_ref" =~ ^[a-z0-9]{20}$ ]]; then
    echo "Refus: SUPABASE_PROJECT_REF n'a pas le format attendu." >&2
    return 2
  fi
  if [[ "${SUPABASE_ALLOW_REMOTE_CHANGES:-}" != "1" ]]; then
    echo "Refus: confirme l'opération distante avec SUPABASE_ALLOW_REMOTE_CHANGES=1." >&2
    return 2
  fi
  if [[ "$project_ref" == "$production_ref" && "${SUPABASE_ALLOW_PRODUCTION_CHANGES:-}" != "I_UNDERSTAND_THIS_MODIFIES_PRODUCTION" ]]; then
    echo "Refus: cible de production. Une confirmation distincte est obligatoire." >&2
    return 2
  fi

  printf '%s' "$project_ref"
}
