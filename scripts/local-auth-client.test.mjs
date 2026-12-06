import test from "node:test";
import assert from "node:assert/strict";
import { assertLocalAuthTarget, assertPublicLocalKey, createLocalAuthClient } from "./local-auth-client.mjs";

test("accepts only explicit loopback Supabase Auth endpoints", () => {
  assert.equal(assertLocalAuthTarget("http://127.0.0.1:54321"), "http://127.0.0.1:54321");
  assert.equal(assertLocalAuthTarget("http://localhost:54321/"), "http://localhost:54321");
});

test("rejects hosted, non-loopback, wrong-port and credential-bearing endpoints", () => {
  for (const url of [
    "https://example.supabase.co", "http://192.168.1.2:54321",
    "http://127.0.0.1:54322", "http://127.0.0.1:54321/auth/v1",
    "http://user:pass@127.0.0.1:54321", "http://127.0.0.1:54321/?redirect=https://x"
  ]) assert.throws(() => assertLocalAuthTarget(url));
});

test("accepts only anon JWT or publishable keys and rejects secrets", () => {
  const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const anon = ["header", b64({ role: "anon" }), "signature"].join(".");
  const service = ["header", b64({ role: "service_role" }), "signature"].join(".");
  assert.equal(assertPublicLocalKey(anon), anon);
  assert.throws(() => assertPublicLocalKey(service));
  assert.throws(() => assertPublicLocalKey("sb_secret_not-for-tests"));
  assert.equal(assertPublicLocalKey("sb_publishable_localtest"), "sb_publishable_localtest");
});

test("client remains disabled unless an explicit local opt-in is present", () => {
  assert.throws(() => createLocalAuthClient({}), /disabled/);
  assert.throws(() => createLocalAuthClient({
    CASH_ZONE_ENABLE_LOCAL_AUTH_CLIENT: "true",
    CASH_ZONE_LOCAL_AUTH_URL: "https://production.supabase.co",
    CASH_ZONE_LOCAL_AUTH_ANON_KEY: "sb_publishable_test"
  }), /Blocked/);
});
