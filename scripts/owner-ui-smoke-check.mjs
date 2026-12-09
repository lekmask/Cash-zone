import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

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
assert.doesNotMatch(owner, /supabase\.(?:from|rpc|channel)\(/, "OWNER Studio must not access Supabase tables, RPCs or Realtime directly from the phone");
assert.match(owner, /action: "identity"/, "OWNER identity must be resolved through the server gateway");
assert.match(owner, /action: "chat_initialize"/, "Foreman chat initialization must use the server gateway");
assert.match(owner, /action: "chat_history"/, "Foreman chat history must use the server gateway");
assert.match(owner, /const refreshChat = useCallback\(async/, "Shared foreman chat must support an explicit server-backed refresh");
assert.match(owner, /onClick=\{refreshChat\}/, "The chat refresh control must invoke the server-backed history action");
assert.doesNotMatch(ai, /supabase\.from\(/, "AI Command Center must not read or write runtime settings directly from the phone");
assert.match(ai, /action: "runtime_settings_get"/, "Runtime settings must be read through the permission Edge Function");
assert.match(ai, /action: "runtime_settings_save"/, "Runtime settings must be saved through the permission Edge Function");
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
assert.match(governor, /action: "preview_bridge_messages"/, "Legacy queued messages must be previewed before any write");
assert.match(governor, /message_ids: messageIds/, "Only the previewed message IDs may be reconciled");
assert.match(governor, /window\.confirm/, "Legacy message reconciliation must require a second explicit OWNER confirmation");
assert.match(governor, /bridgeCandidates\.length === 0/, "The bridge action must remain disabled until a non-empty preview exists");
assert.match(governor, /Relier les anciens messages en attente/, "Legacy message reconciliation must require an explicit OWNER action");
assert.doesNotMatch(governor, /\.from\(["']owner_agent_(?:tasks|messages|task_events)["']\)/, "Governor UI must not access private orchestration tables directly");
assert.doesNotMatch(governor, /status:\s*["']COMPLETED["']|\.update\(/, "Governor UI must never mark tasks complete or update server state directly");
assert.match(governor, /session OWNER AAL2|session AAL2|AAL2/i, "Governor UI must communicate the AAL2 security requirement");
assert.match(governor, /Canal partagé iPhone SE \/ iPhone 13/, "Governor UI must identify the shared SE/13 command channel");
assert.match(governor, /owner-governor-device/, "Governor UI must let each phone identify its source device");
assert.match(governor, /task\.source_device/, "the task history must display the originating phone");
assert.match(governor, /source_device: sourceDeviceLabel/, "the selected phone label must be sent to the server event log");
assert.match(governor, /cash-zone-owner-device-label/, "the phone label may persist locally without storing credentials");

console.log("OWNER UI smoke checks passed: route initialization, all AI sections, mobile navigation, identity and dashboard layout.");
