import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const source = await readFile("supabase/functions/owner-agent-scheduler/index.ts", "utf8");
const config = await readFile("supabase/config.jsonc", "utf8");
const worker = await readFile("cloudflare/cash-zone-owner-scheduler/src/index.js", "utf8");
const schedulerWrangler = await readFile("cloudflare/cash-zone-owner-scheduler/wrangler.toml", "utf8");
const gatewayWrangler = await readFile("cloudflare/cash-zone-owner-gateway/wrangler.toml", "utf8");
assert.match(source, /verifySchedulerPayload/);
assert.match(source, /OWNER_AGENT_SCHEDULER_ENABLED/);
assert.match(source, /requireAgentPermission\(admin, ownerId, "automation", "workflow\\.run"\)/);
assert.match(source, /owner_agent_claim_task/);
assert.match(source, /owner_agent_finish_task/);
assert.match(source, /owner_agent_scheduler_runs/);
assert.match(source, /SCHEDULER_REPLAY_REJECTED/);
assert.match(source, /ALLOWED_CATEGORIES/);
assert.match(source, /AAL2 bearer token/);
assert.doesNotMatch(source, /hasAal2|Authorization:\\s*`Bearer/);
assert.match(source, /generateFreeAI/);
assert.match(source, /human_approval_required_for_changes: true/);
assert.match(config, /"owner-agent-scheduler":\\s*\\{\\s*"verify_jwt": false\\s*\\}/);
assert.match(config, /"owner-architecture-inspector":\\s*\\{\\s*"verify_jwt": false\\s*\\}/);
assert.match(worker, /async scheduled\\(/);
assert.match(worker, /SCHEDULER_SHARED_SECRET/);
assert.match(worker, /X-CZ-Scheduler-Signature/);
assert.doesNotMatch(worker, /SUPABASE_SERVICE_ROLE_KEY|AI_API_KEY/);

// Source configs must never activate recurring dispatch as a side effect of deployment.
// Cron is enabled only in a separately approved release operation.
for (const [name, wrangler] of [["scheduler", schedulerWrangler], ["gateway", gatewayWrangler]]) {
  assert.doesNotMatch(wrangler, /^\\s*\\[triggers\\]\\s*$/m, `${name} Wrangler config must not define a Cron trigger`);
  assert.doesNotMatch(wrangler, /^\\s*crons\\s*=/m, `${name} Wrangler config must not schedule background execution`);
}
console.log("Owner scheduler policy verified: signed service-to-service auth, allowlisted read-only AI, permission gates, no embedded secrets, and dormant Cron configs.");
