import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { validateTelegramInitData } from "./telegram-init-data.ts";

const encoder = new TextEncoder();
const toHex = bytes => Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, "0")).join("");

async function signInitData(fields, botToken = "test-token") {
  const params = new URLSearchParams(fields);
  const checkString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const key = await webcrypto.subtle.importKey("raw", encoder.encode("WebAppData"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const secret = await webcrypto.subtle.sign("HMAC", key, encoder.encode(botToken));
  const signingKey = await webcrypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const hash = toHex(await webcrypto.subtle.sign("HMAC", signingKey, encoder.encode(checkString)));
  params.set("hash", hash);
  return params.toString();
}

const NOW = 1_800_000_000;
const validFields = () => ({
  auth_date: String(NOW),
  query_id: "AAExampleQuery",
  user: JSON.stringify({ id: 123456789, first_name: "Test", username: "test_user" }),
  start_param: "ref_TEST123"
});

test("accepts a correctly signed, fresh Telegram initData payload", async () => {
  const raw = await signInitData(validFields());
  const result = await validateTelegramInitData(raw, "test-token", NOW);
  assert.equal(result?.user.id, 123456789);
  assert.equal(result?.startParam, "ref_TEST123");
});

test("rejects a modified payload", async () => {
  const raw = await signInitData(validFields());
  const tampered = raw.replace("AAExampleQuery", "AAChangedQuery");
  assert.equal(await validateTelegramInitData(tampered, "test-token", NOW), null);
});

test("rejects duplicate query parameters", async () => {
  const raw = await signInitData(validFields());
  assert.equal(await validateTelegramInitData(`${raw}&auth_date=${NOW}`, "test-token", NOW), null);
});

test("rejects data older than the five-minute application window", async () => {
  const fields = validFields();
  fields.auth_date = String(NOW - 301);
  const raw = await signInitData(fields);
  assert.equal(await validateTelegramInitData(raw, "test-token", NOW), null);
});

test("rejects timestamps more than 30 seconds in the future", async () => {
  const fields = validFields();
  fields.auth_date = String(NOW + 31);
  const raw = await signInitData(fields);
  assert.equal(await validateTelegramInitData(raw, "test-token", NOW), null);
});

test("rejects malformed user JSON even when the payload is signed", async () => {
  const fields = validFields();
  fields.user = "{not-json";
  const raw = await signInitData(fields);
  assert.equal(await validateTelegramInitData(raw, "test-token", NOW), null);
});

test("rejects a signed user identifier that is not a positive safe integer", async () => {
  const fields = validFields();
  fields.user = JSON.stringify({ id: -1 });
  const raw = await signInitData(fields);
  assert.equal(await validateTelegramInitData(raw, "test-token", NOW), null);
});

test("rejects missing secrets and oversized payloads", async () => {
  const raw = await signInitData(validFields());
  assert.equal(await validateTelegramInitData(raw, "", NOW), null);
  assert.equal(await validateTelegramInitData("x".repeat(4097), "test-token", NOW), null);
});
