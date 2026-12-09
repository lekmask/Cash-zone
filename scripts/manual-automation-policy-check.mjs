import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const workflows = [
  ".github/workflows/task-queue-agent.yml",
  ".github/workflows/google-cloud-audit.yml",
  ".github/workflows/supabase-blomp-backup.yml",
  ".github/workflows/supabase-free-artifact-backup.yml",
  ".github/workflows/supabase-offsite-backup.yml",
  ".github/workflows/pr-review-agent.yml",
];

for (const path of workflows) {
  const source = await readFile(path, "utf8");
  const triggerBlock = source.split(/^permissions:\s*$/m, 1)[0];
  assert.match(triggerBlock, /^on:\s*$/m, `${path}: missing workflow trigger`);
  assert.match(triggerBlock, /^  workflow_dispatch:/m, `${path}: must allow explicit manual dispatch`);
  assert.doesNotMatch(triggerBlock, /^  (?:schedule|push|pull_request):/m, `${path}: unattended or PR trigger is forbidden`);
}

for (const path of [
  "cloudflare/cash-zone-owner-gateway/wrangler.toml",
  "cloudflare/cash-zone-owner-scheduler/wrangler.toml",
]) {
  const source = await readFile(path, "utf8");
  assert.doesNotMatch(source, /^\[triggers\]\s*$/m, `${path}: Cron trigger section is forbidden`);
  assert.doesNotMatch(source, /^crons\s*=/m, `${path}: Cron schedule is forbidden`);
}

const review = await readFile(".github/workflows/pr-review-agent.yml", "utf8");
assert.match(review, /^\s+PR_NUMBER: \$\{\{ inputs\.pr_number \}\}$/m);
assert.match(review, /Number\(process\.env\.PR_NUMBER\)/);
assert.match(review, /pr\\.state !== [\x27"]open[\x27"] \\|\\| pr\\.draft/);

const taskQueue = await readFile(".github/workflows/task-queue-agent.yml", "utf8");
assert.match(taskQueue, /required: true/);
assert.match(taskQueue, /workflow_dispatch:/);

for (const path of workflows.filter(p => p.includes("backup"))) {
  const source = await readFile(path, "utf8");
  assert.match(source, /github\.ref == 'refs\/heads\/main'/, `${path}: must only run from main`);
  assert.match(source, /vars\.[A-Z0-9_]+_ENABLED == 'true'/, `${path}: explicit OWNER opt-in is required`);
}

console.log("Manual automation policy passed: OWNER dispatch only, no schedules or automatic PR reviews, no Worker Cron triggers, and backups require main plus explicit opt-in.");
