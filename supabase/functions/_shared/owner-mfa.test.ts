import { hasAal2 } from "./owner-mfa.ts";

function tokenWithClaims(claims: Record<string, unknown>): string {
  const payload = btoa(JSON.stringify(claims))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  return `header.${payload}.signature`;
}

const NOW = 1_800_000_000;
const recentAal2 = () => tokenWithClaims({
  sub: "synthetic-user", aal: "aal2", auth_time: NOW - 60, iat: NOW - 30
});

Deno.test("AAL2 guard accepts a recent step-up authentication", () => {
  if (!hasAal2(recentAal2(), NOW)) throw new Error("Recent AAL2 must be accepted");
});

Deno.test("AAL2 guard rejects AAL1 and missing assurance", () => {
  if (hasAal2(tokenWithClaims({ aal: "aal1", auth_time: NOW - 10, iat: NOW - 5 }), NOW)) {
    throw new Error("AAL1 must be rejected");
  }
  if (hasAal2(tokenWithClaims({ auth_time: NOW - 10, iat: NOW - 5 }), NOW)) {
    throw new Error("Missing assurance must be rejected");
  }
});

Deno.test("AAL2 guard rejects stale step-up authentication", () => {
  const stale = tokenWithClaims({ aal: "aal2", auth_time: NOW - 301, iat: NOW - 20 });
  if (hasAal2(stale, NOW)) throw new Error("AAL2 older than five minutes must be rejected");
});

Deno.test("AAL2 guard rejects missing or invalid auth_time and token chronology", () => {
  const noAuthTime = tokenWithClaims({ aal: "aal2", iat: NOW - 10 });
  const futureAuthTime = tokenWithClaims({ aal: "aal2", auth_time: NOW + 60, iat: NOW - 10 });
  const impossibleOrder = tokenWithClaims({ aal: "aal2", auth_time: NOW - 20, iat: NOW - 60 });
  if (hasAal2(noAuthTime, NOW)) throw new Error("Missing auth_time must be rejected");
  if (hasAal2(futureAuthTime, NOW)) throw new Error("Future auth_time must be rejected");
  if (hasAal2(impossibleOrder, NOW)) throw new Error("Invalid auth_time/iat order must be rejected");
});

Deno.test("AAL2 guard rejects malformed JWTs", () => {
  if (hasAal2("not-a-jwt", NOW)) throw new Error("Malformed JWT must be rejected");
  if (hasAal2("header.@@@.signature", NOW)) throw new Error("Malformed payload must be rejected");
});

Deno.test("AAL2 freshness window is bounded to at most fifteen minutes", () => {
  if (hasAal2(recentAal2(), NOW, 901)) throw new Error("Freshness window must not exceed 900 seconds");
});
