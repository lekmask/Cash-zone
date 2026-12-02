import { assertEquals } from "jsr:@std/assert@1";
import { hasAal2 } from "./owner-mfa.ts";

function tokenWithAal(aal: string): string {
  const payload = btoa(JSON.stringify({ sub: "synthetic-user", aal }))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  return `header.${payload}.signature`;
}

Deno.test("accepts a verified-token payload with AAL2", () => {
  assertEquals(hasAal2(tokenWithAal("aal2")), true);
});

Deno.test("rejects AAL1 and missing assurance claims", () => {
  assertEquals(hasAal2(tokenWithAal("aal1")), false);
  assertEquals(hasAal2(tokenWithAal("")), false);
});

Deno.test("rejects malformed JWTs safely", () => {
  assertEquals(hasAal2("not-a-jwt"), false);
  assertEquals(hasAal2("header.@@@.signature"), false);
});
