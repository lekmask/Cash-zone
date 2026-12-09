export const SCHEDULER_MANDATE_SCOPE = "automation.workflow.run";
export const SCHEDULER_MANDATE_MAX_DAYS = 30;

export function isValidMandate(row: Record<string, unknown> | null, now = Date.now()): boolean {
  if (!row || row.status !== "ACTIVE" || row.aal_level !== "aal2") return false;
  if (!Array.isArray(row.scopes) || !row.scopes.includes(SCHEDULER_MANDATE_SCOPE)) return false;
  if (typeof row.expires_at !== "string") return false;
  const expiresAt = Date.parse(row.expires_at);
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return false;
  if (row.revoked_at !== null && row.revoked_at !== undefined) return false;
  return true;
}
