/**
 * Checks the signed Supabase access-token AAL claim.
 * Call only after auth.getUser(token) has verified the JWT and session.
 */
function decodeClaims(jwt: string): Record<string, unknown> | null {
  try {
    const parts = jwt.split(".");
    if (parts.length !== 3 || !parts[1]) return null;
    const payload = parts[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(parts[1].length / 4) * 4, "=");
    const claims: unknown = JSON.parse(atob(payload));
    if (!claims || typeof claims !== "object" || Array.isArray(claims)) return null;
    return claims as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Existing AAL2-only check retained for unrelated OWNER flows. */
export function hasAal2(jwt: string): boolean {
  return decodeClaims(jwt)?.aal === "aal2";
}

/**
 * Dispatch-only step-up check: requires AAL2 plus a recent MFA method proof
 * from the documented Supabase access-token amr[].method/timestamp claims.
 * Token refresh alone does not refresh the MFA timestamp.
 */
export function hasRecentAal2(jwt: string, nowSeconds = Math.floor(Date.now() / 1000), maxAgeSeconds = 300): boolean {
  const values = decodeClaims(jwt);
  if (!values || values.aal !== "aal2" || typeof values.iat !== "number" || !Number.isFinite(values.iat)) return false;
  if (!Number.isInteger(maxAgeSeconds) || maxAgeSeconds < 1 || maxAgeSeconds > 900) return false;
  if (values.iat > nowSeconds + 30) return false;

  const methods = Array.isArray(values.amr) ? values.amr : [];
  const mfaTimes = methods
    .filter((entry): entry is Record<string, unknown> =>
      Boolean(entry) && typeof entry === "object" && !Array.isArray(entry)
    )
    .filter(entry => entry.method === "totp" || entry.method === "otp")
    .map(entry => entry.timestamp)
    .filter((timestamp): timestamp is number =>
      typeof timestamp === "number" && Number.isFinite(timestamp)
    );
  if (mfaTimes.length === 0) return false;
  const mfaTime = Math.max(...mfaTimes);
  if (mfaTime > nowSeconds + 30 || values.iat < mfaTime - 30) return false;
  return nowSeconds - mfaTime <= maxAgeSeconds;
}
