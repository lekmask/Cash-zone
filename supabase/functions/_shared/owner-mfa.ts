/**
 * Validate AAL2 and the timestamp of a real MFA method only after
 * auth.getUser(token) has verified the JWT signature and session.
 *
 * Supabase access tokens document `amr` entries with method/timestamp;
 * `auth_time` is not guaranteed in access-token claims.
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
    if (values.aal !== "aal2" || typeof values.iat !== "number" || !Number.isFinite(values.iat)) return false;
    if (!Number.isInteger(maxAgeSeconds) || maxAgeSeconds < 1 || maxAgeSeconds > 900) return false;
    if (values.iat > nowSeconds + 30) return false;

    const methods = Array.isArray(values.amr) ? values.amr : [];
    const recentMfaTimes = methods
      .filter((entry): entry is Record<string, unknown> =>
        Boolean(entry) && typeof entry === "object" && !Array.isArray(entry)
      )
      .filter(entry => entry.method === "totp" || entry.method === "otp")
      .map(entry => entry.timestamp)
      .filter((timestamp): timestamp is number =>
        typeof timestamp === "number" && Number.isFinite(timestamp)
      );
    if (recentMfaTimes.length === 0) return false;
    const mfaTime = Math.max(...recentMfaTimes);
    if (mfaTime > nowSeconds + 30 || values.iat < mfaTime - 30) return false;
    return nowSeconds - mfaTime <= maxAgeSeconds;
  } catch {
    return false;
  }
}
