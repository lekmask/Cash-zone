const test = require("node:test");
const assert = require("node:assert/strict");
const { MARKER, summarize } = require("./pr-workflow-agent.cjs");

const pr = { number: 7, title: "Test", head: { ref: "work/test", sha: "abc123" }, base: { ref: "main" } };

test("detects migration, workflow, security and wallet review domains", () => {
  const body = summarize({ pr, files: ["supabase/migrations/001.sql", ".github/workflows/ci.yml", "supabase/functions/auth/index.ts", "src/wallet.ts"], checks: [] });
  assert.ok(body.includes("Base et migrations"));
  assert.ok(body.includes("Workflows, CI et livraison"));
  assert.ok(body.includes("Identité, AAL2"));
  assert.ok(body.includes("Portefeuille, paiements"));
  assert.ok(body.startsWith(MARKER));
});

test("does not treat skipped checks as passed", () => {
  const body = summarize({ pr, files: [], checks: [{ name: "Publish", status: "completed", conclusion: "skipped" }] });
  assert.ok(body.includes("skipped"));
  assert.ok(body.includes("À compléter"));
});

test("reports failures and pending checks", () => {
  const body = summarize({ pr, files: [], checks: [
    { name: "Build", status: "completed", conclusion: "failure" },
    { name: "Deno", status: "in_progress", conclusion: null }
  ] });
  assert.ok(body.includes("Échecs : 1"));
  assert.ok(body.includes("En attente : 1"));
  assert.ok(body.includes("Bloqué"));
});

test("never authorizes merge or deployment", () => {
  const body = summarize({ pr, files: ["src/App.jsx"], checks: [{ name: "Build", status: "completed", conclusion: "success" }] });
  assert.ok(body.includes("Aucun merge"));
  assert.ok(body.includes("revue humaine"));
});

const { readFileSync } = require("node:fs");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

test("trusted GitHub Actions workflow inline script is syntactically valid", () => {
  const workflow = readFileSync(".github/workflows/general-pr-workflow-agent.yml", "utf8");
  const lines = workflow.split(String.fromCharCode(10));
  const start = lines.findIndex(line => line.trim() === "script: |");
  assert.notEqual(start, -1, "workflow must define an inline script");
  const scriptLines = [];
  for (const line of lines.slice(start + 1)) {
    if (line.trim() && !line.startsWith("            ")) break;
    scriptLines.push(line.startsWith("            ") ? line.slice(12) : "");
  }
  assert.ok(scriptLines.length > 0, "workflow script must not be empty");
  assert.doesNotThrow(() => new AsyncFunction("github", "context", "core", "glob", "io", "exec", "require", scriptLines.join(String.fromCharCode(10))));
});

test("trusted workflow handles the pull_request_target event it subscribes to", () => {
  const workflow = readFileSync(".github/workflows/general-pr-workflow-agent.yml", "utf8");
  assert.match(workflow, /pull_request_target:/);
  assert.match(workflow, /event === "pull_request_target"/);
});
