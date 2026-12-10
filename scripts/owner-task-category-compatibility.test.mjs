import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const scheduler = await readFile("supabase/functions/owner-agent-scheduler/index.ts", "utf8");
const baseMigration = await readFile("supabase/migrations/20261130193635_005_owner_agent_tasks.sql", "utf8");
const alignmentMigration = await readFile("supabase/migrations/20261210060857_align_owner_task_categories_20261210.sql", "utf8");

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
