import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const app = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
const css = await readFile(new URL("../src/ux-polish.css", import.meta.url), "utf8");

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

console.log("CASH ZONE UX smoke checks passed.");
