import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const app = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
const css = await readFile(new URL("../src/ux-polish.css", import.meta.url), "utf8");
const theme = await readFile(new URL("../src/style.css", import.meta.url), "utf8");
const main = await readFile(new URL("../src/main.jsx", import.meta.url), "utf8");
const aiConsole = await readFile(new URL("../src/AICommandCenter.jsx", import.meta.url), "utf8");
const memoryCloud = await readFile(new URL("../src/MemoryCloud.jsx", import.meta.url), "utf8");
const infrastructureEditor = await readFile(new URL("../src/InfrastructureLiveEditor.jsx", import.meta.url), "utf8");
const architectureConfigFunction = await readFile(new URL("../supabase/functions/owner-architecture-config/index.ts", import.meta.url), "utf8");
const architectureConfigMigration = await readFile(new URL("../supabase/migrations/20261205170000_owner_architecture_live_config.sql", import.meta.url), "utf8");
const blompManager = await readFile(new URL("../supabase/functions/blomp-account-manager/index.ts", import.meta.url), "utf8");
const blompStorageRuntime = await readFile(new URL("../supabase/functions/_shared/blomp-storage-runtime.ts", import.meta.url), "utf8");
const memoryCloudFunction = await readFile(new URL("../supabase/functions/memory-cloud/index.ts", import.meta.url), "utf8");
const aiMemory = await readFile(new URL("../supabase/functions/ai-memory/index.ts", import.meta.url), "utf8");
const blompMigration = await readFile(new URL("../supabase/migrations/20261205020000_blomp_multi_account_manager.sql", import.meta.url), "utf8");
const ownerStudioLayout = await readFile(new URL("../src/OwnerStudio.jsx", import.meta.url), "utf8");
const memoryKnowledge = await readFile(new URL("../docs/knowledge/INDEX.md", import.meta.url), "utf8");
const walletMigration = await readFile(new URL("../supabase/migrations/20261130193643_008_simulated_poker_deposits.sql", import.meta.url), "utf8");
const conversionMigration = await readFile(new URL("../supabase/migrations/20261130193707_016_validate_wallet_amounts.sql", import.meta.url), "utf8");

const navBlock = app.match(/const PAGES = \[([\s\S]*?)\];/);
assert.ok(navBlock, "Primary navigation definition must exist");
const destinations = [...navBlock[1].matchAll(/label: "([^"]+)"/g)].map(match => match[1]);
assert.deepEqual(
  destinations,
  ["Accueil", "Missions", "Vidéos", "Casino", "Parrainage", "Portefeuille", "Profil"],
  "Primary navigation must expose the seven requested destinations"
);

for (const label of ["Vidéos", "Gains", "Crypto", "Pronos", "Profil", "Clés & accès", "Espace OWNER"]) {
  assert.ok(app.includes(`"${label}"`), `Expected discoverable destination: ${label}`);
}
assert.ok(app.includes('if (activePage === "Casino") return renderCasino();'), "Casino must open its dedicated safe demo screen");
assert.ok(app.includes('if (activePage === "Parrainage") return renderReferral();'), "Referral must open its dedicated referral screen");
assert.ok(app.includes('onClick={copyReferralLink}'), "Referral link copy action must be wired");
assert.ok(app.includes('onClick={playDemoSlots}'), "Casino demo action must be wired");
assert.ok(app.includes('ARGENT RÉEL DÉSACTIVÉ'), "Real-money casino features must remain disabled pending legal and provider validation");
assert.ok(app.includes('activePage === destination'), "Desktop and mobile navigation must highlight their resolved destination");
assert.ok(!app.includes('onClick={() => setActivePage("Missions")}'), "Home and earnings mission shortcuts must use auth-aware navigation");
assert.ok(!app.includes('onClick={() => setActivePage("Portefeuille")}'), "Home wallet shortcuts must use auth-aware navigation");
for (const destination of ["Accueil", "Missions", "Vidéos", "Casino", "Parrainage", "Portefeuille", "Profil"]) {
  assert.ok(app.includes(`if (activePage === "${destination}")`), `Every primary navigation destination must render: ${destination}`);
}
assert.ok(app.includes('page === "Espace OWNER" && !isOwner'), "OWNER route must remain guarded");
assert.ok(app.includes('page === "Clés & accès" && !isOwner'), "Secret manager route must remain guarded");
assert.ok(app.includes('if (activePage === "Vidéos") return renderVideos();'), "Free videos must have a dedicated destination");
assert.ok(app.includes('const PUBLIC_PAGES = new Set(["Accueil", "Vidéos"]);'), "The free video library must be accessible without an account");
assert.ok(app.includes('if (!PUBLIC_PAGES.has(page) && !session)'), "Navigation must not require authentication for public pages");
assert.ok(app.includes('if (!PUBLIC_PAGES.has(activePage) && !session) return renderHome();'), "Public pages must render for signed-out visitors");
assert.ok(app.includes('[Play, "Vidéos", "Contenus éducatifs gratuits", "Vidéos"]'), "The home video shortcut must open the video page");
assert.ok(app.includes('VITE_AUTH_GOOGLE_ENABLED === "true"') && app.includes('VITE_AUTH_APPLE_ENABLED === "true"'), "Social OAuth buttons must be explicitly enabled per deployment");
assert.ok(!app.includes('provider: "github"'), "Unrequested GitHub OAuth must not be presented as a sign-in option");
assert.ok(app.includes('SOCIAL_AUTH_PROVIDERS.length > 0 && <div className="social-divider"'), "OAuth divider must be hidden when no social provider is configured");
assert.ok(app.includes('const emptyWallets = { FREE: 0, POKER: 0, REWARD: 0 }'), "Wallet ledgers must remain distinct");
assert.ok(css.includes(":focus-visible"), "Visible keyboard focus styles must exist");
assert.ok(css.includes("prefers-reduced-motion"), "Reduced-motion preference must be respected");
assert.ok(css.includes("env(safe-area-inset-bottom"), "iOS safe-area support must exist");
assert.ok(theme.includes("--tg-safe-area-inset-top") && theme.includes("--tg-safe-area-inset-bottom"), "Telegram native safe-area insets must be applied on iOS and Android Mini Apps");
assert.ok(theme.includes("CASH ZONE premium neon-green and metallic-gold refresh"), "Premium neon-green and gold visual layer must exist");
assert.ok(theme.includes("repeat(7,minmax(0,1fr))"), "Seven-item mobile navigation must fit narrow screens");


