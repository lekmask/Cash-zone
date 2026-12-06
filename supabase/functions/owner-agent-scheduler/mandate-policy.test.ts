import { assertEquals } from "jsr:@std/assert";
import { isValidMandate } from "./mandate-policy.ts";
const valid = { status:"ACTIVE", aal_level:"aal2", scopes:["automation.workflow.run"], expires_at:"2030-01-01T00:00:00.000Z", revoked_at:null };
Deno.test("valid AAL2 mandate",()=>assertEquals(isValidMandate(valid,Date.parse("2029-01-01")),true));
Deno.test("expired mandate fails closed",()=>assertEquals(isValidMandate({...valid,expires_at:"2020-01-01T00:00:00Z"},Date.parse("2021-01-01")),false));
Deno.test("revoked mandate fails closed",()=>assertEquals(isValidMandate({...valid,status:"REVOKED",revoked_at:"2029-01-01"}),false));
