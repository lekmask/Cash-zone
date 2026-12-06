import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const scheduler = await readFile("supabase/functions/owner-agent-scheduler/index.ts", "utf8");
const ownerStudio = await readFile("src/OwnerStudio.jsx", "utf8");
const baseMigration = await readFile("supabase/migrations/20261130193635_005_owner_agent_tasks.sql", "utf8");
const alignmentMigration = await readFile("supabase/migrations/20261205200000_align_owner_task_categories.sql", "utf8");

function quotedValues(source, expression) {
  const match = source.match(expression);
  assert.ok(match, "expected category constraint/allowlist to exist");
  return [...match[1].matchAll(/["']([A-Z_]+)["']/g)].map(item => item[1]).sort();
}

test("scheduler categories are all accepted by the post-migration task constraint", () => {
  const schedulerCategories = quotedValues(scheduler, /const ALLOWED_CATEGORIES = new Set\(\[([\s\S]*?)\]\)/);
  const databaseCategories = quotedValues(alignmentMigration, /check \(category in \(([\s\S]*?)\)\)/);
  assert.deepEqual(databaseCategories, [...new Set(databaseCategories)].sort());
  for (const category of schedulerCategories) {
    assert.ok(databaseCategories.includes(category), `scheduler category rejected by database: ${category}`);
  }
});

test("category alignment preserves every category accepted by the original schema", () => {
  const originalCategories = quotedValues(baseMigration, /check \(category in \(([\s\S]*?)\)\)/);
  const alignedCategories = quotedValues(alignmentMigration, /check \(category in \(([\s\S]*?)\)\)/);
  for (const category of originalCategories) assert.ok(alignedCategories.includes(category), category);
});

test("OWNER UI categories are accepted by the scheduler", () => {
  const uiCategories = quotedValues(ownerStudio, /const CATEGORIES = \\[([\\s\\S]*?)\\]/);
  const schedulerCategories = quotedValues(scheduler, /const ALLOWED_CATEGORIES = new Set\\(\\[([\\s\\S]*?)\\]\\)/);
  for (const category of uiCategories) {
    assert.ok(schedulerCategories.includes(category), `OWNER UI category rejected by scheduler: ${category}`);
  }
});