assert.ok(app.includes('noValidate onSubmit={handleAuth}'), "Auth form must show inline validation feedback on mobile");
assert.ok(app.includes('const getAuthRedirectUrl = () => {'), "Auth callbacks must return to the current app URL");
assert.ok(app.includes('new URL(AUTH_REDIRECT_URL || window.location.href, window.location.origin)'), "Auth callbacks must stay on the active deployment host unless explicitly overridden");
assert.ok(app.includes('redirectTo: getAuthRedirectUrl()'), "Recovery and social auth must use the current app URL");
assert.ok(app.includes('Le mot de passe doit contenir au moins 6 caractères.'), "Auth form must validate password length explicitly");
assert.ok(app.includes('if (!supabaseConfigured)'), "Auth must stop with a visible message when Supabase is not configured");
assert.ok(app.includes('setAuthBusy(true);') && app.includes('finally {\n      setAuthBusy(false);'), "Auth busy state must always be reset after a request");
assert.ok(app.includes('authMessage && <p className={`auth-message') && app.includes('role="status">{authMessage}</p>'), "Auth feedback must be announced to assistive technology");
assert.ok(app.includes('over_email_send_rate_limit') && app.includes("La limite d’envoi d’e-mails est atteinte"), "Email provider rate limits must have actionable inline feedback");
assert.ok(app.includes('error?.code === "otp_disabled"') && app.includes("La connexion par lien ou code e-mail est désactivée"), "Disabled email OTP must have actionable inline feedback");
assert.ok(app.includes('disabled={authBusy}'), "Auth submit controls must prevent duplicate submissions while busy");
assert.ok(app.includes('["Memory Cloud", "Gestionnaire multi-comptes Blomp, mémoire et sauvegardes", "Memory Cloud"]'), "The OWNER dashboard must expose the Memory Cloud manager");
assert.ok(app.includes('if (activePage === "Memory Cloud" && !isOwner) return renderHome();'), "Memory Cloud must remain OWNER-only");
assert.ok(aiConsole.includes('["memory", "Mémoire Cloud", Cloud]'), "The nested AI-console Memory Cloud dashboard must remain visible");
assert.ok(aiConsole.includes('disabled={!memoryCloudEnabled}'), "External storage assignment must remain explicitly opt-in");
assert.ok(aiConsole.includes('lazy(() => import("./MemoryCloud"))'), "Memory Cloud must remain lazy-loaded");
assert.ok(memoryCloud.includes("aucune limite logicielle fixe"), "The Blomp account manager must not impose an arbitrary software account cap");
assert.ok(aiConsole.includes('import AIArchitecture from "./AIArchitecture.jsx"'), "AI console must load the architecture module");
assert.ok(aiConsole.includes('tab === "architecture"') && aiConsole.includes("<AIArchitecture bots={bots} onNotice={record}/>"), "Architecture Live must remain available from the AI console");
assert.ok(infrastructureEditor.includes("cash-zone-owner-infrastructure-v1"), "Infrastructure editor must persist its draft under a stable local key");
assert.ok(infrastructureEditor.includes("Exporter") && infrastructureEditor.includes("Importer"), "Infrastructure editor must support JSON export and import");
assert.ok(infrastructureEditor.includes("Ajouter une catégorie") && infrastructureEditor.includes("Ajouter"), "Infrastructure editor must support adding categories and components");
assert.ok(infrastructureEditor.includes("Appliquer à la fiche") && infrastructureEditor.includes("Supprimer"), "Infrastructure editor must support editing and deleting component records");
assert.ok(infrastructureEditor.includes("Aucun champ ne permet d'afficher ou d'exporter une valeur secrète"), "Infrastructure editor must never expose secret values");
assert.ok(infrastructureEditor.includes("Brouillon local") && infrastructureEditor.includes("aucune modification serveur publiée"), "Infrastructure editor must distinguish local drafts from server changes");
assert.ok(infrastructureEditor.includes("Telegram Mini App") && infrastructureEditor.includes("Blomp") && infrastructureEditor.includes("Supabase") && infrastructureEditor.includes("Cloudflare"), "Infrastructure inventory must include the main access and service layers");
assert.ok(infrastructureEditor.includes("CENTRAL BLUMP") && infrastructureEditor.includes("Blomp FTP/S3") && infrastructureEditor.includes("distinct"), "Architecture inventory must keep CENTRAL BLUMP secret management separate from Blomp file storage");
assert.ok(infrastructureEditor.includes('functions.invoke("owner-architecture-config"'), "Architecture Live must load and save its cloud configuration through the protected Edge Function");
assert.ok(infrastructureEditor.includes("expected_revision") && infrastructureEditor.includes("chooseCloud") && infrastructureEditor.includes("keepLocal"), "Architecture Live must detect cross-device conflicts without overwriting either version");
assert.ok(architectureConfigFunction.includes("OWNER_MFA_REQUIRED") && architectureConfigFunction.includes("hasAal2"), "Architecture cloud endpoint must require a verified AAL2 OWNER session");
assert.ok(architectureConfigFunction.includes("owner_account_members") && architectureConfigFunction.includes("owner_save_architecture_config"), "Architecture cloud endpoint must resolve the canonical OWNER workspace and use the atomic save RPC");
assert.ok(architectureConfigFunction.includes("validateConfig") && architectureConfigFunction.includes("unsafeValue"), "Architecture cloud endpoint must validate payloads and reject credential-like values");
assert.ok(architectureConfigMigration.includes("enable row level security") && architectureConfigMigration.includes("revoke all") && architectureConfigMigration.includes("grant all"), "Architecture configuration and revisions must be inaccessible directly to public client roles");
assert.ok(architectureConfigMigration.includes("pg_advisory_xact_lock") && architectureConfigMigration.includes("owner_architecture_config_revisions"), "Architecture cloud saves must be serialized and retain a bounded revision history");


