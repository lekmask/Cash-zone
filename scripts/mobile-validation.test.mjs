import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

const [app, baseCss, polishCss, packageJson] = await Promise.all([
  read("../src/App.jsx"),
  read("../src/style.css"),
  read("../src/ux-polish.css"),
  read("../package.json")
]);

test("MOB-003: responsive breakpoints cover narrow iPhone portrait widths", () => {
  for (const width of [390, 760]) {
    const pattern = new RegExp(`@media\\s*\\(max-width:\\s*${width}px\\)`);
    assert.match(baseCss, pattern, `missing base CSS breakpoint at ${width}px`);
  }
  assert.match(baseCss, /@media\\s*\\(max-width:\\s*390px\\)/);
  assert.match(polishCss, /@media\\s*\\(max-width:\\s*390px\\)/);
  assert.match(baseCss, /@media\\s*\\(max-width:\\s*760px\\)/);
});

test("MOB-003: iOS and Telegram safe areas are accounted for", () => {
  assert.match(baseCss, /env\\(safe-area-inset-top/);
  assert.match(baseCss, /env\\(safe-area-inset-bottom/);
  assert.match(baseCss, /--tg-safe-area-inset-top/);
  assert.match(baseCss, /--tg-safe-area-inset-bottom/);
  assert.match(polishCss, /100dvh/);
});

test("MOB-003: reduced-motion and visible keyboard focus safeguards exist", async () => {
  assert.match(baseCss, /prefers-reduced-motion:\\s*reduce/);
  const polish = await read("../src/ux-polish.css");
  assert.match(polish, /prefers-reduced-motion:\\s*reduce/);
  assert.match(baseCss + polish, /:focus-visible/);
});

test("MOB-004: auth form prevents duplicate submissions and announces feedback", () => {
  assert.match(app, /noValidate onSubmit=\{handleAuth\}/);
  assert.match(app, /if \(!supabaseConfigured \|\| authBusy\)/);
  assert.match(app, /setAuthBusy\(true\)/);
  assert.match(app, /finally\s*\{[\\s\\S]*setAuthBusy\(false\)/);
  assert.match(app, /disabled=\{authBusy\}/);
  assert.match(app, /role="status">\{authMessage\}<\\/p>/);
});

test("MOB-004: session restore and sign-out are wired through Supabase Auth", () => {
  assert.match(app, /supabase\\.auth\\.getSession\\(\\)/);
  assert.match(app, /supabase\\.auth\\.signOut\\(\\)/);
  assert.match(app, /const signOut = async/);
});

test("MOB-004: test job remains offline from production credentials and endpoints", () => {
  const pkg = JSON.parse(packageJson);
  assert.equal(pkg.scripts.build, "vite build");
  assert.doesNotMatch(packageJson, /supabase:push|supabase:deploy/);
  assert.doesNotMatch(app, /process\\.env\\.SUPABASE_SERVICE_ROLE_KEY/);
});
