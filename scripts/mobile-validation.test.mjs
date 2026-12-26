import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

const [app, baseCss, polishCss, packageJson, workflow] = await Promise.all([
  read("../src/App.jsx"),
  read("../src/style.css"),
  read("../src/ux-polish.css"),
  read("../package.json"),
  read("../.github/workflows/mobile-validation.yml")
]);

test("MOB-003: responsive breakpoints cover narrow iPhone portrait widths", () => {
  assert.ok(baseCss.includes("@media (max-width: 390px)") || baseCss.includes("@media(max-width:390px)"));
  assert.ok(polishCss.includes("@media (max-width: 390px)") || polishCss.includes("@media(max-width:390px)"));
  assert.ok(baseCss.includes("@media (max-width: 760px)") || baseCss.includes("@media(max-width:760px)"));
});

test("MOB-003: iOS and Telegram safe areas are accounted for", () => {
  for (const token of ["env(safe-area-inset-top", "env(safe-area-inset-bottom", "--tg-safe-area-inset-top", "--tg-safe-area-inset-bottom"]) {
    assert.ok(baseCss.includes(token), `missing safe-area token: ${token}`);
  }
  assert.ok(polishCss.includes("100dvh"), "dynamic viewport height support must exist");
});

test("MOB-003: reduced-motion and visible keyboard focus safeguards exist", () => {
  assert.ok(baseCss.includes("prefers-reduced-motion: reduce"));
  assert.ok(polishCss.includes("prefers-reduced-motion: reduce"));
  assert.ok(baseCss.includes(":focus-visible") || polishCss.includes(":focus-visible"));
});

test("MOB-004: auth form prevents duplicate submissions and announces feedback", () => {
  for (const token of [
    "noValidate onSubmit={handleAuth}",
    "if (!supabaseConfigured || authBusy)",
    "setAuthBusy(true)",
    "setAuthBusy(false)",
    "disabled={authBusy}",
    'role="status">{authMessage}</p>'
  ]) assert.ok(app.includes(token), `missing Auth safeguard: ${token}`);
  assert.ok(app.includes("finally {"), "Auth busy state must be reset in a finally block");
});

test("MOB-004: session restore and sign-out are wired through Supabase Auth", () => {
  assert.ok(app.includes("supabase.auth.getSession()"));
  assert.ok(app.includes("supabase.auth.signOut()"));
  assert.ok(app.includes("const signOut = async"));
});

test("MOB-004: workflow has no production Auth credentials or mutation commands", () => {
  for (const forbidden of ["VITE_SUPABASE_URL:", "VITE_SUPABASE_PUBLISHABLE_KEY:", "SUPABASE_SERVICE_ROLE_KEY", "supabase db push", "supabase functions deploy"]) {
    assert.ok(!workflow.includes(forbidden), `workflow must not contain: ${forbidden}`);
  }
  const pkg = JSON.parse(packageJson);
  assert.equal(pkg.scripts.build, "vite build");
  assert.ok(!workflow.includes("supabase:push"));
  assert.ok(!workflow.includes("supabase:deploy"));
});