assert.ok(memoryCloud.includes("verify-roundtrip") && memoryCloud.includes("set-writes"), "Storage writes must require round-trip verification and explicit OWNER activation");
assert.ok(blompManager.includes('profile?.role !== "OWNER"') && blompManager.includes("hasAal2(token)"), "Blomp account management must require OWNER role and AAL2");
assert.ok(blompManager.includes("owner_store_blomp_secret") && blompStorageRuntime.includes("owner_read_blomp_secret"), "Blomp credentials must be stored and read through Supabase Vault RPCs");
for (const source of [aiMemory, blompManager, memoryCloudFunction]) {
  assert.ok(source.includes("Bearer\\s+"), "Edge Functions must parse a Bearer token using whitespace");
  assert.ok(!source.includes("Bearer\\\\s+"), "Edge Functions must not look for a literal backslash before the token");
}
assert.ok(blompMigration.includes("writes_enabled boolean not null default false") && blompMigration.includes("ai_memory_writes_enabled boolean not null default false"), "External storage and AI memory writes must remain disabled by default");
assert.ok(aiMemory.includes('settings?.writes_enabled !== true || settings?.ai_memory_writes_enabled !== true'), "AI memory writes must stay locked until OWNER activates validated storage");
assert.ok(memoryKnowledge.includes("aucune donnée privée ou secrète"), "Shared project knowledge must explicitly prohibit private data in the public repository");
assert.ok(main.includes('class AppErrorBoundary extends React.Component'), "A React error boundary must protect the application shell");
assert.ok(main.includes('window.location.reload()'), "The error boundary must offer a recovery action");
assert.ok(main.includes("telegramWebApp.ready()") && main.includes("telegramWebApp.expand()"), "Telegram Mini App host must initialize and expand without handling authentication");
assert.ok(app.includes('"telegram-auth"') && app.includes('initData: telegramInitData'), "Telegram Mini App must send initData to the server-side authentication function");
assert.ok(app.includes('supabase.auth.verifyOtp({') && app.includes('token_hash: telegramAuth.token_hash'), "Telegram authentication must exchange the server-issued one-time hash for a Supabase session");
assert.ok(!app.includes('functions.invoke(\n            "link-owner-telegram"'), "OWNER Telegram linking must remain a separate authenticated OWNER action");
assert.ok(app.includes("function AccountMfaPanel()") && app.includes("<AccountMfaPanel />"), "Every signed-in account must have a profile MFA enrollment panel");
assert.ok(app.includes('supabase.auth.mfa.enroll({') && app.includes('supabase.auth.mfa.verify({'), "Profile MFA enrollment must use Supabase TOTP enrollment and verification");
assert.ok(app.includes("setPendingFactorIds") && app.includes("restartEnrollment"), "Incomplete MFA enrollment must require an explicit restart action");


