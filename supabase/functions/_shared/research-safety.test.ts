import { assertEquals, assertNotEquals } from "jsr:@std/assert";
import { validateResearchProxyUrl, validateResearchSourceUrl } from "./research-safety.ts";

Deno.test("proxy URL rejects local and reserved hosts including trailing-dot variants", () => {
  for (const host of [
    "localhost", "localhost.", "service.localhost", "service.localhost.",
    "printer.local", "printer.local.", "metadata.google.internal",
    "metadata.google.internal.", "127.0.0.1", "[::1]"
  ]) {
    assertEquals(validateResearchProxyUrl(`https://${host}/egress`), null, host);
  }
});

Deno.test("proxy URL accepts only credential-free HTTPS without explicit port", () => {
  assertNotEquals(validateResearchProxyUrl("http://proxy.example/egress"), null);
  assertEquals(validateResearchProxyUrl("http://proxy.example/egress"), null);
  assertEquals(validateResearchProxyUrl("https://user:pass@proxy.example/egress"), null);
  assertEquals(validateResearchProxyUrl("https://proxy.example:8443/egress"), null);
  assertNotEquals(validateResearchProxyUrl("https://proxy.example/egress"), null);
});

Deno.test("source URL normalizes trailing dots before approved-domain matching", () => {
  assertEquals(validateResearchSourceUrl("https://localhost./", ["localhost"]), null);
  assertEquals(validateResearchSourceUrl("https://example.com./", ["example.com"]), null);
  assertNotEquals(validateResearchSourceUrl("https://example.com/path", ["example.com"]), null);
});
