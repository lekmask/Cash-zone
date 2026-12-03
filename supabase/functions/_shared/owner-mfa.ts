/**
 * Checks the signed Supabase access-token AAL claim.
 *
 * IMPORTANT: call this only AFTER supabase.auth.getUser(token) has succeeded.
 * getUser validates the token with Supabase Auth; the AAL claim is then trusted
 * as part of that verified token. Never use this helper as a substitute for
 * validating the access token or the OWNER role.
 */
export function hasAal2(jwt: string): boolean {
  try {
    const parts = jwt.split(".");
    if (parts.length !== 3 || !parts[1]) return false;
    const payload = parts[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(parts[1].length / 4) * 4, "=");
    const claims: unknown = JSON.parse(atob(payload));
    return Boolean(
      claims &&
      typeof claims === "object" &&
      !Array.isArray(claims) &&
      (claims as Record<string, unknown>).aal === "aal2"
    );
  } catch {
    return false;
  }
}
