import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const [command, runtime, taskWorker, gateway, migration, config, worker, ownerStudio, transitions, permissionControl, aiCommandCenter] = await Promise.all([
  readFile("supabase/functions/owner-agent-command/index.ts", "utf8"),
  readFile("supabase/functions/owner-agent-runtime/index.ts", "utf8"),
  readFile("supabase/functions/owner-agent-worker/index.ts", "utf8"),
  readFile("cloudflare/cash-zone-owner-gateway/src/index.js", "utf8"),
  readFile("supabase/migrations/20261205240000_owner_agent_orchestration_runtime.sql", "utf8"),
  readFile("supabase/config.jsonc", "utf8"),
  readFile("cloudflare/cash-zone-owner-gateway/wrangler.toml", "utf8"),
  readFile("src/OwnerStudio.jsx", "utf8"),
  readFile("supabase/migrations/20261205250000_owner_task_transitions.sql", "utf8"),
  readFile("supabase/functions/ai-permission-control/index.ts", "utf8"),
  readFile("src/AICommandCenter.jsx", "utf8")
]);

assert.match(command, /hasRecentAal2\(token\)/);
assert.match(command, /resolveOwnerAccountId/);
assert.match(command, /owner_agent_tasks/);
assert.match(command, /owner_agent_task_events/);
assert.match(migration, /ORDER_RECEIVED/);
assert.match(command, /source_device/);
assert.match(command, /owner-control-agent/);
assert.match(command, /owner_agent_owner_transition_task/);
assert.match(command, /owner_agent_owner_submit_task/);
assert.match(command, /body\?\.action === "bridge_messages"/);
assert.match(command, /\.in\("message_type", \["TASK", "MESSAGE"\]\)/);
assert.match(command, /message\.message_type === "TASK"/);
assert.match(command, /message\.message_type === "MESSAGE"/);
assert.match(command, /UUID\.test\(message\.task_id\)/);
assert.match(command, /linkedTask\.agent_id !== "owner-control-agent"/);
assert.match(command, /\.eq\("status", "QUEUED"\)/);
assert.match(command, /\.select\("id,body,metadata,task_id,message_type"\)/);
assert.match(command, /if \(taskId\)/);
assert.match(command, /\.eq\("task_id", taskId\)/);
assert.match(command, /p_request_id: message\.id/);
assert.match(command, /status: "DELIVERED"/);
assert.match(command, /task_id: taskId,[\s\S]*?status: "DELIVERED"/, "bridge must atomically attach the resolved task");
assert.match(command, /message\.task_id\s*\?\s*updateQuery\.eq\("task_id", taskId\)\s*:\s*updateQuery\.is\("task_id", null\)/, "bridge must guard linked and unlinked messages separately");
assert.match(command, /\.select\("id,agent_id"\)\.eq\("id", taskId\)\.eq\("owner_id", ownerId\)/);
assert.match(command, /linkedTask\.agent_id !== "owner-control-agent"/);
assert.match(command, /\.eq\("task_id", taskId\)/);
assert.match(command, /existing\?\.task_id === taskId && existing\?\.status === "DELIVERED"/);
assert.doesNotMatch(command, /\.from\(["\']owner_agent_tasks["\']\)\.insert/);
assert.match(taskWorker, /automationAgent\.runtime_status !== "ACTIVE"/);
assert.match(taskWorker, /foremanAgent\.runtime_status !== "ACTIVE"/);
assert.ok(command.indexOf('admin.rpc("owner_agent_owner_submit_task"') < command.indexOf('status: "DELIVERED"'));

assert.doesNotMatch(command, /\.from\(["']owner_agent_tasks["']\)\.insert/);
assert.doesNotMatch(command, /\.from\(["']owner_agent_task_events["']\)\.insert/);
assert.match(command, /body\?\.action === "transition"/);
assert.match(runtime, /verifySchedulerPayload/);
assert.match(runtime, /OWNER_AGENT_RUNTIME_ENABLED/);
assert.match(runtime, /SUPABASE_SERVICE_ROLE_KEY/);
assert.match(runtime, /owner_agent_claim_task/);
assert.match(runtime, /owner_agent_finish_task/);
assert.match(runtime, /owner_agent_runtime_runs/);
assert.match(runtime, /runForeman/);
assert.match(runtime, /if \(!agent\.enabled \|\| agent\.runtime_status !== "ACTIVE"\)/);
assert.match(runtime, /await requireAgentPermission\(admin, ownerId, agentKey, permission\)/);
assert.match(runtime, /const blockTask = async \(code: string, details: Json = \{\}\)/);
assert.match(runtime, /finish\("FAILED", null, code, null, true\)/, "blocked scheduled tasks must be retryable");
assert.match(runtime, /owner_agent_heartbeat_task/);
assert.ok(runtime.indexOf('admin.rpc("owner_agent_heartbeat_task"') < runtime.indexOf("const result = foremanMode"), "scheduled runtime must renew the lease before invoking an agent");
assert.ok(runtime.indexOf("await requireAgentPermission(admin, ownerId, agentKey, permission)") < runtime.indexOf('admin.rpc("owner_agent_heartbeat_task"'), "agent permission must be checked before execution");
const completedSaveIndex = runtime.indexOf('const saved = await finish("COMPLETED"');
const completedEventIndex = runtime.indexOf('await event("TASK_COMPLETED"');
const deliveredEventIndex = runtime.indexOf('await event("RESULT_DELIVERED"');
const auditCatchIndex = runtime.indexOf("} catch (auditError) {", completedEventIndex);
assert.ok(completedSaveIndex >= 0 && completedSaveIndex < completedEventIndex, "task must be durably completed before final audit events");
assert.ok(completedEventIndex < deliveredEventIndex && deliveredEventIndex < auditCatchIndex, "final audit writes must be isolated after task completion");
assert.doesNotMatch(runtime.slice(completedEventIndex, auditCatchIndex), /finish\("FAILED"/, "final audit failure must never requeue an already completed task");
assert.match(runtime, /audit_status: "INCOMPLETE"/, "audit failure must be visible without changing task completion");
assert.match(runtime, /return !error;/, "runtime ledger update errors must be observable");
assert.doesNotMatch(runtime, /finish\("FAILED", null, "AGENT_NOT_ACTIVE", null, false\)/);
assert.doesNotMatch(runtime, /finish\("FAILED", null, code, null, false\)/);
assert.match(taskWorker, /agent_key", "automation"/);
assert.match(taskWorker, /agent_key", "owner-control-agent"/);
assert.match(taskWorker, /automationAgent\.runtime_status !== "ACTIVE"/);
assert.match(taskWorker, /foremanAgent\.runtime_status !== "ACTIVE"/);
assert.match(taskWorker, /requireAgentPermission\(adminClient, canonicalOwnerId, "owner-control-agent", "models.select"\)/);
assert.match(taskWorker, /requireAgentPermission\(adminClient, canonicalOwnerId, "automation", "workflow.run"\)/);
assert.ok(taskWorker.indexOf('"automation", "workflow.run"') < taskWorker.indexOf('adminClient.rpc("owner_agent_claim_task"'));
assert.doesNotMatch(runtime, /method:\s*["'](?:PUT|PATCH|DELETE)["']/);
assert.match(gateway, /\/owner\/commands/);
assert.match(gateway, /OWNER_RUNTIME_SHARED_SECRET/);
assert.match(gateway, /X-CZ-Scheduler-Signature/);
assert.doesNotMatch(gateway, /SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY/);
assert.match(migration, /enable row level security/i);
assert.match(migration, /revoke all on table public\.owner_agent_task_events from public, anon, authenticated/i);
assert.match(migration, /revoke all on table public\.owner_agent_runtime_runs from public, anon, authenticated/i);
assert.doesNotMatch(migration, /wallets|transactions|withdrawals|delete from/i);
assert.match(config, /"owner-agent-runtime":\s*\{\s*"verify_jwt": false\s*\}/);
assert.match(config, /"owner-agent-command":\s*\{\s*"verify_jwt": true\s*\}/);
assert.match(worker, /\["\*\/5 \* \* \* \*"/);
assert.match(ownerStudio, /owner-agent-command/);
assert.doesNotMatch(ownerStudio, /supabase\.(?:from|rpc|channel)\(/, "OWNER Studio must route data access through Edge Functions");
assert.match(ownerStudio, /action: "identity"/);
assert.match(ownerStudio, /action: "chat_initialize"/);
assert.match(ownerStudio, /action: "chat_history"/);
assert.match(command, /body\?\.action === "chat_initialize" \|\| body\?\.action === "chat_history"/);
assert.match(command, /get_or_create_assistant_conversation/);
assert.match(command, /assistant_messages/);
assert.match(command, /conversation\.assistant_scope !== "foreman"/);
assert.match(permissionControl, /body\.action==="identity"/);
assert.match(permissionControl, /body\.action==="runtime_settings_get"/);
assert.match(permissionControl, /body\.action==="runtime_settings_save"/);
assert.match(permissionControl, /updated_at:new Date\(\)\.toISOString\(\)/);
assert.match(permissionControl, /freshAal2\(token\)/);
assert.doesNotMatch(aiCommandCenter, /supabase\.from\(/, "AI Command Center must not access runtime settings directly from the phone");
assert.match(aiCommandCenter, /action: "runtime_settings_get"/);
assert.match(aiCommandCenter, /action: "runtime_settings_save"/);
assert.doesNotMatch(ownerStudio, /\.from\(["']owner_agent_tasks["']\)/);
assert.doesNotMatch(ownerStudio, /owner-agent-worker/);
assert.match(ownerStudio, /Traitement en attente d’activation/);
assert.match(transitions, /owner_agent_owner_transition_task/);
assert.match(transitions, /for update/i);
assert.match(transitions, /TASK_CANCELLED/);
assert.match(transitions, /TASK_REQUEUED/);

// Phones are remote command clients only; runtime execution must not depend on either device.
assert.match(command, /const device = typeof body\.source_device === "string" && SOURCE_DEVICES\.has\(body\.source_device\)/);
assert.match(command, /p_source_device: "unknown"/);
assert.match(command, /SOURCE_DEVICES\.has\(body\.source_device\)/, "phone labels may be recorded only as validated audit metadata");
assert.match(command, /Client-declared device label is audit metadata only/);
assert.doesNotMatch(runtime, /iphone-se|iphone-13/, "runtime must not route work based on phone model");
assert.match(runtime, /source_device: task\.source_device \|\| "unknown"/, "runtime may retain the source-device label as audit metadata only");
assert.doesNotMatch(runtime, /(?:if|switch|filter|\.eq\().{0,100}source_device|source_device.{0,100}(?:===|!==|\.eq\()/, "source-device metadata must not control runtime authorization or routing");
assert.doesNotMatch(taskWorker, /iphone-se|iphone-13/);
assert.match(taskWorker, /hasRecentAal2\(token\)/);
assert.match(taskWorker, /owner_agent_heartbeat_task/);
assert.ok(taskWorker.indexOf('adminClient.rpc("owner_agent_heartbeat_task"') < taskWorker.indexOf('functions/v1/owner-control-agent'));
assert.match(taskWorker, /Deno\.serve\(async request/);
assert.doesNotMatch(worker, /iphone-se|iphone-13/);

console.log("OWNER orchestration policy verified: AAL2 command intake, idempotent message bridge, server-side worker independence from iPhone clients, signed runtime, private audit ledger, and least-privilege execution.");
