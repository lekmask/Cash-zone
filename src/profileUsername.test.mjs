import test from "node:test";
import assert from "node:assert/strict";
import { normalizeProfileUsername } from "./profileUsername.js";

test("normalizes uppercase handles to the database's lowercase format", () => {
  assert.equal(normalizeProfileUsername("  Cash_Zone7  "), "cash_zone7");
});

test("accepts the minimum and maximum handle lengths", () => {
  assert.equal(normalizeProfileUsername("abc"), "abc");
  assert.equal(normalizeProfileUsername("a".repeat(24)), "a".repeat(24));
});

test("rejects handles outside the allowed length", () => {
  assert.equal(normalizeProfileUsername("ab"), null);
  assert.equal(normalizeProfileUsername("a".repeat(25)), null);
});

test("rejects spaces and punctuation after trimming", () => {
  assert.equal(normalizeProfileUsername("cash zone"), null);
  assert.equal(normalizeProfileUsername("cash-zone"), null);
  assert.equal(normalizeProfileUsername("cash.zone"), null);
});

test("rejects empty and null values", () => {
  assert.equal(normalizeProfileUsername("   "), null);
  assert.equal(normalizeProfileUsername(null), null);
});
