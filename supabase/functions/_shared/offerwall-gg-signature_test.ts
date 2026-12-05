import {
  classifyOfferwallTestFlag, offerwallSignaturePayload, safeEqualOfferwallHex, signOfferwallPostback
} from "./offerwall-gg-signature.ts";
Deno.test("canonical payload contains the three documented signed fields", () => {
  if (offerwallSignaturePayload("user-1","transaction-123","12.5000") !== "user-1:transaction-123:12.5000") throw new Error("Unexpected payload");
});
Deno.test("HMAC accepts canonical values and rejects changed amount", async () => {
  const good = await signOfferwallPostback("test-secret", offerwallSignaturePayload("user-1","transaction-123","12.5000"));
  const changed = await signOfferwallPostback("test-secret", offerwallSignaturePayload("user-1","transaction-123","12.5001"));
  if (!safeEqualOfferwallHex(good, good)) throw new Error("Valid signature rejected");
  if (safeEqualOfferwallHex(good, changed)) throw new Error("Modified amount accepted");
  if (safeEqualOfferwallHex(good, "bad")) throw new Error("Malformed signature accepted");
});
Deno.test("test flag fails closed and is distinct from the signed payload", () => {
  if (classifyOfferwallTestFlag("1") !== "test") throw new Error("test=1 not isolated");
  if (classifyOfferwallTestFlag("0") !== "live") throw new Error("test=0 not recognized");
  if (classifyOfferwallTestFlag("true") !== "invalid") throw new Error("Non-canonical flag accepted");
  if (offerwallSignaturePayload("u","t","1") !== "u:t:1") throw new Error("Do not add unsigned test flag to provider HMAC");
});
