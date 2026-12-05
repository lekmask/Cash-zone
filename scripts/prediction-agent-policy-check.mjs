import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile("supabase/functions/prediction-agent/index.ts", "utf8");
assert.match(source, /"Cache-Control": "no-store"/, "prediction responses must not be cached");
assert.match(source, /request\.method !== "POST"/, "only POST requests are accepted");
assert.match(source, /application\/json/, "only JSON request bodies are accepted");
assert.match(source, /readBoundedJson\(request, 4096\)/, "request parsing must enforce a 4 KiB streaming bound");
assert.match(source, /reader\.cancel\(\)/, "oversized request streams must be cancelled");
assert.match(source, /BODY_TOO_LARGE/, "oversized requests must receive a distinct 413 path");
assert.match(source, /authClient\.auth\.getUser\(token\)/, "the bearer token must be verified before quota consumption");
assert.match(source, /consume_prediction_agent_quota/, "the per-user quota remains enforced");
assert.match(source, /ALLOWED_ORIGINS\.has\(origin\)/, "CORS must remain allowlisted");
console.log("Prediction-agent request policy checks passed: allowlisted CORS, verified auth, 4 KiB bounded JSON, no-store responses and quota guard.");
