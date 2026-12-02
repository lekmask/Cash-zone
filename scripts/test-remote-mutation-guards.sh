#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/bin"

cat > "$tmp/bin/npx" <<'SH'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "${SUPABASE_TEST_NPX_LOG:?}"
SH
chmod +x "$tmp/bin/npx"

export PATH="$tmp/bin:$PATH"
export SUPABASE_TEST_NPX_LOG="$tmp/npx.log"

expect_blocked() {
  local label="$1"
  shift
  if "$@" >/dev/null 2>&1; then
    echo "FAIL: $label aurait dû être bloqué." >&2
    exit 1
  fi
}

expect_blocked "push sans confirmation" env -u SUPABASE_ALLOW_REMOTE_CHANGES SUPABASE_PROJECT_REF=abcdefghijklmnopqrst bash "$root/scripts/supabase-push.sh"
expect_blocked "deploy sans confirmation" env -u SUPABASE_ALLOW_REMOTE_CHANGES SUPABASE_PROJECT_REF=abcdefghijklmnopqrst bash "$root/scripts/supabase-deploy.sh"
expect_blocked "push production sans double confirmation" env SUPABASE_ALLOW_REMOTE_CHANGES=1 SUPABASE_PROJECT_REF=gsybqmxspsuvtypmhtwr bash "$root/scripts/supabase-push.sh"
expect_blocked "deploy production sans double confirmation" env SUPABASE_ALLOW_REMOTE_CHANGES=1 SUPABASE_PROJECT_REF=gsybqmxspsuvtypmhtwr bash "$root/scripts/supabase-deploy.sh"
expect_blocked "variable de contournement ignorée" env SUPABASE_ALLOW_REMOTE_CHANGES=1 SUPABASE_PROJECT_REF=gsybqmxspsuvtypmhtwr SUPABASE_PRODUCTION_PROJECT_REF=abcdefghijklmnopqrst bash "$root/scripts/supabase-push.sh"

if [ -e "$SUPABASE_TEST_NPX_LOG" ]; then
  echo "FAIL: une commande distante a été lancée pendant les tests négatifs." >&2
  exit 1
fi

prediction_agent="$root/supabase/functions/prediction-agent/index.ts"
if grep -Fq '"Access-Control-Allow-Origin": "*"' "$prediction_agent"; then
  echo "FAIL: prediction-agent autorise encore toutes les origines." >&2
  exit 1
fi
grep -Fq "PREDICTION_AGENT_ALLOWED_ORIGINS" "$prediction_agent"
grep -Fq "auth.getUser(token)" "$prediction_agent"

env SUPABASE_ALLOW_REMOTE_CHANGES=1 SUPABASE_PROJECT_REF=abcdefghijklmnopqrst bash "$root/scripts/supabase-push.sh"
env SUPABASE_ALLOW_REMOTE_CHANGES=1 SUPABASE_PROJECT_REF=abcdefghijklmnopqrst bash "$root/scripts/supabase-deploy.sh"

grep -q 'supabase db push' "$SUPABASE_TEST_NPX_LOG"
grep -q 'supabase functions deploy' "$SUPABASE_TEST_NPX_LOG"
echo "Remote Supabase guard and prediction security tests passed."
