import assert from "node:assert/strict";

import { getAiMemoryPermissionPlan, getAiMemoryReadScopePlan } from "./ai-memory-permissions.ts";

Deno.test("private memory context requires own-read permission and treats shared-read as optional", () => {
  assert.deepEqual(getAiMemoryPermissionPlan("context"), {
    required: ["memory.read.own"],
    optional: ["memory.read.shared"]
  });
  assert.deepEqual(getAiMemoryPermissionPlan("list"), {
    required: ["memory.read.own"],
    optional: ["memory.read.shared"]
  });
});

Deno.test("private memory writes require only the agent's own-write permission", () => {
  assert.deepEqual(getAiMemoryPermissionPlan("remember", "PRIVATE"), {
    required: ["memory.write.own"],
    optional: []
  });
});

Deno.test("shared memory writes require both own-write and shared-write permissions", () => {
  assert.deepEqual(getAiMemoryPermissionPlan("remember", "SHARED"), {
    required: ["memory.write.own", "memory.write.shared"],
    optional: []
  });
});

Deno.test("memory deletion requires the critical memory.delete permission", () => {
  assert.deepEqual(getAiMemoryPermissionPlan("delete"), {
    required: ["memory.delete"],
    optional: []
  });
});

Deno.test("private-only memory reads cannot include shared-scope rows", () => {
  assert.equal(getAiMemoryReadScopePlan(false), "PRIVATE_ONLY");
  assert.equal(getAiMemoryReadScopePlan(true), "PRIVATE_AND_SHARED");
});

Deno.test("memory search requires only private-memory read permission", () => {
  const plan = getAiMemoryPermissionPlan("search");
  if (plan.required.join(",") !== "memory.read.own") throw new Error("Search must require memory.read.own");
  if (plan.optional.length !== 0) throw new Error("Private search must not request shared-memory permission");
});
