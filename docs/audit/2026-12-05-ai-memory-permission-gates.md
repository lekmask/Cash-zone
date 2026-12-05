# AI memory permission gates — acceptance criteria

- `context` and `list` require `memory.read.own`.
- Shared orchestrator memories are included only after a separate successful `memory.read.shared` check.
- When shared-read is denied or unavailable, the query is explicitly constrained to both the agent key and `scope = PRIVATE`; same-agent SHARED rows cannot leak into a private-only result.
- PRIVATE writes require `memory.write.own`.
- SHARED writes require both `memory.write.own` and `memory.write.shared`, plus the existing explicit OWNER approval.
- Deletion requires `memory.delete`, the existing storage-write gates and explicit OWNER approval.
- The permission planner is unit-tested for each operation and read-scope mode.
- This change is code-only; it does not grant any permission, write to storage, or change production state.
