/** Normalize free-text memory queries before inserting them into PostgREST filter syntax. */
export function normalizeAiMemorySearchQuery(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.normalize("NFKC")
    .slice(0, 100)
    .replace(/[^\\p{L}\\p{N}\\s-]/gu, " ")
    .replace(/\\s+/g, " ")
    .trim();
}
