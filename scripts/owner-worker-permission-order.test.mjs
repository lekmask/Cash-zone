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
