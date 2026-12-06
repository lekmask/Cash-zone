import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile("src/OwnerTwoRoadmaps.jsx", "utf8");

function countEntries(name) {
  const match = source.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`));
  assert.ok(match, `missing ${name} definition`);
  return [...match[1].matchAll(/^\\s*"[^"]+",?\\s*$/gm)].length;
}

test("the two roadmaps contain exactly 200 steps each", () => {
  assert.equal(countEntries("CHECKS"), 10);
  assert.equal(countEntries("P0_SCOPES"), 20);
  assert.equal(countEntries("BLOMP_SCOPES"), 20);
  assert.equal(countEntries("CHECKS") * countEntries("P0_SCOPES"), 200);
  assert.equal(countEntries("CHECKS") * countEntries("BLOMP_SCOPES"), 200);
});

test("each roadmap initially shows five steps and discloses the remaining 195", () => {
  assert.match(source, /steps\.slice\(0, 5\)/);
  assert.match(source, /steps\.slice\(5\)/);
  assert.match(source, /aria-expanded=\{expanded\}/);
  assert.match(source, /setExpanded\(value => !value\)/);
  assert.match(source, /Masquer les 195 autres étapes/);
  assert.match(source, /Afficher les 195 autres étapes/);
});
