import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseForemanMessage, FOREMAN_FALLBACK_ACTIONS } from "../src/foreman-message.js";


const completeActions = parseForemanMessage("Réponse\n[[ACTION_2: Vérifier :: prompt 2]]\n[[ACTION_1: Continuer :: prompt 1]]");
assert.equal(completeActions.text, "Réponse", "Structured action markers must not appear in the rendered answer");
assert.deepEqual(completeActions.actions.map(action => action.number), [1, 2], "Actions must always be ordered and numbered 1 then 2");
assert.deepEqual(completeActions.actions.map(action => action.label), ["Continuer", "Vérifier"], "Out-of-order action markers must be normalized");

const partialActions = parseForemanMessage("Réponse\n[[ACTION_2: Vérifier :: prompt 2]]");
assert.equal(partialActions.actions.length, 2, "A response with one action marker must still expose exactly two actions");
assert.equal(partialActions.actions[0].label, FOREMAN_FALLBACK_ACTIONS[0].label, "A missing first action must receive its safe fallback");
assert.equal(partialActions.actions[1].label, "Vérifier", "A supplied second action must be preserved");

const duplicateActions = parseForemanMessage("[[ACTION_1: Premier :: prompt 1]]\n[[ACTION_1: Doublon :: prompt duplicate]]");
assert.equal(duplicateActions.actions.length, 2, "Duplicate markers must not reduce the action count");
assert.equal(duplicateActions.actions[0].label, "Premier", "The first valid action marker must be preserved");
assert.equal(duplicateActions.actions[1].label, FOREMAN_FALLBACK_ACTIONS[1].label, "A duplicated first marker must not replace the missing second action");

const [ai, aiCss, owner, ownerCss, app, main, governor] = await Promise.all([
  readFile(new URL("../src/AICommandCenter.jsx", import.meta.url), "utf8"),
  readFile(new URL("../src/ai-command-center.css", import.meta.url), "utf8"),
  readFile(new URL("../src/OwnerStudio.jsx", import.meta.url), "utf8"),
  readFile(new URL("../src/owner-studio.css", import.meta.url), "utf8"),
  readFile(new URL("../src/App.jsx", import.meta.url), "utf8"),
  readFile(new URL("../src/main.jsx", import.meta.url), "utf8"),
  readFile(new URL("../src/OwnerGovernorDashboard.jsx", import.meta.url), "utf8")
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

assert.match(ai, /import OwnerGovernorDashboard from "\.\/OwnerGovernorDashboard\.jsx"/, "AI console must mount the OWNER governor dashboard");
assert.match(ai, /VITE_OWNER_GOVERNOR_ENABLED === "true"/, "Governor dashboard must remain hidden until backend deployment and validation");
assert.match(ai, /ownerGovernorEnabled && <OwnerGovernorDashboard/, "Governor dashboard must be feature-gated");
assert.match(ai, /<OwnerGovernorDashboard supabase=\{supabase\} session=\{session\}/, "Governor dashboard must receive the authenticated OWNER session");
assert.match(governor, /functions\.invoke\("owner-agent-command"/, "Governor commands must pass through the server command gateway");
assert.match(governor, /action: "submit"/, "Governor must use the authenticated task submission contract");
assert.match(governor, /request_id: requestId/, "Governor submissions must carry an idempotency request ID");
assert.match(governor, /action: "status"/, "Task status must be read through the server gateway");
assert.match(governor, /action: "events"/, "Audit events must be read through the server gateway");
assert.match(governor, /action: "bridge_messages"/, "Legacy queued messages must be bridged only through the server gateway");
assert.match(governor, /Relier les anciens messages en attente/, "Legacy message reconciliation must require an explicit OWNER action");
assert.doesNotMatch(governor, /\.from\(["']owner_agent_(?:tasks|messages|task_events)["']\)/, "Governor UI must not access private orchestration tables directly");
assert.doesNotMatch(governor, /status:\s*["']COMPLETED["']|\.update\(/, "Governor UI must never mark tasks complete or update server state directly");
assert.match(governor, /session OWNER AAL2|session AAL2|AAL2/i, "Governor UI must communicate the AAL2 security requirement");
assert.match(governor, /Canal partagé iPhone SE \/ iPhone 13/, "Governor UI must identify the shared SE/13 command channel");
assert.match(governor, /owner-governor-device/, "Governor UI must let each phone identify its source device");
assert.match(governor, /task\.source_device/, "the task history must display the originating phone");
assert.match(governor, /source_device: sourceDeviceLabel/, "the selected phone label must be sent to the server event log");
assert.match(governor, /cash-zone-owner-device-label/, "the phone label may persist locally without storing credentials");
const foreman = await readFile(new URL("../supabase/functions/owner-control-agent/index.ts", import.meta.url), "utf8");
assert.match(foreman, /RÈGLE D’OR DES RÉPONSES/, "Foreman prompts must require the golden response rule");
assert.match(foreman, /PRÉDICTIONS/, "Foreman prompts must require explicit predictions");
assert.match(foreman, /ACTION_1[\s\S]*ACTION_2/, "Foreman prompts must require exactly two structured follow-up actions");
const foremanParser = await readFile(new URL("../src/foreman-message.js", import.meta.url), "utf8");
assert.match(owner, /import \{ parseForemanMessage \} from "\.\/foreman-message\.js"/, "OWNER chat must use the tested structured-action parser");
assert.match(foremanParser, /FOREMAN_FALLBACK_ACTIONS/, "Older messages without action markers must still expose two useful follow-ups");
assert.match(foremanParser, /actionsByNumber[\s\S]*\[1, 2\]\.map/, "The parser must normalize exactly action 1 and action 2");
assert.match(owner, /actions\.slice\(0,2\)\.map/, "OWNER chat must render at most two clickable follow-up actions");
assert.doesNotMatch(owner, /index===chat\.length-1/, "Every assistant message in the OWNER chat history must retain its two follow-up actions");
assert.doesNotMatch(owner, /item\.role===\"assistant\"&&!chatBusy/, "Historical follow-up actions must remain visible while the next response is loading");
assert.match(owner, /disabled=\{chatBusy\}/, "Visible follow-up actions must be disabled while the OWNER agent is busy");
assert.match(owner, /Quelle mission doit-on organiser\s*\?[\s\S]*?Continuer[\s\S]*?Appliquer la solution/, "The empty OWNER chat state must offer its two follow-up actions");
assert.doesNotMatch(owner, /Autre solution/, "The OWNER chat must not render a third follow-up action");
assert.match(ownerCss, /min-height:48px[\s\S]*@media\(max-width:620px\)/, "Follow-up actions must be touch-friendly on both iPhones");
assert.match(ownerCss, /nth-child\(2\)[\s\S]*color:#ffe49a/, "The second follow-up action must use the CASH ZONE gold contrast");
assert.match(ai, /RÈGLE D’OR · PRÉDICTIONS & ACTIONS/, "AI Command Center must expose the golden rule");
assert.match(ai, /onClick=\{\(\)=>setTab\("workflows"\)\}/, "Golden-rule automation action must navigate to workflows");
assert.match(ai, /onClick=\{\(\)=>setTab\("architecture"\)\}/, "Golden-rule architecture action must navigate to architecture");

console.log("OWNER UI smoke checks passed: route initialization, all AI sections, mobile navigation, identity and dashboard layout.");
