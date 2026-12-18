import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const workflow = await readFile(".github/workflows/supabase-offsite-backup.yml", "utf8");
const guide = await readFile("docs/operations/supabase-backups.md", "utf8");

for (const required of [
  'cron: "17 3 * * *"',
  "github.ref == 'refs/heads/main'",
  "vars.CZ_BACKUP_ENABLED == 'true'",
  "supabase@3.5.0 db dump",
  "--role-only",
  "--data-only",
  "age --recipient",
  "aws s3 cp",
  "R2_SECRET_ACCESS_KEY",
]) assert.ok(workflow.includes(required), `Backup workflow missing: ${required}`);

assert.ok(!/pull_request:/m.test(workflow), "Backup must never run on untrusted pull requests");
assert.ok(!/echo[^\\n]*(?:\\$CZ_BACKUP_DATABASE_URL|\\$\\{CZ_BACKUP_DATABASE_URL\\}|\\$R2_SECRET_ACCESS_KEY|\\$\\{R2_SECRET_ACCESS_KEY\\})|set -x/m.test(workflow), "Backup secret values must never be printed or traced");
assert.ok(workflow.includes('rm -f "$archive" roles.sql schema.sql data.sql manifest.txt'), "Plaintext dump files must be removed after encryption");
assert.ok(guide.includes("Storage"), "Restore guide must state Storage objects are separate");
assert.ok(guide.includes("0,01344 USD/heure"), "Guide must disclose Supabase branch hourly cost");
console.log("Encrypted off-site backup policy checks passed.");

const blompWorkflow = await readFile(".github/workflows/supabase-blomp-backup.yml", "utf8");
for (const required of [
  'cron: "47 3 * * *"',
  "github.ref == 'refs/heads/main'",
  "vars.BLOMP_BACKUP_ENABLED == 'true'",
  "age --recipient",
  "aws s3 cp",
  "BLOMP_BACKUP_SECRET_ACCESS_KEY",
  "BLOMP_S3_ENDPOINT",
  "force-path-style"
]) {
  if (required === "force-path-style") {
    assert.ok(blompWorkflow.includes("addressing_style path"), "Blomp backup must use path-style S3 addressing");
  } else {
    assert.ok(blompWorkflow.includes(required), `Blomp backup workflow missing: ${required}`);
  }
}
assert.ok(!/pull_request:/m.test(blompWorkflow), "Blomp backup must never run on untrusted pull requests");
assert.ok(!/echo[^\\n]*(?:\\$CZ_BACKUP_DATABASE_URL|\\$\\{CZ_BACKUP_DATABASE_URL\\}|\\$BLOMP_BACKUP_SECRET_ACCESS_KEY|\\$\\{BLOMP_BACKUP_SECRET_ACCESS_KEY\\})|set -x/m.test(blompWorkflow), "Blomp backup secrets must never be printed or traced");
assert.ok(blompWorkflow.includes('rm -f "$archive" roles.sql schema.sql data.sql manifest.txt'), "Plaintext Blomp backup dumps must be removed after encryption");
