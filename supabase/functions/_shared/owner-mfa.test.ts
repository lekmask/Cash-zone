import { hasAal2 } from "./owner-mfa.ts";

function tokenWithAal(aal: string): string {
  const payload = btoa(JSON.stringify({ sub: "synthetic-user", aal }))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  return `header.${payload}.signature`;
}

Deno.test("AAL2 claim parser accepts AAL2", () => {
  if (!hasAal2(tokenWithAal("aal2"))) throw new Error("Expected AAL2 to be accepted");
});

Deno.test("AAL2 claim parser rejects AAL1 and missing assurance", () => {
  if (hasAal2(tokenWithAal("aal1"))) throw new Error("AAL1 must be rejected");
  if (hasAal2(tokenWithAal(""))) throw new Error("Missing assurance must be rejected");
});

Deno.test("AAL2 claim parser rejects malformed JWTs", () => {
  if (hasAal2("not-a-jwt")) throw new Error("Malformed JWT must be rejected");
  if (hasAal2("header.@@@.signature")) throw new Error("Malformed payload must be rejected");
});
