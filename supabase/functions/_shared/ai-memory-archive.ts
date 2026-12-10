export type ConversationArchiveMessage = {
  request_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
};

export type ConversationArchiveGroup = {
  requestId: string;
  createdAt: string;
  messages: Array<{ role: "user" | "assistant"; content: string; createdAt: string }>;
};

/** Group the durable message rows by request id so retries remain idempotent. */
export function groupConversationArchiveMessages(rows: unknown[]): ConversationArchiveGroup[] {
  const groups = new Map<string, ConversationArchiveGroup>();
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const value = row as Record<string, unknown>;
    const requestId = typeof value.request_id === "string" ? value.request_id : "";
    const role = value.role === "user" || value.role === "assistant" ? value.role : null;
    const content = typeof value.content === "string" ? value.content.trim() : "";
    const createdAt = typeof value.created_at === "string" ? value.created_at : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) continue;
    if (!role || !content || !createdAt) continue;
    const group = groups.get(requestId) || { requestId, createdAt, messages: [] };
    group.messages.push({ role, content: content.slice(0, 6000), createdAt });
    if (createdAt < group.createdAt) group.createdAt = createdAt;
    groups.set(requestId, group);
  }
  return [...groups.values()]
    .map(group => ({ ...group, messages: group.messages.sort((a, b) => a.createdAt.localeCompare(b.createdAt)) }))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Redact common personal and credential patterns before durable conversation archival. */
export function redactConversationArchiveText(value: string): string {
  return value
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email masqué]")
    .replace(/\b\d{8,10}:[A-Za-z0-9_-]{25,}\b/g, "[jeton Telegram masqué]")
    .replace(/\bFR\d{2}(?:[ ]?[A-Z0-9]){11,27}\b/gi, "[IBAN masqué]")
    .replace(/\b(?:\+33|0)[1-9](?:[ .-]?\d{2}){4}\b/g, "[téléphone masqué]")
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, "[numéro sensible masqué]")
    .replace(/\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|Bearer\s+[A-Za-z0-9._~-]{20,})\b/gi, "[secret masqué]");
}
