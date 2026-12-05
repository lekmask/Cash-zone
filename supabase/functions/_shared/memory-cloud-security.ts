export const MEMORY_CLOUD_MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const DEFAULT_ALLOWED_ORIGINS = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev",
  "https://cash-zone-taupe.vercel.app",
  "https://cash-zone-krs93bangbang-8237.vercel.app"
]);

const SPACE_PREFIXES: Record<string, string> = {
  OWNER: "owner",
  IA_ASSISTANT: "ia_assistant",
  IA_AGENT: "ia_agent",
  SHARED: "shared"
};

export function isAllowedMemoryCloudOrigin(
  origin: string | null,
  additionalOrigins: string[] = []
): boolean {
  if (origin === null) return true;
  try {
    if (new URL(origin).origin !== origin) return false;
  } catch {
    return false;
  }
  return DEFAULT_ALLOWED_ORIGINS.has(origin)
    || additionalOrigins.some(value => value.trim() === origin);
}

export function getMemoryCloudSpacePrefix(space: string): string | null {
  return SPACE_PREFIXES[space] || null;
}

/**
 * Every object is namespaced beneath the authenticated owner's UUID.
 * This prevents a signed upload URL from overwriting another owner's object.
 */
export function isValidMemoryObjectKey(
  key: string,
  space?: string,
  ownerId?: string
): boolean {
  if (typeof key !== "string" || key.length < 45 || key.length > 512) return false;
  const match = /^(owner|ia_assistant|ia_agent|shared)\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/([A-Za-z0-9][A-Za-z0-9._-]{0,127}(?:\/[A-Za-z0-9][A-Za-z0-9._-]{0,127})*)$/i.exec(key);
  if (!match) return false;
  if (space !== undefined && getMemoryCloudSpacePrefix(space) !== match[1]) return false;
  if (ownerId !== undefined && match[2].toLowerCase() !== ownerId.toLowerCase()) return false;
  return true;
}