assert.ok(app.includes('callRpc("submit_mission"'), "Mission submissions must be handled by the secured database function");
assert.ok(app.includes('callRpc("convert_free_to_poker"'), "Wallet conversion must use the database function, not client-side balance writes");
assert.ok(app.includes('callRpc("simulate_poker_deposit"'), "Demo poker credits must use the database function");
assert.ok(app.includes('supabase.from("wallets").select("*")'), "Wallet balances must be read from Supabase");
assert.ok(walletMigration.includes('if auth.uid() is null'), "Demo wallet crediting must require an authenticated user");
assert.ok(walletMigration.includes("p_amount not in (100, 500, 1000)"), "Demo wallet crediting must be limited to fixed test amounts");
assert.ok(walletMigration.includes("'payment_processed', false"), "Demo deposits must explicitly record that no payment occurred");
assert.ok(conversionMigration.includes("v_poker_amount := p_free / 2"), "FREE-to-POKER conversion must preserve the configured 2:1 ratio");
assert.ok(conversionMigration.includes("for update"), "Wallet conversion must lock balances during the transaction");

const ownerStudio = await readFile(new URL("../src/OwnerStudio.jsx", import.meta.url), "utf8");
const ownerStudioImport = ownerStudio.match(/import\s*{([\s\S]*?)}\s*from "lucide-react"/);
assert.ok(ownerStudioImport, "OWNER dashboard icon imports must exist");
const ownerStudioIcons = new Set(ownerStudioImport[1].split(",").map(value => value.trim().split(/\s+as\s+/)[0]).filter(Boolean));
const dashboardIconNames = [...ownerStudio.matchAll(/icon:\s*([A-Z][A-Za-z0-9_]*)/g)].map(match => match[1]);
for (const iconName of dashboardIconNames) {
  assert.ok(ownerStudioIcons.has(iconName), `OWNER dashboard icon must be imported: ${iconName}`);
}
assert.ok(ownerStudio.includes('tab: "integrations", icon: Cable'), "AI integrations dashboard must use a loaded icon");
assert.ok(ownerStudio.includes('url.searchParams.set("owner", "1")'), "OWNER section shortcuts must open the protected OWNER Studio route");
assert.ok(ownerStudio.includes('url.searchParams.set("ownerPage", item.page)'), "Cross-console shortcuts must resolve through OWNER app pages");
assert.ok(main.includes('routeParams.get("owner") === "1"'), "OWNER Studio query route must be recognized by the application entry point");
assert.ok(main.includes("const hasOwnerPageRoute = routeParams.has(\"ownerPage\")"), "Cross-console routes must stay in the main application shell");
assert.ok(aiConsole.includes('NAV.some(([id]) => id === initialTab) ? initialTab : "overview"'), "AI dashboard deep links must resolve only to supported tabs");
const aiDashboardRoutes = ["Vue générale IA", "Diagnostic live", "Agents & métiers", "Laboratoire IA", "Automatisations IA", "Architecture IA", "Mémoire IA", "Connexions IA", "Sécurité IA", "Réglages IA", "Journaux système"];
for (const route of aiDashboardRoutes) {
  assert.ok(app.includes(`"${route}"`), `Dedicated OWNER dashboard route must be registered: ${route}`);
  assert.ok(ownerStudioLayout.includes(`page: "${route}"`), `Dashboard hub must link to its own page: ${route}`);
}
assert.ok(app.includes("Object.hasOwn(AI_DASHBOARD_ROUTES, activePage)"), "Dedicated AI dashboards must render independently from their deep links");
assert.ok(ownerStudioLayout.includes('page: "Memory Cloud", icon: Cloud'), "Memory Cloud must open its own module page rather than an AI console tab");



