import { assertEquals } from "jsr:@std/assert";
import { sha256Hex, verifySha256 } from "./blomp-integrity.js";
Deno.test("SHA-256 known vector",async()=>assertEquals(await sha256Hex(new TextEncoder().encode("abc")),"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"));
Deno.test("checksum mismatch fails closed",async()=>assertEquals(await verifySha256(new TextEncoder().encode("a"),"0".repeat(64)),false));
