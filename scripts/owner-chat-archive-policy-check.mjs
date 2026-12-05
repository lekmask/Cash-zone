import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const owner = await readFile("src/OwnerStudio.jsx", "utf8");
const edge = await readFile("supabase/functions/memory-cloud/index.ts", "utf8");
const docs = await readFile("docs/OWNER_CHAT_BLOMP_ARCHIVE.md", "utf8");

const archiveStart = owner.indexOf("const archiveOwnerConversation");
const archiveEnd = owner.indexOf("const exportSharedConversation", archiveStart);
assert.ok(archiveStart >= 0 && archiveEnd > archiveStart, "OWNER archive action must exist");
const archive = owner.slice(archiveStart, archiveEnd);

assert.match(archive, /supabase\.functions\.invoke\("memory-cloud"/, "archive must use the server-side Memory Cloud function");
assert.match(archive, /form\.append\("namespace", "OWNER"\)/, "archive must be scoped to OWNER namespace");
assert.match(archive, /crypto\.randomUUID\(\)/, "every archive must use a unique object key");
assert.match(archive, /file\.size > 4 \* 1024 \* 1024/, "client must enforce the 4 MiB upload boundary");
assert.match(archive, /data\?\.ok !== true/, "client must require an explicit successful server acknowledgement");
assert.match(archive, /Number\(data\.size_bytes\) !== file\.size/, "client must verify the server-confirmed plaintext byte count");
assert.doesNotMatch(archive, /BLOMP_(?:ACCESS|SECRET)|service_role|storage\.blomp\.com/i, "browser must not contain Blomp credentials or direct endpoints");
assert.match(edge, /encryptBlompPayload\(account, bytes, key\)/, "server must encrypt before Blomp upload");
assert.match(edge, /PutObjectCommand/, "server must perform the object upload");
assert.match(edge, /memory_storage_objects/, "server must persist the object index");
assert.match(edge, /\.insert\(/, "archive metadata must be reserved without upsert");
assert.doesNotMatch(edge, /memory_storage_objects"\)\.upsert/, "existing archive metadata must never be overwritten");
assert.match(edge, /checksum_sha256: checksumSha256/, "server must index plaintext SHA-256");
assert.match(edge, /crypto\.subtle\.digest\("SHA-256"/, "server must hash uploaded and restored plaintext");
assert.match(edge, /record\.checksum_sha256 && checksumSha256 !== record\.checksum_sha256/, "restore must compare SHA-256 against the stored index");
assert.match(edge, /checksum_sha256,version_number/, "inventory must expose the stored checksum for restore verification");
assert.match(edge, /Access-Control-Expose-Headers.*X-Content-SHA256/, "browser restore flow must be able to read the verified checksum header");
assert.match(archive, /expectedChecksum/, "browser must independently verify the archive checksum acknowledgement");
assert.match(docs, /round-trip|roundtrip|upload/i, "documentation must retain the real Blomp round-trip gate");
assert.match(owner, /append_assistant_messages/, "ChatGPT import must use the idempotent server RPC");
assert.match(owner, /Confirmer l’import/, "ChatGPT import must require explicit user confirmation");

console.log("OWNER Blomp archive policy checks passed.");
