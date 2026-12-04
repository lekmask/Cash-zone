import {
  getMemoryCloudSpacePrefix,
  isAllowedMemoryCloudOrigin,
  isValidMemoryObjectKey,
  MEMORY_CLOUD_MAX_UPLOAD_BYTES
} from "./memory-cloud-security.ts";

Deno.test("Memory Cloud only accepts exact configured origins", () => {
  if (!isAllowedMemoryCloudOrigin("https://lekmask.github.io")) throw new Error("GitHub Pages origin must be allowed");
  if (!isAllowedMemoryCloudOrigin("https://cash-zone.krs93bangbang.workers.dev")) throw new Error("Worker origin must be allowed");
  if (isAllowedMemoryCloudOrigin("https://attacker.example")) throw new Error("Unknown origin must be rejected");
  if (isAllowedMemoryCloudOrigin("https://lekmask.github.io.evil.example")) throw new Error("Lookalike origin must be rejected");
  if (isAllowedMemoryCloudOrigin("https://lekmask.github.io/path")) throw new Error("Origin with a path must be rejected");
  if (!isAllowedMemoryCloudOrigin("https://preview.example", ["https://preview.example"])) throw new Error("Explicit additional origin must be allowed");
  if (!isAllowedMemoryCloudOrigin(null)) throw new Error("Server-to-server requests without Origin must remain possible");
});

Deno.test("Memory Cloud object keys are confined to the requested namespace", () => {
  if (getMemoryCloudSpacePrefix("OWNER") !== "owner") throw new Error("OWNER namespace mapping is invalid");
  if (!isValidMemoryObjectKey("owner/123e4567-e89b-12d3-a456-426614174000/agents/assistant/file.pdf", "OWNER", "123e4567-e89b-12d3-a456-426614174000")) throw new Error("Valid OWNER key rejected");
  if (isValidMemoryObjectKey("owner/123e4567-e89b-12d3-a456-426614174000/agents/assistant/file.pdf", "OWNER", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")) throw new Error("Another owner namespace was accepted");
  if (isValidMemoryObjectKey("owner/123e4567-e89b-12d3-a456-426614174000/../private.txt", "OWNER")) throw new Error("Nested path traversal key accepted");
  if (isValidMemoryObjectKey("owner/123e4567-e89b-12d3-a456-426614174000/../private.txt", "OWNER")) throw new Error("Path traversal key accepted");
  if (isValidMemoryObjectKey("shared/file.pdf", "OWNER")) throw new Error("Cross-space key accepted");
  if (isValidMemoryObjectKey("unknown/file.pdf")) throw new Error("Unknown namespace accepted");
  if (isValidMemoryObjectKey("owner/file name.pdf", "OWNER")) throw new Error("Key with spaces accepted");
});

Deno.test("Memory Cloud upload size remains conservatively bounded", () => {
  if (MEMORY_CLOUD_MAX_UPLOAD_BYTES !== 4 * 1024 * 1024) throw new Error("Unexpected upload limit");
});
