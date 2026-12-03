#!/usr/bin/env bash
set -euo pipefail

DB_URL="${SUPABASE_DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
OWNER_ID="33333333-3333-4333-8333-333333333333"
TASK_A="cap-race-a-${GITHUB_RUN_ID:-local}"
TASK_B="cap-race-b-${GITHUB_RUN_ID:-local}"
TMP_DIR="$(mktemp -d)"
cleanup() {
  PGOPTIONS="-c request.jwt.claim.role=service_role" psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 \
    -c "delete from auth.users where id = '$OWNER_ID'::uuid;" >/dev/null 2>&1 || true
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

if ! command -v psql >/dev/null 2>&1; then
  echo "psql client is required for the concurrent-claim integration test" >&2
  exit 1
fi

PGOPTIONS="-c request.jwt.claim.role=service_role" psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 <<SQL
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '$OWNER_ID'::uuid, 'authenticated', 'authenticated',
  'cz-owner-cap-race@example.invalid', '', now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"display_name":"Concurrency Race Test"}'::jsonb, now(), now()
);

update public.profiles set role = 'OWNER' where id = '$OWNER_ID'::uuid;

insert into public.owner_agent_tasks
  (owner_id, title, prompt, category, task_key, priority)
values
  ('$OWNER_ID'::uuid, 'Race task A', 'Synthetic simultaneous claim A', 'GENERAL', '$TASK_A', 200),
  ('$OWNER_ID'::uuid, 'Race task B', 'Synthetic simultaneous claim B', 'GENERAL', '$TASK_B', 100);

select public.owner_agent_set_owner_concurrency_cap('$OWNER_ID'::uuid, 1);
SQL

claim_task() {
  local worker="$1"
  PGOPTIONS="-c request.jwt.claim.role=service_role" psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 \
    -c "select coalesce((public.owner_agent_claim_task('$OWNER_ID'::uuid, '$worker', 90)).id::text, 'NULL');"
}

claim_task "race-worker-a" >"$TMP_DIR/a" &
PID_A=$!
claim_task "race-worker-b" >"$TMP_DIR/b" &
PID_B=$!
wait "$PID_A"
wait "$PID_B"

RESULT_A="$(tr -d '[:space:]' <"$TMP_DIR/a")"
RESULT_B="$(tr -d '[:space:]' <"$TMP_DIR/b")"
SUCCESS_COUNT=0
[[ "$RESULT_A" != "NULL" && -n "$RESULT_A" ]] && SUCCESS_COUNT=$((SUCCESS_COUNT + 1))
[[ "$RESULT_B" != "NULL" && -n "$RESULT_B" ]] && SUCCESS_COUNT=$((SUCCESS_COUNT + 1))

if [[ "$SUCCESS_COUNT" -ne 1 ]]; then
  echo "Expected exactly one successful claim with cap=1; got A='$RESULT_A' B='$RESULT_B'" >&2
  exit 1
fi

ACTIVE_COUNT="$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 \
  -c "select count(*) from public.owner_agent_tasks where owner_id = '$OWNER_ID'::uuid and status = 'PROCESSING' and lock_expires_at > now();")"
if [[ "$ACTIVE_COUNT" != "1" ]]; then
  echo "Expected exactly one active task; got $ACTIVE_COUNT" >&2
  exit 1
fi

echo "PASS: two concurrent sessions produced exactly one active claim under OWNER cap=1."
