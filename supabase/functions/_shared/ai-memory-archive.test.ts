import {
  groupConversationArchiveMessages,
  redactConversationArchiveText
} from "./ai-memory-archive.ts";

const requestId = "123e4567-e89b-42d3-a456-426614174000";

Deno.test("groups conversation messages by request id and preserves chronology", () => {
  const groups = groupConversationArchiveMessages([
    { request_id: requestId, role: "assistant", content: "Réponse", created_at: "2026-12-06T00:02:00.000Z" },
    { request_id: requestId, role: "user", content: "Question", created_at: "2026-12-06T00:01:00.000Z" },
    { request_id: "bad", role: "user", content: "Ignore", created_at: "2026-12-06T00:00:00.000Z" }
  ]);
  if (groups.length !== 1) throw new Error("Expected one valid request group");
  if (groups[0].messages.length !== 2) throw new Error("Expected both user and assistant messages");
  if (groups[0].messages[0].role !== "user" || groups[0].messages[1].role !== "assistant") throw new Error("Expected chronological message order within the request");
  if (groups[0].createdAt !== "2026-12-06T00:01:00.000Z") throw new Error("Expected earliest group timestamp");
});

Deno.test("rejects invalid roles, empty content and malformed request ids", () => {
  const groups = groupConversationArchiveMessages([
    { request_id: requestId, role: "system", content: "x", created_at: "2026-12-06T00:00:00.000Z" },
    { request_id: requestId, role: "user", content: " ", created_at: "2026-12-06T00:00:00.000Z" },
    { request_id: "not-a-uuid", role: "assistant", content: "x", created_at: "2026-12-06T00:00:00.000Z" }
  ]);
  if (groups.length !== 0) throw new Error("Expected invalid rows to be discarded");
});

Deno.test("redacts common secrets and personal identifiers before archiving", () => {
  const safe = redactConversationArchiveText(
    "Email test@example.com, téléphone 0612345678, IBAN FR7612345678901234567890123, Bearer abcdefghijklmnopqrstuvwxyz0123456789"
  );
  for (const secret of ["test@example.com", "0612345678", "FR7612345678901234567890123", "abcdefghijklmnopqrstuvwxyz0123456789"]) {
    if (safe.includes(secret)) throw new Error("Sensitive value was not redacted");
  }
  if (!safe.includes("[email masqué]") || !safe.includes("[secret masqué]")) throw new Error("Expected redaction markers");
});
