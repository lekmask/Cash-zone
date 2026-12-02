import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const app = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
const css = await readFile(new URL("../src/ux-polish.css", import.meta.url), "utf8");
const main = await readFile(new URL("../src/main.jsx", import.meta.url), "utf8");

const navBlock = app.match(/const PAGES = \[([\s\S]*?)\];/);
assert.ok(navBlock, "Primary navigation definition must exist");
const destinations = [...navBlock[1].matchAll(/label: "([^"]+)"/g)].map(match => match[1]);
assert.deepEqual(
  destinations,
  ["Accueil", "Missions", "Portefeuille", "Roue", "Plus"],
  "Primary navigation must stay limited to five predictable destinations"
);

for (const label of ["Gains", "Crypto", "Pronos", "Profil", "Clés & accès", "Espace OWNER"]) {
  assert.ok(app.includes(`"${label}"`), `Expected discoverable destination: ${label}`);
}
assert.ok(app.includes('label === "Plus" && !["Accueil", "Missions", "Portefeuille", "Roue", "Plus"].includes(activePage)'),
  "The Plus destination must remain highlighted while a secondary page is open");
assert.ok(app.includes('page === "Espace OWNER" && !isOwner'), "OWNER route must remain guarded");
assert.ok(app.includes('page === "Clés & accès" && !isOwner'), "Secret manager route must remain guarded");
assert.ok(app.includes('const emptyWallets = { FREE: 0, POKER: 0, REWARD: 0 }'), "Wallet ledgers must remain distinct");
assert.ok(css.includes(":focus-visible"), "Visible keyboard focus styles must exist");
assert.ok(css.includes("prefers-reduced-motion"), "Reduced-motion preference must be respected");
assert.ok(css.includes("env(safe-area-inset-bottom"), "iOS safe-area support must exist");


assert.ok(app.includes('noValidate onSubmit={handleAuth}'), "Auth form must show inline validation feedback on mobile");
assert.ok(app.includes('const getAuthRedirectUrl = () => {'), "Auth callbacks must return to the current app URL");
assert.ok(app.includes('redirectTo: getAuthRedirectUrl()'), "Recovery and social auth must use the current app URL");
assert.ok(app.includes('Le mot de passe doit contenir au moins 6 caractères.'), "Auth form must validate password length explicitly");
assert.ok(app.includes('if (!supabaseConfigured)'), "Auth must stop with a visible message when Supabase is not configured");
assert.ok(app.includes('setAuthBusy(true);') && app.includes('finally {\n      setAuthBusy(false);'), "Auth busy state must always be reset after a request");
assert.ok(app.includes('authMessage && <p className={`auth-message') && app.includes('role="status">{authMessage}</p>'), "Auth feedback must be announced to assistive technology");
assert.ok(app.includes('disabled={authBusy}'), "Auth submit controls must prevent duplicate submissions while busy");
assert.ok(main.includes('class AppErrorBoundary extends React.Component'), "A React error boundary must protect the application shell");
assert.ok(main.includes('window.location.reload()'), "The error boundary must offer a recovery action");

console.log("CASH ZONE UX smoke checks passed.");
