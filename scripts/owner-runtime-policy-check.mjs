import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const [command, runtime, taskWorker, gateway, migration, config, worker, ownerStudio, transitions] = await Promise.all([
  readFile("supabase/functions/owner-agent-command/index.ts", "utf8"),
  readFile("supabase/functions/owner-agent-runtime/index.ts", "utf8"),
  readFile("supabase/functions/owner-agent-worker/index.ts", "utf8"),
  readFile("cloudflare/cash-zone-owner-gateway/src/index.js", "utf8"),
  readFile("supabase/migrations/20261205240000_owner_agent_orchestration_runtime.sql", "utf8"),
  readFile("supabase/config.jsonc", "utf8"),
  readFile("cloudflare/cash-zone-owner-gateway/wrangler.toml", "utf8"),
  readFile("src/OwnerStudio.jsx", "utf8"),
  readFile("supabase/migrations/20261205250000_owner_task_transitions.sql", "utf8")
]);

assert.match(command, /hasAal2\(token\)/);
assert.match(command, /resolveOwnerAccountId/);
assert.match(command, /owner_agent_tasks/);
assert.match(command, /owner_agent_task_events/);
assert.match(migration, /ORDER_RECEIVED/);
assert.match(command, /source_device/);
assert.match(command, /owner-control-agent/);
assert.match(command, /owner_agent_owner_transition_task/);
assert.match(command, /owner_agent_owner_submit_task/);

assert.match(command, /body\?\.action === "bridge_messages"/);
assert.match(command, /\.eq\("message_type", "TASK"\)/);
assert.match(command, /\.eq\("status", "QUEUED"\)/);
assert.match(command, /\.is\("task_id", null\)/);
assert.match(command, /p_request_id: message\.id/);
assert.match(command, /owner_agent_owner_submit_task/);
assert.match(command, /status: "DELIVERED"/);
assert.ok(command.indexOf("admin.rpc(\"owner_agent_owner_submit_task\"") < command.indexOf('status: "DELIVERED"'), "message must only be marked delivered after task RPC succeeds");

assert.doesNotMatch(command, /\.from\(["']owner_agent_tasks["']\)\.insert/);
assert.doesNotMatch(command, /\.from\(["']owner_agent_task_events["']\)\.insert/);
assert.match(command, /body\?\.action === "transition"/);

assert.match(runtime, /verifySchedulerPayload/);
assert.match(runtime, /OWNER_AGENT_RUNTIME_ENABLED/);
assert.match(runtime, /SUPABASE_SERVICE_ROLE_KEY/);
assert.match(runtime, /owner_agent_claim_task/);
assert.match(runtime, /owner_agent_finish_task/);
assert.match(runtime, /owner_agent_runtime_runs/);
assert.match(runtime, /owner_agent_task_events/);
assert.match(runtime, /runForeman/);
assert.match(runtime, /\.eq\("agent_key", agentKey\)\.maybeSingle\(\)/);
assert.match(runtime, /if \(!agent\.enabled \|\| agent\.runtime_status !== "ACTIVE"\)/);
assert.match(runtime, /await requireAgentPermission\(admin, ownerId, agentKey, permission\)/);
assert.match(taskWorker, /agent_key", "automation"/);
assert.match(taskWorker, /agent_key", "owner-control-agent"/);
assert.match(taskWorker, /automationAgent\.runtime_status !== "ACTIVE"/);
assert.match(taskWorker, /foremanAgent\.runtime_status !== "ACTIVE"/);
assert.match(taskWorker, /requireAgentPermission\(adminClient, canonicalOwnerId, "owner-control-agent", "models.select"\)/);
assert.doesNotMatch(runtime, /const agent = foremanMode \?/);
assert.match(runtime, /tools\.invoke\.read/);
assert.match(runtime, /models\.select/);
assert.match(runtime, /foreman_dispatched_readonly_agents/);
assert.match(runtime, /RUNTIME_REPLAY/);
assert.doesNotMatch(runtime, /method:\s*["'](?:PUT|PATCH|DELETE)["']/);

assert.match(gateway, /\/owner\/commands/);
assert.match(gateway, /OWNER_RUNTIME_SHARED_SECRET/);
assert.match(gateway, /X-CZ-Scheduler-Signature/);
assert.match(gateway, /SUPABASE_PUBLISHABLE_KEY/);
assert.doesNotMatch(gateway, /SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY/);

assert.match(migration, /enable row level security/i);
assert.match(migration, /revoke all on table public\.owner_agent_task_events from public, anon, authenticated/i);
assert.match(migration, /revoke all on table public\.owner_agent_runtime_runs from public, anon, authenticated/i);
assert.doesNotMatch(migration, /wallets|transactions|withdrawals|delete from/i);
assert.match(config, /"owner-agent-runtime":\s*\{\s*"verify_jwt": false\s*\}/);
assert.match(config, /"owner-agent-command":\s*\{\s*"verify_jwt": true\s*\}/);
assert.match(worker, /\["\*\/5 \* \* \* \*"/);

assert.match(ownerStudio, /owner-agent-command/);
assert.doesNotMatch(ownerStudio, /\.from\(["']owner_agent_tasks["']\)/);
assert.doesNotMatch(ownerStudio, /\.rpc\(["']current_owner_account_id["']\)/);
assert.doesNotMatch(ownerStudio, /owner-agent-worker/);
assert.match(ownerStudio, /Traitement en attente d’activation/);
assert.match(transitions, /owner_agent_owner_transition_task/);
assert.match(transitions, /for update/i);
assert.match(transitions, /TASK_CANCELLED/);
assert.match(transitions, /TASK_REQUEUED/);
assert.match(transitions, /revoke all on function public\.owner_agent_owner_transition_task/);

console.log("OWNER orchestration policy verified: AAL2 command intake, signed server runtime, private audit ledger, foreman dispatch, least-privilege read-only adapters, and no privileged key in the phone gateway.");
