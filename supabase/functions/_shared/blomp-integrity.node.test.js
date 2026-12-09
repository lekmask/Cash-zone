import { test } from "node:test";
import assert from "node:assert/strict";
import { sha256Hex, verifySha256 } from "./blomp-integrity.js";
test("SHA-256 is stable for known payload", async()=>assert.equal(await sha256Hex(new TextEncoder().encode("abc")),"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"));
test("checksum matches exact bytes", async()=>{const b=new TextEncoder().encode("cash-zone");assert.equal(await verifySha256(b,await sha256Hex(b)),true)});
test("checksum mismatch fails closed", async()=>assert.equal(await verifySha256(new TextEncoder().encode("a"),"0".repeat(64)),false));
test("missing or malformed checksum fails closed", async()=>{const b=new TextEncoder().encode("a");assert.equal(await verifySha256(b,null),false);assert.equal(await verifySha256(b,"xyz"),false)});
