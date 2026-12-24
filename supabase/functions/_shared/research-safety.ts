export type ResearchTaskInput = {
  schema_version: "v1";
  idea_id: string;
  workstream_id: "SHARED";
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IP_LITERAL = /^(?:\d{1,3}\.){3}\d{1,3}$|^\[[0-9a-f:]+\]$/i;

export function parseResearchTaskPrompt(prompt: unknown): ResearchTaskInput | null {
  if (typeof prompt !== "string" || prompt.length < 2 || prompt.length > 5000) return null;
  try {
    const value = JSON.parse(prompt);
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    if (value.schema_version !== "v1" || value.workstream_id !== "SHARED") return null;
    if (typeof value.idea_id !== "string" || !UUID.test(value.idea_id)) return null;
    return { schema_version: "v1", idea_id: value.idea_id, workstream_id: "SHARED" };
  } catch {
    return null;
  }
}

export function validateResearchProxyUrl(raw: unknown): URL | null {
  if (typeof raw !== "string" || raw.length > 2048) return null;
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  // Normalize a DNS root dot before checking local/reserved host suffixes.
  // URL.hostname may preserve a trailing dot, which must not bypass these checks.
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || IP_LITERAL.test(host) || host === "localhost" || host.endsWith(".localhost")
      || host.endsWith(".local") || host.endsWith(".internal") || host === "metadata.google.internal") return null;
  url.hash = "";
  return url;
}

export function validateResearchSourceUrl(raw: unknown, approvedDomains: unknown): URL | null {
  if (typeof raw !== "string" || raw.length > 2048) return null;
  if (!Array.isArray(approvedDomains) || approvedDomains.length > 12) return null;
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || IP_LITERAL.test(host) || host === "localhost" || host.endsWith(".localhost")
      || host.endsWith(".local") || host.endsWith(".internal") || host === "metadata.google.internal") return null;
  const approved = approvedDomains.filter((item): item is string =>
    typeof item === "string" && item.length <= 253
  ).map(item => item.toLowerCase().replace(/\.$/, ""));
  if (!approved.includes(host)) return null;
  url.hash = "";
  return url;
}

export function extractPublicText(content: string, contentType: string): { title: string; text: string } {
  const isHtml = contentType.toLowerCase().includes("text/html");
  const title = isHtml
    ? (content.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "")
    : "";
  const text = isHtml
    ? content
        .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
        .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6])\b[^>]*>/gi, "\n")
        .replace(/<[^>]+>/g, " ")
    : content;
  const decode = (value: string) => value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
  return {
    title: decode(title).replace(/\s+/g, " ").trim().slice(0, 240),
    text: decode(text).replace(/\s+/g, " ").trim().slice(0, 5000)
  };
}
