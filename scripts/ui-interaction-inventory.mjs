import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import * as ts from "typescript";

const root = fileURLToPath(new URL("../src/", import.meta.url));
const eventPattern = /^on[A-Z][A-Za-z0-9]*$/;
const nativeInteractive = new Set(["button", "a", "input", "select", "textarea", "summary"]);
const files = [];

async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) await collect(absolute);
    else if (/\.(?:jsx|tsx)$/.test(entry.name)) files.push(absolute);
  }
}

function attributeMap(node) {
  const result = new Map();
  for (const property of node.attributes.properties) {
    if (ts.isJsxAttribute(property) && ts.isIdentifier(property.name)) {
      result.set(property.name.text, property);
    }
  }
  return result;
}

function isEmptyHandler(expression) {
  if (!expression) return true;
  if (expression.kind === ts.SyntaxKind.NullKeyword ||
      expression.kind === ts.SyntaxKind.FalseKeyword) return true;
  if (ts.isIdentifier(expression) &&
      ["undefined", "null"].includes(expression.text)) return true;
  if ((ts.isArrowFunction(expression) || ts.isFunctionExpression(expression)) &&
      ts.isBlock(expression.body) && expression.body.statements.length === 0) return true;
  return false;
}

await collect(root);
files.sort();

const handlers = [];
const controls = [];
const errors = [];
const warnings = [];

for (const absolute of files) {
  const sourceText = await readFile(absolute, "utf8");
  const source = ts.createSourceFile(
    absolute,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    absolute.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.JSX
  );
  const relative = path.relative(path.dirname(root), absolute).replaceAll(path.sep, "/");

  function visit(node, insideForm = false) {
    const formContext = insideForm || (ts.isJsxElement(node) &&
      ts.isIdentifier(node.openingElement.tagName) &&
      node.openingElement.tagName.text.toLowerCase() === "form");

    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(source);
      const normalizedTag = tag.toLowerCase();
      const attrs = attributeMap(node);
      const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
      const eventAttrs = [...attrs.entries()].filter(([name]) => eventPattern.test(name));
      const hasClick = attrs.has("onClick") || attrs.has("onPointerUp") || attrs.has("onKeyDown");
      const native = nativeInteractive.has(normalizedTag);
      const hasRole = attrs.has("role");
      const hasTabIndex = attrs.has("tabIndex");
      const disabled = attrs.has("disabled");
      const type = attrs.get("type")?.initializer;
      const typeValue = type && ts.isStringLiteral(type) ? type.text.toLowerCase() : "";

      if (native || hasClick || normalizedTag === "form") {
        controls.push({ file: relative, line, tag, events: eventAttrs.map(([name]) => name) });
      }

      for (const [event, attribute] of eventAttrs) {
        const initializer = attribute.initializer;
        const expression = initializer && ts.isJsxExpression(initializer)
          ? initializer.expression
          : null;
        handlers.push({ file: relative, line, tag, event });
        if (!initializer || (ts.isJsxExpression(initializer) && isEmptyHandler(expression))) {
          errors.push({ file: relative, line, tag, event, reason: "handler vide ou absent" });
        } else if (initializer && !ts.isJsxExpression(initializer)) {
          errors.push({ file: relative, line, tag, event, reason: "valeur JSX non exécutable" });
        }
      }

      if (hasClick && !native && !hasRole && !hasTabIndex) {
        warnings.push({ file: relative, line, tag, reason: "élément cliquable non natif sans role/tabIndex explicite" });
      }

      if (normalizedTag === "button" && !eventAttrs.some(([name]) => name === "onClick") &&
          !disabled && typeValue !== "submit" && !(formContext && !typeValue)) {
        warnings.push({ file: relative, line, tag, reason: "bouton sans onClick, sans type submit et non désactivé" });
      }
    }

    ts.forEachChild(node, child => visit(child, formContext));
  }

  visit(source);
}

const summary = {
  files_scanned: files.length,
  interactive_elements: controls.length,
  event_handlers: handlers.length,
  event_counts: handlers.reduce((counts, item) => {
    counts[item.event] = (counts[item.event] || 0) + 1;
    return counts;
  }, {}),
  empty_handlers: errors.length,
  review_warnings: warnings.length
};

console.log(JSON.stringify({ summary, errors, warnings }, null, 2));
assert.equal(errors.length, 0, "Empty or non-executable JSX event handlers were found");
console.log("UI interaction inventory passed: no empty JSX event handlers found.");
