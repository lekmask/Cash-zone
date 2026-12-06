import { hasAal2 } from "./owner-mfa.ts";

function tokenWithClaims(claims: Record<string, unknown>): string {
  const payload = btoa(JSON.stringify(claims))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  return `header.${payload}.signature`;
}

const NOW = 1_800_000_000;
const recentAal2 = () => tokenWithClaims({
  sub: "synthetic-user", aal: "aal2", iat: NOW - 30,
  amr: [{ method: "password", timestamp: NOW - 600 }, { method: "totp", timestamp: NOW - 60 }]
});

Deno.test("AAL2 guard accepts a recent TOTP step-up", () => {
  if (!hasAal2(recentAal2(), NOW)) throw new Error("Recent TOTP AAL2 must be accepted");
});

Deno.test("AAL2 guard rejects AAL1 and missing assurance", () => {
  if (hasAal2(tokenWithClaims({ aal: "aal1", iat: NOW - 5, amr: [{ method: "totp", timestamp: NOW - 10 }] }), NOW)) {
    throw new Error("AAL1 must be rejected");
  }
  if (hasAal2(tokenWithClaims({ iat: NOW - 5, amr: [{ method: "totp", timestamp: NOW - 10 }] }), NOW)) {
    throw new Error("Missing assurance must be rejected");
  }
});

Deno.test("AAL2 guard rejects stale MFA and refresh-only AMR", () => {
  const stale = tokenWithClaims({ aal: "aal2", iat: NOW - 20, amr: [{ method: "totp", timestamp: NOW - 301 }] });
  const refreshOnly = tokenWithClaims({ aal: "aal2", iat: NOW - 20, amr: [{ method: "token_refresh", timestamp: NOW - 5 }] });
  if (hasAal2(stale, NOW)) throw new Error("MFA older than five minutes must be rejected");
  if (hasAal2(refreshOnly, NOW)) throw new Error("Token refresh is not a new MFA proof");
});

Deno.test("AAL2 guard rejects missing, future or malformed MFA timestamps", () => {
  const missing = tokenWithClaims({ aal: "aal2", iat: NOW - 10, amr: [{ method: "totp" }] });
  const future = tokenWithClaims({ aal: "aal2", iat: NOW - 10, amr: [{ method: "totp", timestamp: NOW + 60 }] });
  const malformed = tokenWithClaims({ aal: "aal2", iat: NOW - 10, amr: "totp" });
  if (hasAal2(missing, NOW)) throw new Error("Missing MFA timestamp must be rejected");
  if (hasAal2(future, NOW)) throw new Error("Future MFA timestamp must be rejected");
  if (hasAal2(malformed, NOW)) throw new Error("Malformed AMR must be rejected");
});

Deno.test("AAL2 guard rejects malformed JWTs", () => {
  if (hasAal2("not-a-jwt", NOW)) throw new Error("Malformed JWT must be rejected");
  if (hasAal2("header.@@@.signature", NOW)) throw new Error("Malformed payload must be rejected");
});

Deno.test("AAL2 freshness window is bounded to at most fifteen minutes", () => {
  if (hasAal2(recentAal2(), NOW, 901)) throw new Error("Freshness window must not exceed 900 seconds");
});
