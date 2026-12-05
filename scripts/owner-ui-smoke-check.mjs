import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [ai, aiCss, owner, ownerCss, app, main] = await Promise.all([
  readFile(new URL("../src/AICommandCenter.jsx", import.meta.url), "utf8"),
  readFile(new URL("../src/ai-command-center.css", import.meta.url), "utf8"),
  readFile(new URL("../src/OwnerStudio.jsx", import.meta.url), "utf8"),
  readFile(new URL("../src/owner-studio.css", import.meta.url), "utf8"),
  readFile(new URL("../src/App.jsx", import.meta.url), "utf8"),
  readFile(new URL("../src/main.jsx", import.meta.url), "utf8")
]);

assert.match(ai, /function AICommandCenter\(\{[^}]*initialTab\s*=\s*"overview"/, "AI Command Center must define its initialTab prop");
assert.match(ai, /\[initialTab\]\);/, "AI Command Center must react when the selected OWNER route changes");
assert.match(ai, /className="ai-mobile-nav"/, "AI Command Center must expose a compact mobile section picker");
assert.equal((ai.match(/\[\s*"(?:overview|operations|bots|studio|workflows|architecture|ai-memory|memory|integrations|security|settings|logs)"/g) || []).length >= 10, true, "AI tool sections must remain available");
assert.match(aiCss, /\.ai-mobile-nav[\s\S]*@media\s*\(max-width:\s*980px\)/, "AI mobile navigation styles must exist");
assert.match(owner, /className="om-mobile-section-picker"/, "OWNER Studio must expose mobile section navigation");
assert.match(owner, /OWNER_SECTIONS\.has\(requested\) \? requested : "Tableaux de bord"/, "OWNER Studio must open on the overview when no section is requested");
assert.doesNotMatch(owner, /<b>Lek<\/b>|<b>Jenny Wap<\/b>/, "OWNER identity must come from the authenticated session, not hardcoded account labels");
assert.match(ownerCss, /\.om-mobile-section-picker[\s\S]*@media \(max-width: 760px\)/, "OWNER Studio must have touch-first mobile styles");
assert.match(ownerCss, /\.om-rightbar \{ display:none !important; \}/, "Duplicate dashboard sidebar must not consume the mobile viewport");
assert.match(app, /<AICommandCenter[^>]*initialTab=\{initialTab\}/, "App routes must pass the selected OWNER tab");
assert.match(main, /routeParams\.get\("owner"\) === "1"/, "The OWNER Studio route must remain available");
console.log("OWNER UI smoke checks passed: route initialization, all AI sections, mobile navigation, identity and dashboard layout.");
