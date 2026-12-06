import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../src/", import.meta.url));
const files = [];
const emptyPatterns = [
  /\bon[A-Z][A-Za-z0-9]*\s*=\s*\{\s*\}/g,
  /\bon[A-Z][A-Za-z0-9]*\s*=\s*\{\s*(?:undefined|null|false)\s*\}/g,
  /\bon[A-Z][A-Za-z0-9]*\s*=\s*\{\s*(?:async\s*)?\([^)]*\)\s*=>\s*\{\s*\}\s*\}/g,
  /\bon[A-Z][A-Za-z0-9]*\s*=\s*\{\s*(?:async\s*)?\([^)]*\)\s*=>\s*(?:undefined|null|false)\s*\}/g,
  /\bon[A-Z][A-Za-z0-9]*\s*=\s*\{\s*(?:async\s*)?function(?:\s+[A-Za-z_$][\w$]*)?\s*\([^)]*\)\s*\{\s*\}\s*\}/g,
];
const controls = [];
const handlers = [];
const errors = [];
const warnings = [];

async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) await collect(absolute);
    else if (/\.(?:jsx|tsx)$/.test(entry.name)) files.push(absolute);
  }
}

function readJsxExpression(source, openingBrace) {
  let depth = 0;
  let quote = "";
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let i = openingBrace; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];
    if (lineComment) {
      if (ch === "\n") lineComment = false;
      continue;
    }
    if (blockComment) {
      if (ch === "*" && next === "/") { blockComment = false; i += 1; }
      continue;
    }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (ch === "\\") { escaped = true; continue; }
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === "/" && next === "/") { lineComment = true; i += 1; continue; }
    if (ch === "/" && next === "*") { blockComment = true; i += 1; continue; }
    if (ch === "'" || ch === '"' || ch.charCodeAt(0) === 96) { quote = ch; continue; }
    if (ch === "{") depth += 1;
    if (ch === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(openingBrace + 1, i).trim();
    }
  }
  return "";
}

function classifyAction(expression) {
  if (!expression) return "empty";
  if (expression.includes("=>")) return "inline_callback";
  if (/^\s*(?:async\s*)?function\b/.test(expression)) return "function_expression";
  if (/^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/.test(expression)) return "function_or_prop_reference";
  if (/\?|\&\&|\|\|/.test(expression)) return "conditional_expression";
  return "expression";
}

await collect(root);
files.sort();

for (const absolute of files) {
  const source = await readFile(absolute, "utf8");
  const relative = path.relative(path.dirname(root), absolute).replaceAll(path.sep, "/");

  for (const match of source.matchAll(/\bon([A-Z][A-Za-z0-9]*)\s*=\s*\{/g)) {
    const openingBrace = match.index + match[0].lastIndexOf("{");
    const expression = readJsxExpression(source, openingBrace);
    const line = source.slice(0, match.index).split("\n").length;
    handlers.push({
      file: relative,
      line,
      event: match[1],
      action_type: classifyAction(expression),
      action: expression.replace(/\s+/g, " ").slice(0, 180)
    });
  }

  for (const pattern of emptyPatterns) {
    pattern.lastIndex = 0;
    for (const match of source.matchAll(pattern)) {
      const line = source.slice(0, match.index).split("\n").length;
      errors.push({ file: relative, line, excerpt: match[0], reason: "handler vide ou non exécutable" });
    }
  }

  for (const match of source.matchAll(/<\s*(button|a|input|select|textarea|summary)\b/g)) {
    controls.push({ file: relative, line: source.slice(0, match.index).split("\n").length, tag: match[1] });
  }

  for (const match of source.matchAll(/<button\b([\s\S]*?)>/g)) {
    const attrs = match[1];
    const prefix = source.slice(0, match.index);
    const insideForm = prefix.lastIndexOf("<form") > prefix.lastIndexOf("</form>");
    if (!insideForm && !/\bonClick\s*=/.test(attrs) && !/\btype\s*=\s*["']submit["']/.test(attrs) &&
        !/\bdisabled(?:\s|=|$)/.test(attrs)) {
      warnings.push({ file: relative, line: prefix.split("\n").length,
        tag: "button", reason: "bouton sans onClick, sans type submit et non désactivé" });
    }
  }

  for (const match of source.matchAll(/<(div|span|section|li|p)\b([^>]*)\bonClick\s*=\s*\{[\s\S]*?\}([^>]*)>/g)) {
    const attrs = match[2] + match[3];
    if (!/\brole\s*=/.test(attrs) && !/\btabIndex\s*=/.test(attrs)) {
      warnings.push({ file: relative, line: source.slice(0, match.index).split("\n").length,
        tag: match[1], reason: "élément cliquable non natif sans role/tabIndex explicite" });
    }
  }
}

const eventCounts = handlers.reduce((counts, item) => {
  counts[item.event] = (counts[item.event] || 0) + 1;
  return counts;
}, {});
const actionCounts = handlers.reduce((counts, item) => {
  counts[item.action_type] = (counts[item.action_type] || 0) + 1;
  return counts;
}, {});
const summary = {
  files_scanned: files.length,
  native_interactive_elements: controls.length,
  event_handlers: handlers.length,
  event_counts: eventCounts,
  action_type_counts: actionCounts,
  empty_handlers: errors.length,
  review_warnings: warnings.length
};
console.log(JSON.stringify({ summary, handlers, errors, warnings }, null, 2));
assert.equal(errors.length, 0, "Empty or non-executable JSX event handlers were found");
console.log("UI interaction source inventory passed: no empty JSX event handlers found.");
