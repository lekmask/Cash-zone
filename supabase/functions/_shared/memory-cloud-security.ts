export const MEMORY_CLOUD_MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const DEFAULT_ALLOWED_ORIGINS = new Set([
  "https://lekmask.github.io",
  "https://cash-zone.krs93bangbang.workers.dev"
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

export function isValidMemoryObjectKey(key: string, space?: string): boolean {
  if (typeof key !== "string" || key.length < 8 || key.length > 512) return false;
  const match = /^(owner|ia_assistant|ia_agent|shared)\/[A-Za-z0-9][A-Za-z0-9._-]{0,399}$/.exec(key);
  if (!match) return false;
  if (space === undefined) return true;
  return getMemoryCloudSpacePrefix(space) === match[1];
}
