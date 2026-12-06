import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../src/", import.meta.url));
const files = [];
const eventStart = /\\bon[A-Z][A-Za-z0-9]*\\s*=\\s*\\{/g;
const emptyPatterns = [
  /\\bon[A-Z][A-Za-z0-9]*\\s*=\\s*\\{\\s*\\}/g,
  /\\bon[A-Z][A-Za-z0-9]*\\s*=\\s*\\{\\s*(?:undefined|null|false)\\s*\\}/g,
  /\\bon[A-Z][A-Za-z0-9]*\\s*=\\s*\\{\\s*(?:async\\s*)?\\([^)]*\\)\\s*=>\\s*\\{\\s*(?:\\/\\*[\\s\\S]*?\\*\\/\\s*)?(?:\\/\\/[^\\n]*\\n\\s*)*\\}\\s*\\}/g,
  /\\bon[A-Z][A-Za-z0-9]*\\s*=\\s*\\{\\s*(?:async\\s*)?function(?:\\s+[A-Za-z_$][\\w$]*)?\\s*\\([^)]*\\)\\s*\\{\\s*\\}\\s*\\}/g,
];
const nativeInteractive = new Set(["button", "a", "input", "select", "textarea", "summary"]);
const controls = [];
const handlers = [];
const errors = [];
const warnings = [];

async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) await collect(absolute);
    else if (/\\.(?:jsx|tsx)$/.test(entry.name)) files.push(absolute);
  }
}

await collect(root);
files.sort();

for (const absolute of files) {
  const source = await readFile(absolute, "utf8");
  const relative = path.relative(path.dirname(root), absolute).replaceAll(path.sep, "/");
  const lines = source.split("\\n");

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const eventMatches = [...line.matchAll(/\\bon([A-Z][A-Za-z0-9]*)\\s*=\\s*\\{/g)];
    for (const match of eventMatches) {
      handlers.push({ file: relative, line: index + 1, event: match[1] });
    }
  }

  for (const pattern of emptyPatterns) {
    pattern.lastIndex = 0;
    for (const match of source.matchAll(pattern)) {
      const before = source.slice(0, match.index);
      const line = before.split("\\n").length;
      errors.push({ file: relative, line, excerpt: match[0], reason: "handler vide ou non exécutable" });
    }
  }

  for (const match of source.matchAll(/<\\s*(button|a|input|select|textarea|summary)\\b/g)) {
    const before = source.slice(0, match.index);
    controls.push({ file: relative, line: before.split("\\n").length, tag: match[1] });
  }

  for (const match of source.matchAll(/<button\\b([\\s\\S]*?)>/g)) {
    const attrs = match[1];
    if (!/\\bonClick\\s*=/.test(attrs) && !/\\btype\\s*=\\s*["']submit["']/.test(attrs) &&
        !/\\bdisabled(?:\\s|=|$)/.test(attrs)) {
      warnings.push({ file: relative, line: source.slice(0, match.index).split("\\n").length,
        tag: "button", reason: "bouton sans onClick, sans type submit et non désactivé" });
    }
  }

  for (const match of source.matchAll(/<(div|span|section|li|p)\\b([^>]*)\\bonClick\\s*=\\s*\\{[\\s\\S]*?\\}([^>]*)>/g)) {
    const attrs = match[2] + match[3];
    if (!/\\brole\\s*=/.test(attrs) && !/\\btabIndex\\s*=/.test(attrs)) {
      warnings.push({ file: relative, line: source.slice(0, match.index).split("\\n").length,
        tag: match[1], reason: "élément cliquable non natif sans role/tabIndex explicite" });
    }
  }
}

const eventCounts = handlers.reduce((counts, item) => {
  counts[item.event] = (counts[item.event] || 0) + 1;
  return counts;
}, {});
const summary = {
  files_scanned: files.length,
  native_interactive_elements: controls.length,
  event_handlers: handlers.length,
  event_counts: eventCounts,
  empty_handlers: errors.length,
  review_warnings: warnings.length
};
console.log(JSON.stringify({ summary, errors, warnings }, null, 2));
assert.equal(errors.length, 0, "Empty or non-executable JSX event handlers were found");
console.log("UI interaction source inventory passed: no empty JSX event handlers found.");