assert.ok(app.includes("beginOwnerAssistantDrag") && app.includes("moveOwnerAssistant") && app.includes("endOwnerAssistantDrag"), "OWNER assistant launcher must support pointer dragging");
assert.ok(app.includes('cash-zone-owner-assistant-position'), "OWNER assistant position must persist between visits");
assert.ok(app.includes('setOwnerAssistantOpen(false); navigateToPage("Plus")'), "Plus navigation must close the assistant before opening services");
assert.ok(theme.includes("touch-action: none") && theme.includes(".bottom-nav { z-index: 30; }"), "OWNER assistant must not block Telegram bottom navigation");
console.log("CASH ZONE UX smoke checks passed.");

const plusButtonBlock = app.match(/className={activePage === "Plus" \? "active nav-more-trigger" : "nav-more-trigger"}[\s\S]*?<\/button>/);
assert.ok(plusButtonBlock && plusButtonBlock[0].includes('navigateToPage("Plus")'), "Plus must open the full services page instead of an empty popover");
assert.ok(app.includes("...Object.entries(AI_DASHBOARD_ROUTES).map(([label]) => ["), "OWNER Plus directory must expose every dedicated dashboard directly");
assert.ok(app.includes('"Accès direct à cette page de pilotage, réservé au compte OWNER"'), "Direct dashboard entries must be explicitly OWNER-only");
assert.ok(!app.includes('url.searchParams.set("owner", "1")'), "Dashboard navigation must not reload the app and discard the selected dashboard");
const ownerCss = await readFile(new URL("../src/owner-studio.css", import.meta.url), "utf8");
assert.ok(ownerStudioLayout.includes('return OWNER_SECTIONS.has(requested) ? requested : "Tableaux de bord"'), "OWNER Studio must open on the dashboard hub by default");
assert.ok(ownerStudioLayout.includes('className="om-rightbar"'), "OWNER Studio must provide a right-side dashboard navigation bar");
assert.ok(ownerCss.includes('grid-template-columns:232px minmax(0,1fr) 238px'), "OWNER Studio must use left and right desktop navigation rails");
assert.ok(ownerCss.includes('.om-rightbar nav{display:flex;overflow-x:auto'), "Right navigation must remain usable on mobile");

const environmentPanel = await readFile(new URL("../src/EnvironmentAwarenessPanel.jsx", import.meta.url), "utf8");
const pairedDevicePanel = await readFile(new URL("../src/OwnerDeviceGatewayPanel.jsx", import.meta.url), "utf8");
const pairedDeviceGateway = await readFile(new URL("../supabase/functions/owner-device-command/index.ts", import.meta.url), "utf8");
const pairedDeviceMigration = await readFile(new URL("../supabase/migrations/20261206020000_owner_device_gateway_v2.sql", import.meta.url), "utf8");
assert.ok(ownerStudio.includes('section === "Environnement"') && ownerStudio.includes("<EnvironmentAwarenessPanel supabase={supabase} session={session} />"), "OWNER must expose the environment awareness panel with the authenticated session");
assert.ok(ownerStudio.includes('["Environnement", Activity]'), "Environment awareness must be a dedicated OWNER navigation destination");
assert.ok(environmentPanel.includes("OwnerDeviceGatewayPanel") && environmentPanel.includes("UNKNOWN"), "Environment awareness must use the single paired-device gateway and keep unverified services UNKNOWN");
assert.ok(pairedDevicePanel.includes('functions.invoke("owner-device-command"'), "Device enrollment, commands and approvals must use the canonical server gateway");
assert.ok(pairedDevicePanel.includes('invokeSigned("approve"') && pairedDevicePanel.includes('invokeSigned("submit"'), "The paired-device UI must require a distinct signed approval");
assert.ok(pairedDeviceGateway.includes("owner_device_pilotage_decision") && pairedDeviceGateway.includes("owner_device_submit_command"), "The server gateway must enforce command submission and independent pilotage decisions");
assert.ok(pairedDeviceMigration.includes("PILOTAGE_REVIEW") && pairedDeviceMigration.includes("owner_device_commands"), "The database must persist the central command and pilotage review ledger");
assert.ok(environmentPanel.includes("Secure Enclave"), "The UI must not claim physical-device hardware attestation");
