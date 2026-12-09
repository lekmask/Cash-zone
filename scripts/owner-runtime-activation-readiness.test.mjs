import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("OWNER runtime activation remains fail-closed until signed runtime gates pass", async () => {
  const [runtime, command, scheduler, config, migration, transitions, reconciliation, gateway] = await Promise.all([
    read("../supabase/functions/owner-agent-runtime/index.ts"),
    read("../supabase/functions/owner-agent-command/index.ts"),
    read("../supabase/functions/owner-agent-scheduler/index.ts"),
    read("../supabase/config.jsonc"),
    read("../supabase/migrations/20261205240000_owner_agent_orchestration_runtime.sql"),
    read("../supabase/migrations/20261205250000_owner_task_transitions.sql"),
    read("../supabase/migrations/20261209060000_owner_runtime_remote_reconciliation.sql"),
    read("../cloudflare/cash-zone-owner-gateway/src/index.js")
  ]);

  const signature = runtime.indexOf("verifySchedulerPayload");
  const runtimeEnabled = runtime.indexOf('Deno.env.get("OWNER_AGENT_RUNTIME_ENABLED") !== "true"');
  const claim = runtime.indexOf('admin.rpc("owner_agent_claim_task"');
  assert.ok(signature >= 0 && runtimeEnabled > signature && runtimeEnabled < claim,
    "signed authentication and explicit runtime enablement must precede any task claim");
  assert.match(runtime, /Deno\.env\.get\("OWNER_AGENT_ENABLED"\) !== "true"/);
  assert.match(runtime, /provider === "openrouter"\) return model\.endsWith\(":free"\)/);
  assert.match(runtime, /AI_ZERO_SPEND_CONFIRMED/);
  assert.match(runtime, /agent\.runtime_status !== "ACTIVE"/);
  assert.match(runtime, /requireAgentPermission\(admin, ownerId, agentKey, permission\)/);
  assert.ok(runtime.indexOf("requireAgentPermission(admin, ownerId, agentKey, permission)") <
    runtime.indexOf('admin.rpc("owner_agent_heartbeat_task"'));
  assert.ok(runtime.indexOf('admin.rpc("owner_agent_heartbeat_task"') <
    runtime.indexOf("const result = foremanMode"));
  assert.match(runtime, /retry_scheduled/);
  const schedulerSignature = scheduler.indexOf("verifySchedulerPayload");
  const schedulerActiveGate = scheduler.indexOf('runtime_status !== "ACTIVE"');
  const schedulerLedger = scheduler.indexOf('admin.from("owner_agent_scheduler_runs").insert');
  const schedulerClaim = scheduler.indexOf('admin.rpc("owner_agent_claim_task"');
  assert.ok(schedulerSignature >= 0 && schedulerActiveGate > schedulerSignature
    && schedulerActiveGate < schedulerLedger && schedulerLedger < schedulerClaim,
    "signed scheduler requests must verify both agent registry statuses before ledger writes or task claims");
  assert.match(scheduler, /agent_key", "automation"/);
  assert.match(scheduler, /agent_key", "owner-control-agent"/);
  assert.match(scheduler, /SCHEDULER_AUTOMATION_NOT_ACTIVE/);
  assert.match(scheduler, /SCHEDULER_FOREMAN_NOT_ACTIVE/);


  assert.match(command, /hasRecentAal2\(token\)/);
  assert.doesNotMatch(command, /SOURCE_DEVICES|body\\.source_device/,
    "client-declared device labels must never be treated as verified provenance");
  assert.equal((command.match(/const device = "unknown"/g) || []).length, 2,
    "both task submission and transitions must record unknown until server-side attestation exists");
  assert.equal((command.match(/p_source_device: device/g) || []).length, 2,
    "both task paths must persist only the server-assigned device value");
  assert.match(command, /resolveOwnerAccountId/);
  assert.match(command, /owner_agent_owner_submit_task/);
  assert.match(command, /owner_agent_task_events/);
  assert.match(command, /body\?\.action === "preview_bridge_messages"/);
  assert.match(command, /body\?\.action === "bridge_messages"/);
  assert.match(command, /Array\.isArray\(selectedIds\)/);
  assert.match(command, /queueQuery\.in\("id", selectedIds\)/);
  assert.match(command, /bridgeableMessages\.length !== selectedIds\.length/);
  assert.match(command, /Aucun message n'a été réconcilié/);
  assert.match(config, /"owner-agent-command":\s*\{\s*"verify_jwt": true\s*\}/);
  assert.match(config, /"owner-agent-runtime":\s*\{\s*"verify_jwt": false\s*\}/);

  assert.match(migration, /create table if not exists public\.owner_agent_task_events/);
  assert.match(migration, /create table if not exists public\.owner_agent_runtime_runs/);
  assert.match(migration, /revoke all on table public\.owner_agent_task_events from public, anon, authenticated/i);
  assert.match(transitions, /owner_agent_owner_submit_task/);
  assert.match(transitions, /owner_agent_owner_transition_task/);
  assert.match(transitions, /auth\.role\(\) is distinct from 'service_role'/);
  assert.match(reconciliation, /alter table public\.owner_agent_tasks[\s\S]*add column if not exists source_device/);
  assert.match(reconciliation, /add column if not exists requested_by/);
  assert.match(reconciliation, /create table if not exists public\.owner_agent_task_events/);
  assert.match(reconciliation, /create table if not exists public\.owner_agent_runtime_runs/);
  assert.match(reconciliation, /create table if not exists public\.owner_agent_scheduler_runs/);

  assert.match(reconciliation, /revoke all on table public\.owner_agent_task_events from public, anon, authenticated, service_role/i);
  assert.match(reconciliation, /revoke all on table public\.owner_agent_runtime_runs from public, anon, authenticated, service_role/i);
  assert.match(reconciliation, /revoke all on table public\.owner_agent_scheduler_runs from public, anon, authenticated, service_role/i);
  assert.match(reconciliation, /grant select, insert, update on table public\.owner_agent_scheduler_runs to service_role/i);
  assert.match(reconciliation, /create or replace function public\.owner_agent_owner_submit_task/);
  assert.match(reconciliation, /create or replace function public\.owner_agent_owner_transition_task/);
  assert.equal((reconciliation.match(/OWNER actor is not a member of this workspace/g) || []).length, 2);
  assert.equal((reconciliation.match(/from public\.owner_account_members m/g) || []).length, 2);
  assert.equal((reconciliation.match(/p\.role = 'OWNER'/g) || []).length, 2);
  assert.match(reconciliation, /revoke all on function public\.owner_agent_owner_submit_task[\s\S]*from public, anon, authenticated/i);
  assert.match(reconciliation, /grant execute on function public\.owner_agent_owner_submit_task[\s\S]*to service_role/i);
  assert.match(reconciliation, /revoke all on function public\.owner_agent_owner_transition_task[\s\S]*from public, anon, authenticated/i);
  assert.match(reconciliation, /grant execute on function public\.owner_agent_owner_transition_task[\s\S]*to service_role/i);

  assert.match(gateway, /OWNER_RUNTIME_SHARED_SECRET/);
  assert.match(gateway, /X-CZ-Scheduler-Signature/);
  assert.match(gateway, /signRuntimePayload/);
  assert.match(gateway, /OWNER_RUNTIME_ENDPOINT/);
});

test("activation runbook preserves the explicit production boundary", async () => {
  const doc = await read("../docs/OWNER_RUNTIME_ACTIVATION_GATE.md");
  assert.match(doc, /BLOCKED — preparation only/);
  assert.match(doc, /separate explicit production-migration authorization/);
  assert.match(doc, /separate explicit production-deployment authorization/);
  assert.match(doc, /Do not reuse, replay, cancel, or mutate the existing P0 task\/messages as a test/);
  assert.match(doc, /No production data, migration, secret, registry status, function deployment, or Cloudflare Worker was changed/);
});
