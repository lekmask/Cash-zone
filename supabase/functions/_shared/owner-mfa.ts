/**
 * Validate the AAL claim only after auth.getUser(token) has verified the JWT.
 * Sensitive OWNER actions require a recent AAL2 authentication, not merely an
 * old access token that still carries aal2.
 */
export function hasAal2(jwt: string, nowSeconds = Math.floor(Date.now() / 1000), maxAgeSeconds = 300): boolean {
  try {
    const parts = jwt.split(".");
    if (parts.length !== 3 || !parts[1]) return false;
    const payload = parts[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(parts[1].length / 4) * 4, "=");
    const claims: unknown = JSON.parse(atob(payload));
    if (!claims || typeof claims !== "object" || Array.isArray(claims)) return false;
    const values = claims as Record<string, unknown>;
    const authTime = values.auth_time;
    const issuedAt = values.iat;
    if (values.aal !== "aal2" || typeof authTime !== "number" || !Number.isFinite(authTime)) return false;
    if (typeof issuedAt !== "number" || !Number.isFinite(issuedAt)) return false;
    if (!Number.isInteger(maxAgeSeconds) || maxAgeSeconds < 1 || maxAgeSeconds > 900) return false;
    // Reject future timestamps, stale step-up authentication and malformed token chronology.
    if (authTime > nowSeconds + 30 || issuedAt > nowSeconds + 30) return false;
    if (issuedAt < authTime - 30) return false;
    return nowSeconds - authTime <= maxAgeSeconds;
  } catch {
    return false;
  }
}
