import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const baseline = JSON.parse(await readFile("supabase/migrations/remote-history.json", "utf8"));
const workflow = await readFile(".github/workflows/deploy-pages.yml", "utf8");
const configText = await readFile("supabase/config.jsonc", "utf8");

const baselineRef = baseline.project_ref;
assert.match(
  baselineRef ?? "",
  /^[a-z0-9]{20}$/,
  "remote-history.json must contain a valid 20-character Supabase project ref",
);

const configuredUrls = [...workflow.matchAll(/^\s*VITE_SUPABASE_URL:\s*(https:\/\/[a-z0-9-]+\.supabase\.co)\s*$/gm)]
  .map((match) => new URL(match[1]));

assert.ok(
  configuredUrls.length >= 2,
  "deploy-pages.yml must pin the Supabase URL for both validation and production build",
);

for (const url of configuredUrls) {
  const workflowRef = url.hostname.split(".")[0];
  assert.equal(
    workflowRef,
    baselineRef,
    `Supabase project mismatch: deploy-pages.yml targets ${workflowRef}, but remote-history.json records ${baselineRef}`,
  );
}

const normalizedConfig = configText
  .replace(/^\s*\/\/.*$/gm, "")
  .replace(/,\s*([}\]])/g, "$1");
const config = JSON.parse(normalizedConfig);

assert.equal(
  config.project_id,
  "cash-zone",
  "supabase/config.jsonc project_id must remain cash-zone",
);

console.log(
  `Supabase project identity verified: ${baselineRef} (cash-zone); ${configuredUrls.length} deployment URL declarations match.`,
);
