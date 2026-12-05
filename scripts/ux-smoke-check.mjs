import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const app = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
const css = await readFile(new URL("../src/ux-polish.css", import.meta.url), "utf8");
const theme = await readFile(new URL("../src/style.css", import.meta.url), "utf8");
const main = await readFile(new URL("../src/main.jsx", import.meta.url), "utf8");
const aiConsole = await readFile(new URL("../src/AICommandCenter.jsx", import.meta.url), "utf8");
const memoryCloud = await readFile(new URL("../src/MemoryCloud.jsx", import.meta.url), "utf8");
const blompManager = await readFile(new URL("../supabase/functions/blomp-account-manager/index.ts", import.meta.url), "utf8");
const blompStorageRuntime = await readFile(new URL("../supabase/functions/_shared/blomp-storage-runtime.ts", import.meta.url), "utf8");
const memoryCloudFunction = await readFile(new URL("../supabase/functions/memory-cloud/index.ts", import.meta.url), "utf8");
const aiMemory = await readFile(new URL("../supabase/functions/ai-memory/index.ts", import.meta.url), "utf8");
const blompMigration = await readFile(new URL("../supabase/migrations/20261205020000_blomp_multi_account_manager.sql", import.meta.url), "utf8");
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
assert.ok(aiConsole.includes('...(memoryCloudEnabled ? [["memory", "Mémoire Cloud", Cloud]] : [])'), "The nested AI-console storage tab must remain explicitly opt-in");
assert.ok(aiConsole.includes('lazy(() => import("./MemoryCloud"))'), "Memory Cloud must remain lazy-loaded");
assert.ok(memoryCloud.includes("aucune limite logicielle fixe"), "The Blomp account manager must not impose an arbitrary software account cap");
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
assert.ok(!app.includes('functions.invoke("telegram-auth"'), "Telegram must not create or authenticate CASH ZONE sessions");
assert.ok(!app.includes('functions.invoke("link-owner-telegram"'), "Telegram identity linking must remain removed from the frontend");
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

console.log("CASH ZONE UX smoke checks passed.");
