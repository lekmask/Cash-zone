#!/usr/bin/env bash
set -euo pipefail
readonly SUPABASE_CLI_VERSION="3.5.0"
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
if [[ ! "$project_ref" =~ ^[a-z]{20}$ ]]; then echo "Set SUPABASE_PROJECT_REF or configure VITE_SUPABASE_URL in .env.local." >&2; exit 1; fi
[[ "${CASH_ZONE_FUNCTION_SOURCES_VERIFIED:-}" == "true" ]] || { echo "BLOCKED: compare local and deployed Edge Function sources first." >&2; exit 4; }
[[ "${CASH_ZONE_CONFIRM_FUNCTION_DEPLOY:-}" == "true" ]] || { echo "BLOCKED: explicit function deployment confirmation required." >&2; exit 5; }
echo "Deploying local Edge Functions to ${project_ref}; --prune is disabled."
npx --yes "supabase@${SUPABASE_CLI_VERSION}" functions deploy --remote="$project_ref" --use-api --yes
