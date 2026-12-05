import {
  BLOMP_NAMESPACES,
  isBlompNamespace,
  isValidBlompBucket,
  isValidBlompCredentials,
  isValidBlompLabel
} from "./blomp-account-security.ts";

Deno.test("Blomp account labels are bounded and reject control characters", () => {
  if (!isValidBlompLabel("Archive principal")) throw new Error("Valid label rejected");
  if (isValidBlompLabel("x")) throw new Error("Short label accepted");
  if (isValidBlompLabel("x".repeat(101))) throw new Error("Long label accepted");
  if (isValidBlompLabel("bad\nlabel")) throw new Error("Control character accepted");
});

Deno.test("Blomp bucket names follow conservative S3 naming rules", () => {
  if (!isValidBlompBucket("cash-zone-archive-01")) throw new Error("Valid bucket rejected");
  for (const value of ["A_bucket", "ab", "bad..bucket", "bucket.", "192.168.1.1", "x".repeat(64)]) {
    if (isValidBlompBucket(value)) throw new Error("Invalid bucket accepted: " + value);
  }
});

Deno.test("Blomp credentials are bounded and never accept line breaks", () => {
  if (!isValidBlompCredentials("ACCESSKEY123", "s".repeat(32))) throw new Error("Valid credentials rejected");
  if (isValidBlompCredentials("short", "s".repeat(32))) throw new Error("Short access key accepted");
  if (isValidBlompCredentials("ACCESSKEY123", "short")) throw new Error("Short secret accepted");
  if (isValidBlompCredentials("ACCESSKEY123\n", "s".repeat(32))) throw new Error("Newline accepted");
});

Deno.test("Only the six declared logical namespaces are accepted", () => {
  if (BLOMP_NAMESPACES.length !== 6) throw new Error("Unexpected namespace count");
  for (const namespace of BLOMP_NAMESPACES) if (!isBlompNamespace(namespace)) throw new Error("Known namespace rejected");
  if (isBlompNamespace("UNRESTRICTED")) throw new Error("Unknown namespace accepted");
});
