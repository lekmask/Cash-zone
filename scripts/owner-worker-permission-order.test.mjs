import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("manual OWNER worker checks workflow.run before calling the inspector", async () => {
  const source = await readFile(new URL("../supabase/functions/owner-agent-worker/index.ts", import.meta.url), "utf8");
  const permissionCheck = source.indexOf('await requireAgentPermission(adminClient, canonicalOwnerId, "automation", "workflow.run")');
  const inspectorCall = source.indexOf('const inspectionResponse = await fetch(`${supabaseUrl}/functions/v1/owner-architecture-inspector`');
  assert.notEqual(permissionCheck, -1, "automation permission gate must exist");
  assert.notEqual(inspectorCall, -1, "architecture inspector call must exist");
  assert.ok(permissionCheck < inspectorCall, "permission must be checked before inspector side effects");
  assert.ok(source.indexOf("const adminClient = createClient", 0) < permissionCheck);
});


test("manual OWNER worker checks both runtime states and permissions before inspection and claim", async () => {
  const source = await readFile(new URL("../supabase/functions/owner-agent-worker/index.ts", import.meta.url), "utf8");
  const automationActive = source.indexOf('automationAgent.runtime_status !== "ACTIVE"');
  const foremanActive = source.indexOf('foremanAgent.runtime_status !== "ACTIVE"');
  const workflowPermission = source.indexOf('await requireAgentPermission(adminClient, canonicalOwnerId, "automation", "workflow.run")');
  const foremanPermission = source.indexOf('await requireAgentPermission(adminClient, canonicalOwnerId, "owner-control-agent", "models.select")');
  const inspector = source.indexOf('const inspectionResponse = await fetch(`${supabaseUrl}/functions/v1/owner-architecture-inspector`');
  const claim = source.indexOf('adminClient.rpc("owner_agent_claim_task"');
  for (const [label, position] of Object.entries({ automationActive, foremanActive, workflowPermission, foremanPermission, inspector, claim })) assert.notEqual(position, -1, label + " must exist");
  assert.ok(automationActive < inspector && foremanActive < inspector);
  assert.ok(workflowPermission < inspector && foremanPermission < inspector);
  assert.ok(inspector < claim);
});

test("manual OWNER worker renews the lease and fails closed before invoking the agent", async () => {
  const source = await readFile(new URL("../supabase/functions/owner-agent-worker/index.ts", import.meta.url), "utf8");
  const heartbeat = source.indexOf('adminClient.rpc("owner_agent_heartbeat_task"');
  const heartbeatFailure = source.indexOf("if (heartbeatError || heartbeat !== true)");
  const agentCall = source.indexOf("functions/v1/owner-control-agent");
  assert.notEqual(heartbeat, -1); assert.notEqual(heartbeatFailure, -1); assert.notEqual(agentCall, -1);
  assert.ok(heartbeat < heartbeatFailure && heartbeatFailure < agentCall);
  assert.match(source, /OWNER_TASK_LEASE_LOST/);
});

test("manual OWNER worker fails closed when either registry entry is missing, disabled, or not ACTIVE", async () => {
  const source = await readFile(new URL("../supabase/functions/owner-agent-worker/index.ts", import.meta.url), "utf8");
  const checks = [
    'if (automationRegistryError || !automationAgent)',
    'if (!automationAgent.enabled || automationAgent.runtime_status !== "ACTIVE")',
    'if (foremanRegistryError || !foremanAgent)',
    'if (!foremanAgent.enabled || foremanAgent.runtime_status !== "ACTIVE")'
  ];
  const inspector = source.indexOf("owner-architecture-inspector");
  const claim = source.indexOf('adminClient.rpc("owner_agent_claim_task"');
  assert.notEqual(inspector, -1, "architecture inspector call must exist");
  assert.notEqual(claim, -1, "task claim call must exist");
  for (const check of checks) {
    const position = source.indexOf(check);
    assert.notEqual(position, -1, check + " must exist");
    assert.ok(position < inspector, check + " must run before inspection");
    assert.ok(position < claim, check + " must run before task claim");
  }
  assert.ok(inspector < claim, "inspection must still precede claim");
});
