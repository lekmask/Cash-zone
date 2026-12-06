import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const source = await readFile("supabase/functions/ai-memory/index.ts", "utf8");
const archiveStart = source.indexOf('if (action === "archive_conversation")');
const archiveEnd = source.indexOf('if (action === "context" || action === "list" || action === "search")', archiveStart);
assert.notEqual(archiveStart, -1, "archive action must exist");
assert.notEqual(archiveEnd, -1, "archive action must have a bounded section");
const archive = source.slice(archiveStart, archiveEnd);

assert.match(archive, /writes_enabled !== true[\s\S]*?ai_memory_writes_enabled !== true/, "Blomp write gates must remain enforced");
assert.match(archive, /const key = `owner\/\$\{ownerId\}\/agents\/\$\{agent\}\/conversations\/\$\{conversationId\}\/\$\{group\.requestId\}\.json`/, "archive object keys must be deterministic per request");
assert.match(archive, /onConflict:\s*"object_key",\s*ignoreDuplicates:\s*true/, "metadata retries must tolerate unique-key conflicts");
assert.doesNotMatch(archive, /from\("ai_memory_records"\)\.insert\(/, "archive metadata must not use a race-prone plain insert");
assert.match(archive, /redactConversationArchiveText\(message\.content\)/, "message content must be redacted before storage");
assert.match(archive, /putBlompEncryptedObject\(account, key, encrypted\)/, "archive must use the injected S3 transport adapter after encryption");
const storageRuntime = await readFile("supabase/functions/_shared/blomp-storage-runtime.ts", "utf8");
assert.match(storageRuntime, /new PutObjectCommand\(/, "S3 transport adapter must build an AWS PutObjectCommand");

console.log("Blomp archive retry/idempotency policy checks passed.");

const memorySource = await readFile("supabase/functions/ai-memory/index.ts", "utf8");
assert.match(memorySource, /getBlompEncryptedObjectWithRetry\(account, row\.object_key\)/, "memory reads must use bounded transient retry");
assert.match(memorySource, /deleteBlompEncryptedObject\(account, leaseKey, authorization\)/, "remote delete must execute only after a database lease and tombstone are acquired");
assert.match(memorySource, /role: profile\.role[\s\S]*?aal2: hasAal2\(token\)[\s\S]*?ownerApproved: body\?\.owner_approved === true[\s\S]*?permissionGranted: true[\s\S]*?targetOwnerId: row\.owner_id[\s\S]*?targetAgentKey: row\.agent_key/, "remote delete must retain OWNER/AAL2/approval/permission and owner-agent binding");
for (const rpc of ["blomp_acquire_object_lease", "blomp_begin_ai_memory_delete", "blomp_finalize_ai_memory_delete", "blomp_release_object_lease"]) {
  assert.ok(memorySource.includes(rpc), `memory deletion must use ${rpc}`);
}
assert.match(memorySource, /deletion_state", "ACTIVE"/, "context and search must not restore tombstoned memory");
assert.match(memorySource, /deletion_pending: true/, "list must expose pending tombstones for retry");
assert.doesNotMatch(storageRuntime, /blompDeleteInFlight/, "the S3 helper must not claim isolate-local locking is distributed");
assert.match(storageRuntime, /isBlompRetryableError/, "S3 transient errors must be classified for bounded retry");
