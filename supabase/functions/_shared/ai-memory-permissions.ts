export type AiMemoryPermissionPlan = {
  required: string[];
  optional: string[];
};

/**
 * Maps each memory operation to the exact server-side agent grants it needs.
 * Shared reads are optional so an agent can still read its own private memory
 * when it has not been granted access to the shared namespace.
 */
export function getAiMemoryPermissionPlan(action: string, scope?: unknown): AiMemoryPermissionPlan {
  if (action === "context" || action === "list") {
    return { required: ["memory.read.own"], optional: ["memory.read.shared"] };
  }
  if (action === "search") return { required: ["memory.read.own"], optional: [] };
  if (action === "remember") {
    return {
      required: scope === "SHARED"
        ? ["memory.write.own", "memory.write.shared"]
        : ["memory.write.own"],
      optional: []
    };
  }
  if (action === "delete") {
    return { required: ["memory.delete"], optional: [] };
  }
  return { required: [], optional: [] };
}

/** Prevent shared-scope records from leaking into private-only memory reads. */
export function getAiMemoryReadScopePlan(canReadShared: boolean): "PRIVATE_ONLY" | "PRIVATE_AND_SHARED" {
  return canReadShared ? "PRIVATE_AND_SHARED" : "PRIVATE_ONLY";
}
