import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("OWNER runtime activation remains fail-closed until signed runtime gates pass", async () => {
  const [runtime, command, config, migration, transitions, gateway] = await Promise.all([
    read("../supabase/functions/owner-agent-runtime/index.ts"),
    read("../supabase/functions/owner-agent-command/index.ts"),
    read("../supabase/config.jsonc"),
    read("../supabase/migrations/20261205240000_owner_agent_orchestration_runtime.sql"),
    read("../supabase/migrations/20261205250000_owner_task_transitions.sql"),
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

  assert.match(command, /hasRecentAal2\(token\)/);
  assert.match(command, /resolveOwnerAccountId/);
  assert.match(command, /owner_agent_owner_submit_task/);
  assert.match(command, /owner_agent_task_events/);
  assert.match(config, /"owner-agent-command":\s*\{\s*"verify_jwt": true\s*\}/);
  assert.match(config, /"owner-agent-runtime":\s*\{\s*"verify_jwt": false\s*\}/);

  assert.match(migration, /create table if not exists public\.owner_agent_task_events/);
  assert.match(migration, /create table if not exists public\.owner_agent_runtime_runs/);
  assert.match(migration, /revoke all on table public\.owner_agent_task_events from public, anon, authenticated/i);
  assert.match(transitions, /owner_agent_owner_submit_task/);
  assert.match(transitions, /owner_agent_owner_transition_task/);
  assert.match(transitions, /auth\.role\(\) is distinct from 'service_role'/);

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
