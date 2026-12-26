import { normalizeAiMemorySearchQuery } from "./ai-memory-search.ts";

Deno.test("normalizes memory search terms and strips PostgREST filter syntax", () => {
  const value = normalizeAiMemorySearchQuery("  décisions, (OWNER).*  ");
  if (value !== "décisions OWNER") throw new Error(`Unexpected normalized query: ${value}`);
});

Deno.test("rejects non-string and empty memory search terms", () => {
  if (normalizeAiMemorySearchQuery(null) !== "") throw new Error("Expected null to normalize to empty");
  if (normalizeAiMemorySearchQuery(" !!! ") !== "") throw new Error("Expected punctuation-only query to normalize to empty");
});

Deno.test("caps memory search query length", () => {
  if (normalizeAiMemorySearchQuery("a".repeat(200)).length !== 100) throw new Error("Expected a 100-character cap");
});
