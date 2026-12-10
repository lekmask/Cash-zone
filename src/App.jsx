import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  CircleUserRound,
  Clock3,
  Dices,
  Copy,
  Crown,
  Cpu,
  Gift,
  Home,
  LockKeyhole,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Play,
  RotateCw,
  Save,
  ShieldCheck,
  Sparkles,
  Target,
  UserRound,
  Users,
  Wallet,
  X,
  Activity,
  BrainCircuit,
  Cloud,
  Database,
  Gauge,
  GitBranch,
  LayoutDashboard,
  Network,
  Terminal,
  Workflow
} from "lucide-react";
import { supabase, supabaseConfigured } from "./supabase";
import OctopusPanel from "./OctopusPanel.jsx";
import { COMPLIANCE_CONFIG } from "./compliance";
import { pokerProviderConfig, createPokerSession } from "./pokerProvider";
const MemoryCloud = lazy(() => import("./MemoryCloud.jsx"));
const AI_DASHBOARD_ROUTES = Object.freeze({
  "Vue générale IA": "overview",
  "Diagnostic live": "operations",
  "Agents & métiers": "bots",
  "Laboratoire IA": "studio",
  "Automatisations IA": "workflows",
  "Architecture IA": "architecture",
  "Mémoire IA": "ai-memory",
  "Connexions IA": "integrations",
  "Sécurité IA": "security",
  "Réglages IA": "settings",
  "Journaux système": "logs"
});
const OWNER_APP_PAGES = new Set([
  "Espace OWNER", "AI Command Center", "OCTOPUS", "Clés & accès", "Cash Zone Mail", "Pronos", "Memory Cloud", "Assistant",
  ...Object.keys(AI_DASHBOARD_ROUTES)
]);

function PasskeyPanel() {
  const [passkeys, setPasskeys] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const refreshPasskeys = async () => {
    const { data, error } = await supabase.auth.passkey.list();
    if (error) throw error;
    setPasskeys(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    refreshPasskeys().catch(error => setMessage(error?.message || "Liste des passkeys indisponible."));
  }, []);

  const addPasskey = async () => {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.registerPasskey();
      if (error) throw error;
      await refreshPasskeys();
      setMessage("Passkey enregistrée. Utilise-la pour te connecter sur cet appareil.");
    } catch (error) {
      setMessage(error?.message || "Inscription passkey impossible. Vérifie que le navigateur et Supabase prennent cette fonction en charge.");
    } finally {
      setBusy(false);
    }
  };

  const removePasskey = async passkeyId => {
    if (busy || !window.confirm("Révoquer cette passkey ? Elle ne pourra plus ouvrir ce compte.")) return;
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.passkey.delete({ passkeyId });
      if (error) throw error;
      await refreshPasskeys();
      setMessage("Passkey révoquée.");
    } catch (error) {
      setMessage(error?.message || "Impossible de révoquer cette passkey.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="profile-panel">
      <div className="profile-panel-heading">
        <span className="profile-panel-icon"><LockKeyhole size={18} /></span>
        <div><h2>Connexion Face ID / passkey</h2><p>Ajoute une clé d’accès sécurisée à cet appareil. Le système peut demander Face ID, Touch ID, le code de l’appareil ou une clé de sécurité.</p></div>
      </div>
      <button type="button" className="secondary-button" onClick={addPasskey} disabled={busy}>
        {busy ? "Opération en cours…" : "Ajouter une passkey"}
      </button>
      <div className="passkey-list" aria-live="polite">
        {passkeys.map(item => (
          <div className="passkey-row" key={item.id}>
            <span><strong>{item.friendly_name || "Clé d’accès"}</strong><small>Ajoutée le {item.created_at ? new Date(item.created_at).toLocaleDateString("fr-FR") : "date inconnue"}{item.last_used_at ? ` · Utilisée le ${new Date(item.last_used_at).toLocaleDateString("fr-FR")}` : ""}</small></span>
            <button type="button" className="text-button" disabled={busy} onClick={() => removePasskey(item.id)}>Révoquer</button>
          </div>
        ))}
        {passkeys.length === 0 && <small>Aucune passkey enregistrée pour le moment.</small>}
      </div>
      {message && <p className="auth-message" role="status">{message}</p>}
      <p className="profile-security-note">La passkey facilite la connexion, mais ne remplace pas encore le MFA AAL2 exigé pour les opérations OWNER sensibles. Conserve ton facteur MFA jusqu’à validation d’une méthode AAL2 compatible.</p>
    </article>
  );
}

import AICommandCenter from "./AICommandCenter";
import CashZoneMail from "./CashZoneMail";
import OfferwallGG from "./OfferwallGG";

// Seven primary destinations. Existing detailed feature pages remain intact.
const PAGES = [
  { label: "Accueil", icon: Home, destination: "Accueil" },
  { label: "Missions", icon: Target, destination: "Missions" },
  { label: "Vidéos", icon: Play, destination: "Vidéos" },
  { label: "Casino", icon: Dices, destination: "Casino" },
  { label: "Parrainage", icon: Users, destination: "Parrainage" },
  { label: "Portefeuille", icon: Wallet, destination: "Portefeuille" },
  { label: "Profil", icon: CircleUserRound, destination: "Profil" }
];

const emptyWallets = { FREE: 0, POKER: 0, REWARD: 0 };
const PUBLIC_PAGES = new Set(["Accueil", "Vidéos"]);
// Email authentication links must return to the published app, not to a developer's
// local localhost URL. Override only when a deployment explicitly provides its own URL.
const AUTH_REDIRECT_URL = import.meta.env.VITE_AUTH_REDIRECT_URL;
const getAuthRedirectUrl = () => {
  const redirectUrl = new URL(AUTH_REDIRECT_URL || window.location.href, window.location.origin);
  redirectUrl.search = "";
  redirectUrl.hash = "";
  return redirectUrl.toString();
};
// OAuth providers are displayed only when explicitly enabled for this deployment.
const SOCIAL_AUTH_PROVIDERS = [
  ...(import.meta.env.VITE_AUTH_GOOGLE_ENABLED === "true"
    ? [{ provider: "google", label: "Continuer avec Google", icon: "G" }]
    : []),
  ...(import.meta.env.VITE_AUTH_APPLE_ENABLED === "true"
    ? [{ provider: "apple", label: "Continuer avec Apple", icon: "●" }]
    : [])
];

const FREE_VIDEO_TOPICS = [
  {
    title: "Construire son budget",
    description: "Des repères simples pour suivre ses dépenses et organiser son mois.",
    search: "éducation financière construire son budget débutant"
  },
  {
    title: "Comprendre l’épargne",
    description: "Découvre les bases de l’épargne et les notions à connaître.",
    search: "éducation financière comprendre épargne débutant"
  },
  {
    title: "Repérer les arnaques",
    description: "Apprends à reconnaître les signaux d’alerte des fraudes en ligne.",
    search: "prévention arnaques financières en ligne conseils"
  }
];

function AdPlacement({ variant = "compact" }) {
  const isBanner = variant === "banner";
  return (
    <aside className={`ad-placement ad-placement-${variant}`} aria-label="Emplacement publicitaire désactivé">
      <span className="ad-placement-label">PUBLICITÉ · ESPACE PARTENAIRE</span>
      <div>
        <strong>{isBanner ? "Bannières rémunérées" : "Petite publicité non intrusive"}</strong>
        <p>{isBanner
          ? "Les campagnes seront affichées après validation et connexion d’un partenaire publicitaire."
          : "Les annonces seront identifiées et discrètes. Aucun partenaire publicitaire n’est connecté."}</p>
      </div>
      <span className="ad-placement-status">DÉSACTIVÉ</span>
    </aside>
  );
}

const formatBackendError = error => {
  if (["PGRST202", "PGRST205", "42P01"].includes(error?.code)) {
    return "Le schéma Supabase attendu est indisponible. L'équipe technique doit comparer les migrations et vérifier l'environnement avant toute correction.";
  }
  if (error?.code === "PGRST116") {
    return "Supabase n’a pas renvoyé exactement une ligne pour cette opération. Vérifie que l’enregistrement existe et que les règles d’accès sont à jour.";
  }
  return error?.message || "Une erreur de connexion est survenue.";
};

const formatAuthError = error => {
  if (["invalid_credentials", "invalid_grant"].includes(error?.code)) {
    return "Adresse e-mail ou mot de passe incorrect.";
  }
  if (error?.code === "email_not_confirmed") {
    return "Confirme ton adresse e-mail avant de te connecter.";
  }
  if (error?.code === "user_already_exists") {
    return "Un compte utilise déjà cette adresse. Essaie de te connecter.";
  }
  const authErrorMessage = String(error?.message || "").toLowerCase();
  if (
    ["over_email_send_rate_limit", "email_rate_limit_exceeded", "over_request_rate_limit"].includes(error?.code)
    || authErrorMessage.includes("email rate limit")
    || authErrorMessage.includes("email send rate limit")
  ) {
    return "La limite d’envoi d’e-mails est atteinte. Attends avant de redemander un lien. Si le problème persiste, l’envoi doit être configuré avec un service SMTP transactionnel vérifié.";
  }
  if (error?.code === "provider_disabled" || authErrorMessage.includes("provider is not enabled") || authErrorMessage.includes("unsupported provider")) {
    return "Cette connexion externe n’est pas activée dans Supabase. Utilise l’e-mail et le mot de passe ou le lien de connexion par e-mail.";
  }
  if (error?.code === "otp_disabled") {
    return "La connexion par lien ou code e-mail est désactivée sur le service d’authentification. Utilise le mot de passe ou demande l’activation du fournisseur e-mail.";
  }
  if (["otp_expired", "token_expired"].includes(error?.code)) {
    return "Ce lien de connexion a expiré ou a déjà été utilisé. Demande-en un nouveau.";
  }
  return error?.message || "La connexion a échoué. Réessaie.";
};

const getLaunchReferralCode = () => {
  const webReferralCode = new URLSearchParams(window.location.search).get("ref");
  if (webReferralCode && /^[A-Za-z0-9_-]{4,64}$/.test(webReferralCode)) return webReferralCode;

  // Telegram start_param is signed as part of initData and revalidated server-side.
  const startParam = window.Telegram?.WebApp?.initDataUnsafe?.start_param;
  if (typeof startParam !== "string") return null;
  const telegramReferral = startParam.match(/^ref_([A-Za-z0-9_-]{4,64})$/);
  return telegramReferral?.[1] || null;
};

const getTelegramBotId = () => {
  const requestedBotId = new URLSearchParams(window.location.search).get("botId");
  return requestedBotId || "czfr65bot";
};

const getReferralUrl = referralCode => {
  const telegram = window.Telegram?.WebApp;
  if (telegram?.initData && telegram?.initDataUnsafe?.user?.id) {
    const botUsername = getTelegramBotId() === "agent_cashbot" ? "Agent_cashbot" : "Czfr65bot";
    return `https://t.me/${botUsername}?startapp=ref_${encodeURIComponent(referralCode)}`;
  }

  const referralUrl = new URL(window.location.href);
  referralUrl.searchParams.set("ref", referralCode);
  return referralUrl.toString();
};



function IntegrationAccessAgent() {
  const SECRET_OPTIONS = [
    { name: "AI_PROVIDER", label: "Fournisseur IA (groq / openrouter / cloudflare / ollama)" },
    { name: "AI_API_KEY", label: "Clé privée Groq ou OpenRouter (inutile pour Cloudflare / Ollama)" },
    { name: "AI_MODEL", label: "Identifiant du modèle gratuit autorisé" },
    { name: "AI_ZERO_SPEND_CONFIRMED", label: "Confirmation du mode Groq sans dépense (true)" },
    { name: "AI_CLOUDFLARE_URL", label: "URL HTTPS exacte du Worker Cloudflare AI" },
    { name: "AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED", label: "Confirmation Workers Free / zéro dépense (true)" },
    { name: "OLLAMA_BASE_URL", label: "URL HTTPS du tunnel Ollama" },
    { name: "OLLAMA_ALLOWED_HOST", label: "Nom d’hôte exact autorisé pour Ollama" },
    { name: "OLLAMA_MODEL", label: "Modèle Ollama installé localement" },
    { name: "OLLAMA_CF_ACCESS_CLIENT_ID", label: "Cloudflare Access Client ID pour Ollama" },
    { name: "OLLAMA_CF_ACCESS_CLIENT_SECRET", label: "Cloudflare Access Client Secret pour Ollama" },
    { name: "OWNER_AGENT_ENABLED", label: "Activation agent OWNER" },
    { name: "OWNER_AGENT_ALLOWED_ORIGINS", label: "Origines autorisées agent OWNER" },
    { name: "TELEGRAM_BOT_TOKEN", label: "Jeton Telegram historique (compatibilité Czfr65bot)" },
    { name: "TELEGRAM_BOT_TOKEN_CZFR65BOT", label: "Jeton serveur du bot @Czfr65bot" },
    { name: "TELEGRAM_BOT_TOKEN_AGENT_CASHBOT", label: "Jeton serveur du bot @Agent_cashbot" },
    { name: "AYET_PUBLISHER_API_KEY", label: "Clé partenaire AYET" },
    { name: "OFFERWALL_GG_SECRET_KEY", label: "Clé secrète Offerwall.GG" },
    { name: "AI_BLOMP_ACCESS_KEY_ID", label: "Blomp — identifiant de clé S3" },
    { name: "AI_BLOMP_SECRET_ACCESS_KEY", label: "Blomp — clé secrète S3" },
    { name: "AI_BLOMP_BUCKET", label: "Blomp — nom du bucket" }
  ];
  const [configuredNames, setConfiguredNames] = useState([]);
  const [auditEvents, setAuditEvents] = useState([]);
  const [secretName, setSecretName] = useState("AI_PROVIDER");
  const [operation, setOperation] = useState("set");
  const [secretValue, setSecretValue] = useState("");
  const [pending, setPending] = useState(null);
  const [confirmationInput, setConfirmationInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [checkedAt, setCheckedAt] = useState("");
  const [blompBusy, setBlompBusy] = useState(false);
  const [blompResult, setBlompResult] = useState(null);
  const [mfaFactorId, setMfaFactorId] = useState("");
  const [mfaFactorType, setMfaFactorType] = useState("");
  const [mfaChallengeId, setMfaChallengeId] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaPhoneNumber, setMfaPhoneNumber] = useState("");
  const [phoneMfaEnrolled, setPhoneMfaEnrolled] = useState(false);
  const [mfaStatus, setMfaStatus] = useState("Vérification MFA requise.");
  const [mfaReady, setMfaReady] = useState(false);
  const [mfaBusy, setMfaBusy] = useState(false);
  const [enrollmentFactorId, setEnrollmentFactorId] = useState("");
  const [enrollmentQrCode, setEnrollmentQrCode] = useState("");
  const [enrollmentSecret, setEnrollmentSecret] = useState("");
  const [enrollmentUri, setEnrollmentUri] = useState("");

  const invoke = async body => {
    const { data, error: invokeError } = await supabase.functions.invoke("integration-control-agent", { body });
    if (invokeError) throw invokeError;
    if (data?.error) throw new Error(data.error);
    return data;
  };

  const refreshInventory = async () => {
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const data = await invoke({ action: "list" });
      setConfiguredNames(data?.configuredNames || []);
      setAuditEvents(Array.isArray(data?.auditEvents) ? data.auditEvents : []);
      setCheckedAt(new Date().toLocaleString("fr-FR"));
    } catch (err) {
      setError(err?.message || "Inventaire indisponible. Vérifie la session OWNER et la configuration serveur.");
    } finally {
      setLoading(false);
    }
  };

  const runBlompHealthCheck = async () => {
    if (!mfaReady || blompBusy || loading) return;
    setBlompBusy(true);
    setBlompResult(null);
    setError("");
    setMessage("");
    try {
      const data = await invoke({ action: "blomp-healthcheck" });
      setBlompResult(data);
    } catch (err) {
      setBlompResult({ status: "error", error: err?.message || "Diagnostic Blomp indisponible." });
    } finally {
      setBlompBusy(false);
    }
  };

  const loadMfaFactor = async () => {
    setMfaReady(false);
    setMfaStatus("Recherche d'un facteur MFA vérifié…");
    const { data, error: factorError } = await supabase.auth.mfa.listFactors();
    if (factorError) throw factorError;
    const verifiedPhone = (data?.phone || []).find(factor => factor.status === "verified");
    const verifiedTotp = (data?.totp || []).find(factor => factor.status === "verified");
    setPhoneMfaEnrolled(Boolean(verifiedPhone));
    const verified = verifiedPhone || verifiedTotp;
    if (!verified) {
      setMfaFactorId("");
      setMfaChallengeId("");
      setMfaStatus("Aucun facteur MFA vérifié. Saisis ton numéro pour recevoir un code SMS.");
      return;
    }
    setMfaFactorId(verified.id);
    setMfaFactorType(verified.factor_type);
    setMfaStatus(verifiedPhone
      ? "Téléphone vérifié. Lance un SMS pour confirmer l'accès OWNER."
      : "Un ancien facteur MFA existe. Ajoute aussi ton téléphone pour passer à la vérification par SMS.");
  };

  const startPhoneEnrollment = async () => {
    const phone = mfaPhoneNumber.trim().replace(/[\s().-]/g, "");
    if (mfaBusy || enrollmentFactorId || !/^\+[1-9]\d{7,14}$/.test(phone)) {
      setError("Saisis un numéro au format international, par exemple +33612345678.");
      return;
    }
    setMfaBusy(true);
    setError("");
    setMessage("");
    try {
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "phone",
        phone,
        friendlyName: "CASH ZONE OWNER — téléphone"
      });
      if (enrollError) throw enrollError;
      const factor = data?.id;
      if (!factor) throw new Error("Supabase n'a pas renvoyé l'identifiant du facteur téléphone.");
      setEnrollmentFactorId(factor);
      setMfaFactorId(factor);
      setMfaFactorType("phone");
      setMfaStatus("Envoi du code SMS en cours…");
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: factor });
      if (challengeError) throw challengeError;
      setMfaChallengeId(challenge.id);
      setMfaCode("");
      setMfaStatus("Code SMS envoyé. Saisis les 6 chiffres reçus sur ton téléphone.");
    } catch (err) {
      setError(err?.message || "Impossible d'envoyer le code SMS. Vérifie la configuration du fournisseur SMS Supabase.");
    } finally {
      setMfaBusy(false);
    }
  };

  const cancelPhoneEnrollment = async () => {
    if (!enrollmentFactorId || mfaBusy) return;
    setMfaBusy(true);
    setError("");
    try {
      const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId: enrollmentFactorId });
      if (unenrollError) throw unenrollError;
      setEnrollmentFactorId("");
      setEnrollmentQrCode("");
      setEnrollmentSecret("");
      setEnrollmentUri("");
      setMfaFactorId("");
      setMfaChallengeId("");
      setMfaCode("");
      setMfaStatus("Inscription par SMS annulée. Aucun nouveau facteur n'a été activé.");
    } catch (err) {
      setError(err?.message || "Could not cancel MFA enrollment.");
    } finally {
      setMfaBusy(false);
    }
  };

  const startMfaChallenge = async () => {
    if (!mfaFactorId || mfaBusy) return;
    setMfaBusy(true);
    setError("");
    try {
      const { data, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
      if (challengeError) throw challengeError;
      setMfaChallengeId(data.id);
      setMfaCode("");
      setMfaStatus(mfaFactorType === "totp"
        ? "Saisis le code à 6 chiffres de ton application d'authentification."
        : "Un code SMS vient d'être envoyé. Saisis les 6 chiffres reçus.");
    } catch (err) {
      setError(err?.message || "Impossible de démarrer la vérification MFA.");
    } finally {
      setMfaBusy(false);
    }
  };

  const verifyMfaChallenge = async () => {
    if (!mfaFactorId || !mfaChallengeId || !/^\d{6,8}$/.test(mfaCode.trim()) || mfaBusy) return;
    setMfaBusy(true);
    setError("");
    try {
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: mfaChallengeId,
        code: mfaCode.trim()
      });
      if (verifyError) throw verifyError;
      const { data: aal, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalError) throw aalError;
      if (aal?.currentLevel !== "aal2") throw new Error("La session n'a pas atteint le niveau MFA AAL2.");
      setMfaReady(true);
      if (mfaFactorType === "phone") setPhoneMfaEnrolled(true);
      setMfaChallengeId("");
      setMfaCode("");
      setEnrollmentFactorId("");
      setEnrollmentQrCode("");
      setEnrollmentSecret("");
      setEnrollmentUri("");
      setMfaStatus("MFA validée. La session vient d'être renforcée.");
      await refreshInventory();
    } catch (err) {
      setMfaReady(false);
      setError(err?.message || "Code MFA invalide ou expiré.");
    } finally {
      setMfaBusy(false);
    }
  };

  useEffect(() => {
    loadMfaFactor().catch(err => setMfaStatus(err?.message || "Contrôle MFA indisponible."));
  }, []);

  const prepareOperation = async () => {
    if (loading || !mfaReady) return;
    if (operation === "set" && !secretValue.trim()) {
      setError("Saisis la valeur du secret dans ce formulaire sécurisé.");
      return;
    }
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const data = await invoke({ action: "prepare", secretName, operation });
      setPending(data);
      setConfirmationInput("");
      setMessage("Demande préparée. Aucun changement n'a encore été effectué.");
    } catch (err) {
      setError(err?.message || "Impossible de préparer cette opération.");
    } finally {
      setLoading(false);
    }
  };

  const approveOperation = async () => {
    if (!pending || loading || !mfaReady) return;
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        action: "approve",
        operationId: pending.operationId,
        confirmation: confirmationInput.trim(),
        ...(pending.operation === "set" ? { secretValue } : {})
      };
      const data = await invoke(payload);
      setMessage(data?.message || "Opération terminée.");
      setPending(null);
      setConfirmationInput("");
      setSecretValue("");
      await refreshInventory();
    } catch (err) {
      // Do not retain a secret in component memory after any approval attempt.
      setSecretValue("");
      setError(err?.message || "Validation refusée. Vérifie l'état du secret avant de recommencer.");
    } finally {
      setLoading(false);
    }
  };

  const cancelPending = () => {
    setPending(null);
    setConfirmationInput("");
    setSecretValue("");
    setError("");
    setMessage("Demande abandonnée côté interface. Elle expirera automatiquement dans cinq minutes.");
  };

  return (
    <section className="page-section">
      <div className="owner-section-heading">
        <span>AGENT TECHNIQUE · SÉCURITÉ</span>
        <p>Gestion contrôlée des secrets côté serveur. Chaque modification exige une demande puis une approbation explicite du compte OWNER avec authentification récente et MFA.</p>
      </div>
      <article className="owner-panel">
        <div className="owner-panel-heading"><div><span className="owner-panel-index">00</span><h2>Vérification MFA récente</h2></div></div>
        <p>{mfaStatus}</p>
        {!mfaReady && !phoneMfaEnrolled && !enrollmentFactorId && (
          <div className="owner-management-form">
            <label htmlFor="owner-mfa-phone">Ton numéro de téléphone (format international)</label>
            <input
              id="owner-mfa-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+33612345678"
              value={mfaPhoneNumber}
              onChange={event => setMfaPhoneNumber(event.target.value)}
              disabled={mfaBusy}
            />
            <p>Utilise le numéro de ton compte Telegram. Telegram ne transmet pas automatiquement ce numéro à CASH ZONE : saisis-le ici une seule fois.</p>
            <button
              type="button"
              className="primary-button"
              onClick={startPhoneEnrollment}
              disabled={mfaBusy || !/^\s*\+[1-9][\d\s().-]{7,18}$/.test(mfaPhoneNumber)}
            >
              {mfaBusy ? "Envoi du SMS…" : "Recevoir mon code SMS"}
            </button>
          </div>
        )}
        {enrollmentFactorId && (
          <button type="button" className="secondary-button" onClick={cancelPhoneEnrollment} disabled={mfaBusy}>
            Annuler l'inscription SMS
          </button>
        )}
        {!mfaReady && mfaFactorType === "phone" && mfaFactorId && !mfaChallengeId && !enrollmentFactorId && (
          <button type="button" className="primary-button" onClick={startMfaChallenge} disabled={mfaBusy}>
            {mfaBusy ? "Préparation…" : "Démarrer la vérification MFA"}
          </button>
        )}
        {!mfaReady && mfaChallengeId && (
          <div className="owner-management-form">
            <label htmlFor="integration-mfa-code">{mfaFactorType === "phone" ? "Code reçu par SMS" : "Code de l'application d'authentification"}</label>
            <input id="integration-mfa-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={mfaCode} onChange={event => setMfaCode(event.target.value.replace(/\D/g, "").slice(0, 8))} disabled={mfaBusy} />
            <button type="button" className="primary-button" onClick={verifyMfaChallenge} disabled={mfaBusy || !/^\d{6,8}$/.test(mfaCode.trim())}>
              {mfaBusy ? "Vérification…" : "Valider le code MFA"}
            </button>
          </div>
        )}
        {mfaReady && <p className="owner-agent-reply">Session MFA AAL2 validée. Les opérations sensibles sont déverrouillées pour cette session.</p>}
      </article>
      <article className="owner-panel" aria-disabled={!mfaReady}>
        <div className="owner-panel-heading">
          <div><span className="owner-panel-index">01</span><h2>Inventaire des intégrations</h2></div>
          <button type="button" className="secondary-button" onClick={refreshInventory} disabled={loading}>Actualiser</button>
        </div>
        <p className="owner-empty-state">Seuls les noms des paramètres autorisés et leur présence sont consultés. Les valeurs ne sont jamais renvoyées à l'application.</p>
        <div className="owner-management-form">
          <button type="button" className="primary-button" onClick={runBlompHealthCheck} disabled={!mfaReady || blompBusy || loading || !["AI_BLOMP_ACCESS_KEY_ID", "AI_BLOMP_SECRET_ACCESS_KEY", "AI_BLOMP_BUCKET"].every(name => configuredNames.includes(name))}>
            {blompBusy ? "Test Blomp en cours…" : "Tester la connexion Blomp"}
          </button>
          <small>Test côté serveur : dépôt, lecture, vérification puis suppression du seul fichier temporaire créé par ce test. Les clés restent privées.</small>
          {blompResult && <p className={blompResult.status === "ok" ? "owner-agent-reply" : "form-error"} role="status">
            {blompResult.status === "ok" ? "Blomp fonctionne : dépôt, lecture et nettoyage confirmés." : (blompResult.error || "Échec du test Blomp.")}
            {blompResult.cleanupWarning ? ` ${blompResult.cleanupWarning} Chemin : ${blompResult.temporaryObjectKey}` : ""}
          </p>}
        </div>
        <div className="owner-record-list">
          {SECRET_OPTIONS.map(item => (
            <article className="owner-catalog-card" key={item.name}>
              <div><strong>{item.label}</strong><small>{item.name}</small></div>
              <span className={configuredNames.includes(item.name) ? "owner-panel-count" : "ad-placement-status"}>
                {configuredNames.includes(item.name) ? "CONFIGURÉ" : "NON CONFIRMÉ"}
              </span>
            </article>
          ))}
        </div>
        {checkedAt && <small>Dernier contrôle : {checkedAt}</small>}
      </article>
      <article className="owner-panel">
        <div className="owner-panel-heading"><div><span className="owner-panel-index">02</span><h2>Historique de sécurité</h2></div></div>
        <p>Les 20 derniers événements connus, sans aucune valeur secrète.</p>
        <div className="owner-record-list">
          {auditEvents.length ? auditEvents.map((event, index) => (
            <article className="owner-catalog-card" key={`${event.operation_id || "event"}-${event.event_type}-${index}`}>
              <div>
                <strong>{event.secret_name} · {event.event_type}</strong>
                <small>{event.integration} · {event.environment} · {event.outcome_code}</small>
                <small>{event.created_at ? new Date(event.created_at).toLocaleString("fr-FR") : "Date indisponible"}</small>
              </div>
            </article>
          )) : <p className="owner-empty-state">Aucun événement retourné. Actualise l'inventaire après une opération.</p>}
        </div>
      </article>
      <article className="owner-panel">
        <div className="owner-panel-heading"><div><span className="owner-panel-index">03</span><h2>Préparer une opération</h2></div></div>
        <p>Choisis un paramètre précis. La demande expire après cinq minutes et ne modifie rien tant que tu ne l'as pas approuvée.</p>
        <div className="owner-management-form">
          <label htmlFor="integration-secret-name">Paramètre</label>
          <select id="integration-secret-name" value={secretName} onChange={event => setSecretName(event.target.value)} disabled={loading || Boolean(pending)}>
            {SECRET_OPTIONS.map(item => <option key={item.name} value={item.name}>{item.label} · {item.name}</option>)}
          </select>
          <label htmlFor="integration-operation">Action</label>
          <select id="integration-operation" value={operation} onChange={event => setOperation(event.target.value)} disabled={loading || Boolean(pending)}>
            <option value="set">Définir / remplacer</option>
            <option value="delete">Supprimer</option>
          </select>
          {operation === "set" && <>
            <label htmlFor="integration-secret-value">Nouvelle valeur secrète</label>
            <input id="integration-secret-value" type="password" autoComplete="new-password" value={secretValue} onChange={event => setSecretValue(event.target.value)} maxLength={8192} placeholder="Saisir ici — ne jamais coller dans le chat" disabled={loading || Boolean(pending)} />
            <small>La valeur est transmise directement au serveur lors de l'approbation. Elle n'est pas enregistrée dans le navigateur par cette interface.</small>
          </>}
          <button type="button" className="primary-button" onClick={prepareOperation} disabled={!mfaReady || loading || Boolean(pending) || (operation === "set" && !secretValue.trim())}>
            {loading ? "Traitement…" : "Préparer la demande"}
          </button>
        </div>
      </article>
      {pending && <article className="owner-panel">
        <div className="owner-panel-heading"><div><span className="owner-panel-index">04</span><h2>Approbation OWNER requise</h2></div></div>
        <p><strong>{pending.operation === "set" ? "Remplacement" : "Suppression"}</strong> du paramètre <strong>{pending.secretName}</strong> sur l'environnement <strong>{pending.environment}</strong>.</p>
        <p>Pour confirmer, recopie exactement cet identifiant :</p>
        <code>{pending.confirmationText}</code>
        <label htmlFor="integration-confirmation">Confirmation de l’opération</label>
        <input id="integration-confirmation" type="text" autoComplete="off" spellCheck="false" value={confirmationInput} onChange={event => setConfirmationInput(event.target.value)} placeholder="Coller l’identifiant exact" disabled={loading} />
        <p>Expiration : {new Date(pending.expiresAt).toLocaleString("fr-FR")}</p>
        <p className="form-error">Attention : cette action modifie la configuration serveur de production. Vérifie le nom et l'action avant de confirmer.</p>
        <div className="owner-management-form">
          <button type="button" className="primary-button" onClick={approveOperation} disabled={!mfaReady || loading || confirmationInput.trim() !== pending.confirmationText}>
            {loading ? "Validation…" : "J'approuve cette opération précise"}
          </button>
          <button type="button" className="secondary-button" onClick={cancelPending} disabled={loading}>Annuler</button>
        </div>
      </article>}
      <article className="owner-panel">
        <div className="owner-panel-heading"><div><span className="owner-panel-index">05</span><h2>Règles de protection</h2></div></div>
        <ul>
          <li>Accès vérifié côté serveur par identifiant OWNER exact et rôle OWNER en base.</li>
          <li>Authentification récente de moins de cinq minutes et MFA AAL2 obligatoires.</li>
          <li>Liste blanche stricte, journal d'audit et opération à usage unique.</li>
          <li>Aucune valeur secrète n'est affichée, journalisée ou stockée dans la table des demandes.</li>
          <li>Ne colle jamais une clé dans le chat, une capture d'écran ou un dépôt GitHub.</li>
        </ul>
      </article>
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="owner-agent-reply" role="status">{message}</p>}
    </section>
  );
}


function AccountMfaPanel() {
  const [verifiedFactorId, setVerifiedFactorId] = useState("");
  const [pendingFactorIds, setPendingFactorIds] = useState([]);
  const [enrollmentFactorId, setEnrollmentFactorId] = useState("");
  const [secret, setSecret] = useState("");
  const [secretCopied, setSecretCopied] = useState(false);
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [aal, setAal] = useState("aal1");
  const [status, setStatus] = useState("Vérification de la sécurité du compte…");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    const [{ data: factorData, error: factorError }, { data: assurance, error: assuranceError }] = await Promise.all([
      supabase.auth.mfa.listFactors(),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    ]);
    if (factorError) throw factorError;
    if (assuranceError) throw assuranceError;
    const totpFactors = factorData?.totp || [];
    const verified = totpFactors.find(factor => factor.status === "verified");
    const pending = totpFactors.filter(factor => factor.status === "unverified");
    setVerifiedFactorId(verified?.id || "");
    setPendingFactorIds(pending.map(factor => factor.id));
    setAal(assurance?.currentLevel || "aal1");
    setStatus(verified
      ? assurance?.currentLevel === "aal2"
        ? "Double authentification active et validée pour cette session."
        : "Double authentification configurée. Vérifie un code pour renforcer cette session."
      : pending.length
        ? "Une inscription MFA précédente est incomplète. Le QR précédent n'est plus récupérable."
        : "La double authentification n'est pas encore configurée.");
  };

  useEffect(() => {
    refresh().catch(err => setError(err?.message || "Impossible de vérifier la MFA."));
  }, []);

  const beginEnrollment = async () => {
    if (busy) return;
    if (pendingFactorIds.length) {
      setError("Une inscription MFA incomplète existe. Utilise « Recommencer » pour supprimer uniquement les facteurs TOTP non vérifiés et créer un nouveau QR.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      // Refresh MFA factors before enrolling so stale UI state cannot create
      // a duplicate friendly name when a verified factor already exists.
      const { data: factorData, error: factorListError } = await supabase.auth.mfa.listFactors();
      if (factorListError) throw factorListError;
      const verified = (factorData?.totp || []).find(factor => factor.status === "verified");
      if (verified) {
        setVerifiedFactorId(verified.id);
        setPendingFactorIds((factorData?.totp || []).filter(factor => factor.status === "unverified").map(factor => factor.id));
        setStatus("Un facteur TOTP est déjà configuré. Utilise « Vérifier ce facteur » au lieu d'en créer un autre.");
        return;
      }
      const pending = (factorData?.totp || []).filter(factor => factor.status === "unverified");
      if (pending.length) {
        setPendingFactorIds(pending.map(factor => factor.id));
        setStatus("Une inscription TOTP incomplète existe déjà. Reprends-la ou recommence-la avant tout nouvel enrôlement.");
        return;
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "CASH ZONE"
      });
      if (enrollError) throw enrollError;
      if (!data?.id || !data?.totp?.secret) {
        throw new Error("Supabase n'a pas renvoyé la clé de configuration MFA attendue.");
      }
      setEnrollmentFactorId(data.id);
      setSecret(data.totp.secret);
      setSecretCopied(false);
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: data.id });
      if (challengeError) throw challengeError;
      setChallengeId(challenge.id);
      setCode("");
      setStatus("Ajoute la clé manuellement dans Mots de passe sur ton iPhone, puis saisis le code à six chiffres généré.");
    } catch (err) {
      setEnrollmentFactorId("");
      setSecret("");
      setSecretCopied(false);
      setChallengeId("");
      setError(err?.message || "Impossible de créer la clé MFA.");
      await refresh().catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  const restartEnrollment = async () => {
    if (busy || !pendingFactorIds.length) return;
    setBusy(true);
    setError("");
    try {
      const { data: factorData, error: factorListError } = await supabase.auth.mfa.listFactors();
      if (factorListError) throw factorListError;
      const verified = (factorData?.totp || []).find(factor => factor.status === "verified");
      if (verified) {
        setVerifiedFactorId(verified.id);
        setPendingFactorIds((factorData?.totp || []).filter(factor => factor.status === "unverified").map(factor => factor.id));
        setStatus("Un facteur TOTP vérifié existe déjà. Il est conservé ; aucun second facteur n'a été créé.");
        return;
      }
      const pending = (factorData?.totp || []).filter(factor => factor.status === "unverified");
      for (const factor of pending) {
        const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (unenrollError) throw unenrollError;
      }
      setPendingFactorIds([]);
      setStatus("Ancienne inscription non vérifiée annulée. Création d'une nouvelle clé…");
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "CASH ZONE"
      });
      if (enrollError) throw enrollError;
      if (!data?.id || !data?.totp?.secret) {
        throw new Error("Supabase n'a pas renvoyé la clé de configuration MFA attendue.");
      }
      setEnrollmentFactorId(data.id);
      setSecret(data.totp.secret);
      setSecretCopied(false);
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: data.id });
      if (challengeError) throw challengeError;
      setChallengeId(challenge.id);
      setCode("");
      setStatus("Ajoute la nouvelle clé manuellement dans Mots de passe, puis valide le code à six chiffres.");
    } catch (err) {
      setEnrollmentFactorId("");
      setSecret("");
      setSecretCopied(false);
      setChallengeId("");
      setError(err?.message || "Impossible de renouveler la clé MFA.");
      await refresh().catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  const challengeVerifiedFactor = async () => {
    if (!verifiedFactorId || busy) return;
    setBusy(true);
    setError("");
    try {
      const { data, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: verifiedFactorId });
      if (challengeError) throw challengeError;
      setEnrollmentFactorId("");
      setSecret("");
      setSecretCopied(false);
      setChallengeId(data.id);
      setCode("");
      setStatus("Saisis le code à six chiffres de ton application d'authentification.");
    } catch (err) {
      setError(err?.message || "Impossible de démarrer la vérification MFA.");
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async event => {
    event.preventDefault();
    if (!verifiedFactorId && !enrollmentFactorId) return;
    if (!challengeId || !/^\\d{6}$/.test(code.trim()) || busy) return;
    setBusy(true);
    setError("");
    try {
      const factorId = enrollmentFactorId || verifiedFactorId;
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId,
        code: code.trim()
      });
      if (verifyError) throw verifyError;
      setEnrollmentFactorId("");
      setSecret("");
      setSecretCopied(false);
      setChallengeId("");
      setCode("");
      await refresh();
    } catch (err) {
      setError(err?.message || "Code MFA invalide ou expiré.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="profile-panel">
      <div className="profile-panel-heading">
        <span className="profile-panel-icon"><ShieldCheck size={18} /></span>
        <div><h2>Double authentification</h2><p>Protège ton compte et prépare les accès sensibles OWNER.</p></div>
      </div>
      <p className="profile-mfa-status" role="status">{status}</p>
      {verifiedFactorId && aal !== "aal2" && !challengeId && (
        <button type="button" className="secondary-button" onClick={challengeVerifiedFactor} disabled={busy}>
          Vérifier ma session MFA
        </button>
      )}
      {!verifiedFactorId && !enrollmentFactorId && pendingFactorIds.length === 0 && (
        <button type="button" className="secondary-button" onClick={beginEnrollment} disabled={busy}>
          {busy ? "Préparation…" : "Activer la double authentification"}
        </button>
      )}
      {pendingFactorIds.length > 0 && !enrollmentFactorId && (
        <button type="button" className="secondary-button" onClick={restartEnrollment} disabled={busy}>
          {busy ? "Renouvellement…" : "Recommencer l'inscription MFA"}
        </button>
      )}
      {secret && (
        <div className="profile-mfa-enrollment">
          <p><strong>Configuration sans QR code — iPhone</strong></p>
          <ol>
            <li>Ouvre l'app Mots de passe et choisis le compte CASH ZONE.</li>
            <li>Choisis « Configurer un code de validation », puis « Saisir une clé de configuration ».</li>
            <li>Copie la clé ci-dessous dans le champ prévu, puis enregistre.</li>
            <li>Reviens ici et saisis le code à six chiffres généré par Apple.</li>
          </ol>
          <label htmlFor="cash-zone-mfa-secret">Clé de configuration privée</label>
          <code id="cash-zone-mfa-secret" style={{ display: "block", maxWidth: "100%", overflowWrap: "anywhere", userSelect: "all" }}>{secret}</code>
          <button type="button" className="secondary-button" onClick={async () => {
            try {
              await navigator.clipboard.writeText(secret);
              setSecretCopied(true);
              setError("");
            } catch {
              setError("La copie automatique est indisponible. Sélectionne la clé et copie-la manuellement.");
            }
          }}>
            {secretCopied ? "Clé copiée" : "Copier la clé de configuration"}
          </button>
          <p>Cette clé permet de générer tes codes MFA. Ne la partage avec personne.</p>
        </div>
      )}
      {challengeId && (
        <form className="profile-form" onSubmit={verifyCode}>
          <label>Code à six chiffres
            <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength="6" value={code} onChange={event => setCode(event.target.value.replace(/\\D/g, "").slice(0, 6))} required />
          </label>
          <button type="submit" className="primary-button" disabled={busy || !/^\\d{6}$/.test(code.trim())}>
            {busy ? "Vérification…" : "Valider la MFA"}
          </button>
        </form>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="profile-mfa-note">Le QR et la clé ne sont affichés que pendant l'inscription. Aucun solde ni historique n'est modifié.</p>
    </article>
  );
}

export default function App() {
  const [activePage, setActivePage] = useState(() => {
    const requestedOwnerPage = new URLSearchParams(window.location.search).get("ownerPage");
    return OWNER_APP_PAGES.has(requestedOwnerPage) ? requestedOwnerPage : "Accueil";
  });
  const [session, setSession] = useState(null);
  const [authInitializing, setAuthInitializing] = useState(true);
  const [profile, setProfile] = useState(null);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);
  const [wallets, setWallets] = useState(emptyWallets);
  const [transactions, setTransactions] = useState([]);
  const [missions, setMissions] = useState([]);
  const [wheelConfigs, setWheelConfigs] = useState([]);
  const [wheelRewards, setWheelRewards] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [authMode, setAuthMode] = useState("login");
  const [authOpen, setAuthOpen] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState("");
  const sessionRef = useRef(null);
  const [missionCompletions, setMissionCompletions] = useState([]);
  const [missionFilter, setMissionFilter] = useState("all");
  const [missionBusyId, setMissionBusyId] = useState(null);
  const [notice, setNotice] = useState("");
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [ownerBonuses, setOwnerBonuses] = useState([]);
  const [ownerAgentTasks, setOwnerAgentTasks] = useState([]);
  const [ownerUsers, setOwnerUsers] = useState([]);
  const [ownerWithdrawals, setOwnerWithdrawals] = useState([]);
  const [ownerMissionCompletions, setOwnerMissionCompletions] = useState([]);
  const [ownerWallets, setOwnerWallets] = useState([]);
  const [ownerSearch, setOwnerSearch] = useState("");
  const [ownerTelegramLinkBusy, setOwnerTelegramLinkBusy] = useState(false);
  const [ownerTelegramLinkMessage, setOwnerTelegramLinkMessage] = useState("");
  const [ownerAssistantOpen, setOwnerAssistantOpen] = useState(false);
  const [ownerAssistantPosition, setOwnerAssistantPosition] = useState(null);
  const ownerAssistantDragRef = useRef(null);
  const [ownerAgentReply, setOwnerAgentReply] = useState("");
  const [ownerAgentBusy, setOwnerAgentBusy] = useState(false);
  const [slotsResult, setSlotsResult] = useState(null);
  const [slotsBusy, setSlotsBusy] = useState(false);
  const [cryptoMining, setCryptoMining] = useState(false);
  const [cryptoCredits, setCryptoCredits] = useState(0);
  const [predictionDomain, setPredictionDomain] = useState("Sport");
  const [predictionQuestion, setPredictionQuestion] = useState("");
  const [predictionResult, setPredictionResult] = useState(null);
  const [predictionBusy, setPredictionBusy] = useState(false);
  const [privateChatMessages, setPrivateChatMessages] = useState([]);
  const [privateChatConversationId, setPrivateChatConversationId] = useState(null);
  const [privateChatLoading, setPrivateChatLoading] = useState(false);
  const [privateChatInput, setPrivateChatInput] = useState("");
  const [privateChatBusy, setPrivateChatBusy] = useState(false);
  const privateChatEndRef = useRef(null);
  const privateChatGeneration = useRef(0);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("cash-zone-owner-assistant-position");
      if (saved) setOwnerAssistantPosition(JSON.parse(saved));
    } catch { /* Position facultative : utiliser le placement par défaut. */ }
  }, []);

  const beginOwnerAssistantDrag = event => {
    if (event.button !== undefined && event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    ownerAssistantDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: ownerAssistantPosition?.x ?? rect.left,
      originY: ownerAssistantPosition?.y ?? rect.top,
      moved: false
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const moveOwnerAssistant = event => {
    const drag = ownerAssistantDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
    if (!drag.moved) return;
    const maxX = Math.max(8, window.innerWidth - 62);
    const maxY = Math.max(8, window.innerHeight - 62 - 70 - (window.innerWidth <= 760 ? 62 : 0));
    setOwnerAssistantPosition({
      x: Math.max(8, Math.min(maxX, drag.originX + dx)),
      y: Math.max(8, Math.min(maxY, drag.originY + dy))
    });
  };

  const endOwnerAssistantDrag = event => {
    const drag = ownerAssistantDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.moved) {
      const maxX = Math.max(8, window.innerWidth - 62);
      const maxY = Math.max(8, window.innerHeight - 62 - 70 - (window.innerWidth <= 760 ? 62 : 0));
      const finalPosition = {
        x: Math.max(8, Math.min(maxX, drag.originX + event.clientX - drag.startX)),
        y: Math.max(8, Math.min(maxY, drag.originY + event.clientY - drag.startY))
      };
      setOwnerAssistantPosition(finalPosition);
      try { window.localStorage.setItem("cash-zone-owner-assistant-position", JSON.stringify(finalPosition)); }
      catch { /* Le déplacement reste utilisable sans stockage local. */ }
    }
    ownerAssistantDragRef.current = { ...drag, pointerId: null };
  };

  const finishOwnerAssistantClick = event => {
    if (ownerAssistantDragRef.current?.moved) {
      event.preventDefault();
      event.stopPropagation();
      ownerAssistantDragRef.current = null;
      return;
    }
    setOwnerAssistantOpen(open => !open);
  };

  const isOwner = profile?.role === "OWNER";
  const canUsePrivateChat = isOwner;
  const canUseUserAssistant = Boolean(session?.user?.id);

  // OWNER lands in the workspace by default, while preserving an explicit dashboard deep link.
  useEffect(() => {
    if (session?.user?.id && profile?.role === "OWNER" && !recoveryMode) {
      const requestedOwnerPage = new URLSearchParams(window.location.search).get("ownerPage");
      setActivePage(OWNER_APP_PAGES.has(requestedOwnerPage) ? requestedOwnerPage : "Espace OWNER");
    }
  }, [session?.user?.id, profile?.role, recoveryMode]);

  const navigateToPage = page => {
    if (!PUBLIC_PAGES.has(page) && !session) {
      setAuthMode("login");
      setAuthMessage("Connecte-toi pour accéder à cet espace.");
      setAuthOpen(true);
      return;
    }
    if ((page === "AI Command Center" || Object.hasOwn(AI_DASHBOARD_ROUTES, page)) && !isOwner) {
      setNotice("Ce tableau de bord est réservé au compte OWNER.");
      return;
    }
    if (page === "Espace OWNER" && !isOwner) {
      setNotice("Cet espace est réservé au compte OWNER.");
      return;
    }
    if (page === "Clés & accès" && !isOwner) {
      setNotice("Cet espace est réservé au compte OWNER.");
      return;
    }
    if (["Espace OWNER", "AI Command Center", "OCTOPUS", "Memory Cloud"].includes(page) && !isOwner) {
      setNotice("Cet espace est réservé au compte OWNER.");
      return;
    }
    if (page === "Assistant" && !canUseUserAssistant) {
      setNotice("Connecte-toi pour utiliser l’assistant IA.");
      return;
    }
    setActivePage(page);
  };

  const clearUserData = () => {
    setProfile(null);
    setAvatarUrl("");
    setWallets(emptyWallets);
    setTransactions([]);
    setMissions([]);
    setWheelConfigs([]);
    setWheelRewards([]);
    setWithdrawals([]);
    setOwnerBonuses([]);
    setOwnerAgentTasks([]);
    setOwnerUsers([]);
    setOwnerWithdrawals([]);
    setOwnerMissionCompletions([]);
    setOwnerWallets([]);
    setMissionCompletions([]);
  };

  const runSupabase = async request => {
    try {
      return await request;
    } catch (error) {
      return { data: null, error };
    }
  };

  const callRpc = (name, parameters) => runSupabase(supabase.rpc(name, parameters));

  useEffect(() => {
    let cancelled = false;
    let channel = null;
    privateChatGeneration.current += 1;
    setPrivateChatMessages([]);
    setPrivateChatConversationId(null);
    setPrivateChatInput("");
    setPrivateChatBusy(false);

    if (!session?.user?.id || !profile?.role || !supabaseConfigured) {
      setPrivateChatLoading(false);
      return undefined;
    }

    const scope = profile.role === "OWNER" ? "owner" : "user";
    const loadMessages = async conversationId => {
      const { data, error } = await supabase
        .from("assistant_messages")
        .select("id, role, content, created_at")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(100);
      if (error) throw error;
      if (!cancelled) setPrivateChatMessages(data || []);
    };

    const initializeAssistantConversation = async () => {
      setPrivateChatLoading(true);
      try {
        const { data: conversationId, error: conversationError } = await supabase.rpc(
          "get_or_create_assistant_conversation",
          { p_scope: scope }
        );
        if (conversationError) throw conversationError;
        if (!conversationId || cancelled) return;
        setPrivateChatConversationId(conversationId);
        await loadMessages(conversationId);
        if (cancelled) return;
        channel = supabase
          .channel(`assistant-messages-${conversationId}`)
          .on("postgres_changes", {
            event: "INSERT",
            schema: "public",
            table: "assistant_messages",
            filter: `conversation_id=eq.${conversationId}`
          }, payload => {
            const row = payload.new;
            if (!row?.id || !["user", "assistant"].includes(row.role)) return;
            setPrivateChatMessages(current => current.some(item => item.id === row.id)
              ? current
              : [...current, row].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()));
          })
          .subscribe(status => {
            if (status === "SUBSCRIBED") loadMessages(conversationId).catch(error => {
              if (!cancelled) setNotice(formatBackendError(error));
            });
          });
      } catch (error) {
        if (!cancelled) setNotice(error?.message || "Impossible de charger l’historique sécurisé de l’assistant.");
      } finally {
        if (!cancelled) setPrivateChatLoading(false);
      }
    };

    initializeAssistantConversation();
    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [session?.user?.id, profile?.role]);

  useEffect(() => {
    privateChatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [privateChatMessages, privateChatBusy]);

  useEffect(() => {
    if (!cryptoMining) return undefined;
    const timer = window.setInterval(() => {
      setCryptoCredits(current => current + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cryptoMining]);

  const openPokerTable = (mode = "FREE") => {
    try {
      const session = createPokerSession("demo-free-table", mode);
      setNotice(session.status === "provider_not_configured"
        ? session.message
        : "Session poker prête.");
    } catch (error) {
      setNotice(error.message);
    }
  };

  const refreshBalances = async userId => {
    try {
      const [walletResult, transactionResult] = await Promise.all([
        runSupabase(supabase.from("wallets").select("*").eq("user_id", userId)),
        runSupabase(supabase.from("transactions").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(50))
      ]);
      if (sessionRef.current?.user?.id !== userId) return;
      const error = walletResult.error || transactionResult.error;
      if (error) {
        setNotice(formatBackendError(error));
        return;
      }

      const nextWallets = { ...emptyWallets };
      for (const wallet of walletResult.data || []) nextWallets[wallet.wallet_type] = Number(wallet.balance);
      setWallets(nextWallets);
      setTransactions(transactionResult.data || []);
    } catch (error) {
      setNotice(formatBackendError(error));
    }
  };

  useEffect(() => {
    const telegram = window.Telegram?.WebApp;
    telegram?.ready?.();
    telegram?.expand?.();
    if (!supabaseConfigured) {
      setNotice("Configure Supabase pour activer la connexion sécurisée par e-mail.");
      setAuthInitializing(false);
      return;
    }

    const initializeSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        let activeSession = data.session;

        // Telegram Mini App authentication: initData is verified by the server.
        // Always reconcile the current session with the Telegram-linked account.
        // This also switches legacy sessions after two accounts have been merged.
        const telegramInitData = typeof telegram?.initData === "string" ? telegram.initData : "";
        if (telegramInitData) {
          const { data: telegramAuth, error: telegramAuthError } = await supabase.functions.invoke(
            "telegram-auth",
            { body: { initData: telegramInitData, botId: getTelegramBotId() } }
          );
          if (telegramAuthError) throw telegramAuthError;
          if (!telegramAuth?.token_hash || !telegramAuth?.email) {
            throw new Error("La connexion Telegram n’a pas fourni les informations de session attendues.");
          }
          const linkedUserId = String(telegramAuth.user_id || "").trim();
          if (!linkedUserId) {
            throw new Error("La connexion Telegram n’a pas identifié le compte CASH ZONE associé.");
          }
          // Compare immutable auth user IDs, not emails: legacy Telegram sessions can
          // share a Telegram identity while using a synthetic email on a duplicate profile.
          if (!activeSession || activeSession.user.id !== linkedUserId) {
            const { data: verified, error: verifyError } = await supabase.auth.verifyOtp({
              token_hash: telegramAuth.token_hash,
              type: "magiclink"
            });
            if (verifyError) throw verifyError;
            activeSession = verified.session;
          }
        }

        sessionRef.current = activeSession;
        setSession(activeSession);


      } catch (error) {
        setNotice(formatAuthError(error));
      } finally {
        setAuthInitializing(false);
      }
    };
    initializeSession();
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      const currentUserId = sessionRef.current?.user?.id || null;
      const nextUserId = nextSession?.user.id || null;
      if (currentUserId !== nextUserId) clearUserData();
      sessionRef.current = nextSession;
      setSession(nextSession);
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
        setRecoveryMessage("");
        setAuthOpen(false);
        setActivePage("Profil");
        setNotice("Lien de récupération validé. Choisis ton nouveau mot de passe.");
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Keep Telegram's native BackButton in sync with the current in-app page.
  useEffect(() => {
    const telegram = window.Telegram?.WebApp;
    const backButton = telegram?.BackButton;
    if (!backButton) return undefined;

    const shouldShowBack = authOpen || activePage !== "Accueil";
    if (shouldShowBack) backButton.show();
    else backButton.hide();

    const handleTelegramBack = () => {
      telegram.HapticFeedback?.impactOccurred?.("light");
      if (authOpen) {
        setAuthOpen(false);
        setAuthMessage("");
        return;
      }
      if (activePage !== "Accueil") setActivePage("Accueil");
    };

    backButton.onClick(handleTelegramBack);
    return () => backButton.offClick(handleTelegramBack);
  }, [activePage, authOpen]);

  useEffect(() => {
    if (!supabaseConfigured) return;
    runSupabase(supabase.from("missions").select("id").limit(1)).then(({ error }) => {
      if (error && ["PGRST205", "42P01"].includes(error.code)) {
        setNotice(formatBackendError(error));
      }
    }).catch(error => {
      setNotice(formatBackendError(error));
    });
  }, []);

  useEffect(() => {
    if (!session || !supabaseConfigured) {
      clearUserData();
      return;
    }
    let cancelled = false;
    Promise.all([
      runSupabase(supabase.from("profiles").select("*").eq("id", session.user.id).maybeSingle()),
      runSupabase(supabase.from("wallets").select("*").eq("user_id", session.user.id)),
      runSupabase(supabase.from("transactions").select("*").eq("user_id", session.user.id).order("created_at", { ascending: false }).limit(50)),
      runSupabase(supabase.from("missions").select("*")),
      runSupabase(supabase.from("wheel_configurations").select("*")),
      runSupabase(supabase.from("wheel_rewards").select("*")),
      runSupabase(supabase.from("withdrawals").select("*").eq("user_id", session.user.id).order("created_at", { ascending: false })),
      runSupabase(supabase.from("owner_bonuses").select("*").eq("owner_id", session.user.id).order("created_at", { ascending: false })),
      runSupabase(supabase.from("owner_agent_tasks").select("*").eq("owner_id", session.user.id).order("created_at", { ascending: false }).limit(30)),
      runSupabase(supabase.from("mission_completions").select("mission_id,status,created_at").eq("user_id", session.user.id))
    ]).then(([profileResult, walletResult, transactionResult, missionResult, wheelResult, wheelRewardResult, withdrawalResult, ownerBonusResult, ownerTaskResult, missionCompletionResult]) => {
      if (cancelled) return;
      setProfile(profileResult.data);
      const nextWallets = { ...emptyWallets };
      for (const wallet of walletResult.data || []) nextWallets[wallet.wallet_type] = Number(wallet.balance);
      setWallets(nextWallets);
      setTransactions(transactionResult.data || []);
      setMissions(missionResult.data || []);
      setWheelConfigs(wheelResult.data || []);
      setWheelRewards(wheelRewardResult.data || []);
      setWithdrawals(withdrawalResult.data || []);
      setOwnerBonuses(ownerBonusResult.data || []);
      setOwnerAgentTasks(ownerTaskResult.data || []);
      setMissionCompletions(missionCompletionResult.data || []);
      const failedResult = [
        profileResult, walletResult, transactionResult, missionResult, wheelResult, wheelRewardResult,
        withdrawalResult, ownerBonusResult, ownerTaskResult, missionCompletionResult
      ].find(result => result.error);
      if (failedResult) setNotice(formatBackendError(failedResult.error));
      else if (!profileResult.data) {
        setNotice("Le profil de ce compte manque dans Supabase. Applique la migration 017 pour réparer les anciens comptes.");
      }
    }).catch(error => {
      if (!cancelled) setNotice(formatBackendError(error));
    });

    return () => {
      cancelled = true;
    };
  }, [session]);

  useEffect(() => {
    if (!session || !supabaseConfigured || !isOwner) {
      setOwnerUsers([]);
      setOwnerWithdrawals([]);
      setOwnerMissionCompletions([]);
      setOwnerWallets([]);
      return;
    }

    let cancelled = false;
    Promise.all([
      callRpc("owner_list_users", { p_search: "" }),
      callRpc("owner_list_withdrawals", { p_status: null }),
      runSupabase(supabase.from("wallets").select("user_id,wallet_type,balance")),
      runSupabase(supabase.from("mission_completions")
        .select("id,user_id,mission_id,status,evidence,created_at")
        .eq("status", "PENDING")
        .order("created_at", { ascending: true })
        .limit(100))
    ]).then(([usersResult, withdrawalsResult, walletsResult, missionCompletionsResult]) => {
      if (cancelled) return;
      const failedResult = [usersResult, withdrawalsResult, walletsResult, missionCompletionsResult].find(result => result.error);
      if (failedResult) {
        setNotice(formatBackendError(failedResult.error));
        return;
      }
      setOwnerUsers(usersResult.data || []);
      setOwnerWithdrawals(withdrawalsResult.data || []);
      setOwnerWallets(walletsResult.data || []);
      setOwnerMissionCompletions(missionCompletionsResult.data || []);
    }).catch(error => {
      if (!cancelled) setNotice(formatBackendError(error));
    });

    return () => {
      cancelled = true;
    };
  }, [session, isOwner]);

  // Keep the signed-in account snapshot synchronized across devices.
  // Every subscription is scoped to the current user's row; RLS remains authoritative.
  useEffect(() => {
    if (!session || !supabaseConfigured) return undefined;
    let cancelled = false;
    const userId = session.user.id;

    const refreshAccountSnapshot = async () => {
      const results = await Promise.all([
        runSupabase(supabase.from("profiles").select("*").eq("id", userId).maybeSingle()),
        runSupabase(supabase.from("wallets").select("*").eq("user_id", userId)),
        runSupabase(supabase.from("transactions").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(50)),
        runSupabase(supabase.from("withdrawals").select("*").eq("user_id", userId).order("created_at", { ascending: false })),
        runSupabase(supabase.from("mission_completions").select("mission_id,status,created_at").eq("user_id", userId))
      ]);
      if (cancelled || sessionRef.current?.user?.id !== userId) return;
      const failed = results.find(result => result.error);
      if (failed) {
        setNotice(formatBackendError(failed.error));
        return;
      }
      const [profileResult, walletResult, transactionResult, withdrawalResult, completionResult] = results;
      if (profileResult.data) setProfile(profileResult.data);
      const nextWallets = { ...emptyWallets };
      for (const wallet of walletResult.data || []) nextWallets[wallet.wallet_type] = Number(wallet.balance);
      setWallets(nextWallets);
      setTransactions(transactionResult.data || []);
      setWithdrawals(withdrawalResult.data || []);
      setMissionCompletions(completionResult.data || []);
    };

    const channel = supabase
      .channel(`account-sync-${userId}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "profiles", filter: `id=eq.${userId}`
      }, refreshAccountSnapshot)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "wallets", filter: `user_id=eq.${userId}`
      }, refreshAccountSnapshot)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "transactions", filter: `user_id=eq.${userId}`
      }, refreshAccountSnapshot)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "withdrawals", filter: `user_id=eq.${userId}`
      }, refreshAccountSnapshot)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "mission_completions", filter: `user_id=eq.${userId}`
      }, refreshAccountSnapshot)
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!session || !supabaseConfigured || !isOwner) return;

    const channel = supabase
      .channel(`owner-agent-${session.user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "owner_agent_tasks",
          filter: `owner_id=eq.${session.user.id}`
        },
        payload => {
          if (payload.eventType === "DELETE") {
            setOwnerAgentTasks(tasks => tasks.filter(task => task.id !== payload.old.id));
            return;
          }

          setOwnerAgentTasks(tasks => {
            const next = tasks.filter(task => task.id !== payload.new.id);
            return [payload.new, ...next].sort(
              (left, right) => new Date(right.created_at) - new Date(left.created_at)
            );
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session, isOwner]);

  const handleAuth = async event => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const displayName = String(form.get("displayName") || "").trim();
    const referralCode = getLaunchReferralCode();
    setAuthMessage("");

    // Keep validation feedback inside the modal on mobile browsers instead of
    // relying on native constraint popovers that can be easy to miss.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAuthMessage("Saisis une adresse e-mail valide.");
      return;
    }
    if (["login", "signup"].includes(authMode) && password.length < 6) {
      setAuthMessage("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }
    if (authMode === "signup" && !displayName) {
      setAuthMessage("Choisis un nom affiché pour créer ton compte.");
      return;
    }
    if (!supabaseConfigured) {
      setAuthMessage("Supabase n’est pas configuré dans cette version. Vérifie VITE_SUPABASE_URL et la clé publique Supabase, puis redémarre Vite ou relance le déploiement.");
      return;
    }
    setAuthBusy(true);
    try {
      if (authMode === "recovery") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: getAuthRedirectUrl()
        });
        if (error) {
          setAuthMessage(formatAuthError(error));
          return;
        }
        setAuthMessage("Si cette adresse correspond à un compte, un lien de réinitialisation va être envoyé.");
        return;
      }

      if (authMode === "magiclink") {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: {
            emailRedirectTo: getAuthRedirectUrl(),
            shouldCreateUser: false
          }
        });
        if (error) {
          setAuthMessage(formatAuthError(error));
          return;
        }
        setAuthMessage("Si un compte existe pour cette adresse, un lien de connexion à usage unique vient d’être envoyé. Vérifie aussi tes courriers indésirables.");
        return;
      }

      const result = authMode === "login"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: {
              data: {
                display_name: displayName,
                ...(referralCode ? { referral_code: referralCode } : {})
              }
            }
          });
      if (result.error) {
        setAuthMessage(formatAuthError(result.error));
        return;
      }

      if (authMode === "signup" && !result.data.session) {
        setAuthMessage("Compte créé. Vérifie ta boîte e-mail et confirme ton adresse avant de te connecter.");
        return;
      }

      setAuthOpen(false);
      setAuthMode("login");
    } catch (error) {
      setAuthMessage(formatAuthError(error));
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasskeyLogin = async () => {
    if (!supabaseConfigured || authBusy) {
      setAuthMessage("Le service de connexion n’est pas disponible.");
      return;
    }
    setAuthBusy(true);
    setAuthMessage("");
    try {
      const { error } = await supabase.auth.signInWithPasskey();
      if (error) throw error;
      setAuthOpen(false);
      setAuthMessage("");
    } catch (error) {
      setAuthMessage(error?.message || "Connexion par passkey impossible. Essaie le mot de passe ou le lien e-mail.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSocialLogin = async (provider) => {
    if (!supabaseConfigured) {
      setAuthMessage("Supabase n’est pas configuré dans cette version. Vérifie VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY, puis relance le déploiement.");
      return;
    }
    setAuthMessage("");
    setAuthBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: getAuthRedirectUrl()
        }
      });
      if (error) setAuthMessage(formatAuthError(error));
    } catch (error) {
      setAuthMessage(formatAuthError(error));
    } finally {
      setAuthBusy(false);
    }
  };

  const signOut = async () => {
    privateChatGeneration.current += 1;
    setPrivateChatMessages([]);
    setPrivateChatInput("");
    setActivePage("Accueil");
    if (supabaseConfigured) {
      try {
        const { error } = await supabase.auth.signOut();
        if (error) {
          setNotice(formatAuthError(error));
          return;
        }
      } catch (error) {
        setNotice(formatAuthError(error));
        return;
      }
    }
    setSession(null);
    setProfile(null);
    setOwnerAssistantOpen(false);
    setActivePage("Accueil");
  };

  useEffect(() => {
    let cancelled = false;
    const loadAvatar = async () => {
      if (!session?.user?.id || !profile?.avatar_path || !supabaseConfigured) {
        setAvatarUrl("");
        return;
      }
      const { data, error } = await supabase.storage.from("avatars").createSignedUrl(profile.avatar_path, 3600);
      if (!cancelled) setAvatarUrl(error ? "" : data?.signedUrl || "");
    };
    loadAvatar();
    return () => { cancelled = true; };
  }, [session?.user?.id, profile?.avatar_path]);

  const updateProfile = async event => {
    event.preventDefault();
    if (!session || !supabaseConfigured || profileBusy) {
      if (!session) setNotice("Connecte-toi pour modifier ton profil.");
      return;
    }
    const form = new FormData(event.currentTarget);
    const displayName = String(form.get("displayName") || "").trim();
    const username = String(form.get("username") || "").trim().toLowerCase();
    if (!displayName) { setNotice("Le nom affiché ne peut pas être vide."); return; }
    if (username && !/^[a-z0-9_]{3,24}$/.test(username)) {
      setNotice("Le pseudo doit contenir 3 à 24 caractères : lettres minuscules, chiffres ou tiret bas.");
      return;
    }
    setProfileBusy(true);
    try {
      const { data, error } = await runSupabase(supabase.from("profiles")
        .update({ display_name: displayName, username: username || null })
        .eq("id", session.user.id).select("*").single());
      if (error) {
        setNotice(error.code === "23505" ? "Ce pseudo est déjà utilisé. Choisis-en un autre." : formatBackendError(error));
        return;
      }
      setProfile(data);
      setNotice("Ton profil a été mis à jour.");
    } finally { setProfileBusy(false); }
  };

  const uploadAvatar = async event => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || !session || avatarBusy) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setNotice("Choisis une image JPG, PNG ou WebP de 5 Mo maximum.");
      return;
    }
    setAvatarBusy(true);
    try {
      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = session.user.id + "/avatar-" + Date.now() + "." + extension;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, { cacheControl: "3600", contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      const { data, error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", session.user.id).select("*").single();
      if (error) { await supabase.storage.from("avatars").remove([path]); throw error; }
      const oldPath = profile?.avatar_path;
      setProfile(data);
      if (oldPath && oldPath !== path) await supabase.storage.from("avatars").remove([oldPath]);
      setNotice("Photo de profil mise à jour.");
    } catch (error) { setNotice(formatBackendError(error)); }
    finally { setAvatarBusy(false); }
  };

  const handleRecoveryPassword = async event => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const password = String(form.get("newPassword") || "");
    const confirmation = String(form.get("confirmPassword") || "");
    setRecoveryMessage("");

    if (password.length < 8) {
      setRecoveryMessage("Choisis un mot de passe d’au moins 8 caractères.");
      return;
    }
    if (password !== confirmation) {
      setRecoveryMessage("Les deux mots de passe ne correspondent pas.");
      return;
    }
    if (!session || !supabaseConfigured) {
      setRecoveryMessage("Le lien n’a pas créé de session valide. Demande un nouveau lien de récupération.");
      return;
    }

    setRecoveryBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      formElement.reset();
      setRecoveryMode(false);
      setRecoveryMessage("");
      setNotice("Mot de passe modifié avec succès. Tu peux maintenant utiliser CASH ZONE.");
      setActivePage("Profil");
    } catch (error) {
      setRecoveryMessage(formatAuthError(error));
    } finally {
      setRecoveryBusy(false);
    }
  };

  const updatePassword = async event => {
    event.preventDefault();
    if (!session || !supabaseConfigured) {
      setNotice("Connecte-toi pour modifier ton mot de passe.");
      return;
    }

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const password = String(form.get("password") || "");
    const passwordConfirmation = String(form.get("passwordConfirmation") || "");
    if (password !== passwordConfirmation) {
      setNotice("Les deux mots de passe ne correspondent pas.");
      return;
    }

    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setNotice(formatAuthError(error));
        return;
      }
    } catch (error) {
      setNotice(formatAuthError(error));
      return;
    }

    formElement.reset();
    setNotice("Ton mot de passe a été modifié.");
  };

  const sendPrivateChatMessage = async (event, suggestedText = null) => {
    event?.preventDefault?.();
    const text = String(suggestedText ?? privateChatInput).trim();
    if (!text || privateChatBusy || privateChatLoading) return;
    if (!canUseUserAssistant) {
      setNotice("Connecte-toi pour utiliser l’assistant IA.");
      return;
    }
    if (!supabaseConfigured || !privateChatConversationId) {
      setNotice("La conversation sécurisée n’est pas encore prête. Réessaie dans un instant.");
      return;
    }

    const previousMessages = privateChatMessages;
    const requestId = window.crypto?.randomUUID?.();
    if (!requestId) {
      setNotice("Ce navigateur ne permet pas de sécuriser la demande. Mets ton navigateur à jour.");
      return;
    }
    const contextMessages = [
      ...privateChatMessages.slice(-10).map(message => ({
        role: message.role,
        content: message.content.slice(0, 1300)
      })),
      { role: "user", content: text }
    ];
    const generation = privateChatGeneration.current;
    const userId = session.user.id;
    setPrivateChatMessages([...previousMessages, { role: "user", content: text, pending: true }]);
    setPrivateChatInput("");
    setPrivateChatBusy(true);

    try {
      const assistantFunction = isOwner ? "private-chat" : "user-assistant";
      const { data, error } = await supabase.functions.invoke(assistantFunction, {
        body: {
          messages: contextMessages,
          conversation_id: privateChatConversationId,
          request_id: requestId
        }
      });
      if (error) {
        let message = error.message || "La réponse de l’assistant est indisponible.";
        if (error.context instanceof Response) {
          const errorBody = await error.context.json();
          if (typeof errorBody?.error === "string") message = errorBody.error;
        }
        throw new Error(message);
      }
      if (typeof data?.text !== "string" || !data.text.trim()) {
        throw new Error("L’assistant n’a pas renvoyé de réponse.");
      }
      if (privateChatGeneration.current === generation && session?.user.id === userId) {
        const { data: storedMessages, error: historyError } = await supabase
          .from("assistant_messages")
          .select("id, role, content, created_at")
          .eq("conversation_id", privateChatConversationId)
          .order("created_at", { ascending: true })
          .limit(100);
        if (historyError) throw historyError;
        setPrivateChatMessages(storedMessages || [
          ...previousMessages,
          { role: "user", content: text },
          { role: "assistant", content: data.text }
        ]);
      }
    } catch (error) {
      if (privateChatGeneration.current === generation && session?.user.id === userId) {
        setPrivateChatMessages(previousMessages);
        setPrivateChatInput(text);
        setNotice(error?.message || "La connexion à l’assistant a échoué.");
      }
    } finally {
      if (privateChatGeneration.current === generation) setPrivateChatBusy(false);
    }
  };

  const completeMission = async (mission) => {
    if (!session) {
      setAuthOpen(true);
      return;
    }
    if (!supabaseConfigured) {
      setNotice("Impossible de participer : Supabase n’est pas configuré.");
      return;
    }
    if (missionBusyId) return;

    setMissionBusyId(mission.id);
    try {
      const { error } = await callRpc("submit_mission", {
        p_mission: mission.id,
        p_evidence: {}
      });
      if (error) {
        setNotice(formatBackendError(error));
        return;
      }
      setMissionCompletions(completions => [
        ...completions.filter(item => item.mission_id !== mission.id),
        { mission_id: mission.id, status: "PENDING" }
      ]);
      setNotice("Mission soumise pour validation.");
    } catch (error) {
      setNotice(formatBackendError(error));
    } finally {
      setMissionBusyId(null);
    }
  };

  const spinWheel = async (wheelType) => {
    if (!session) {
      setAuthOpen(true);
      return;
    }
    if (!supabaseConfigured) {
      setNotice("Roue indisponible : aucune configuration Supabase chargée.");
      return;
    }
    const { data, error } = await callRpc("spin_wheel", { p_wheel: wheelType });
    if (error) {
      setNotice(formatBackendError(error));
      return;
    }
    setNotice(`Gain : ${data.reward} — ${Number(data.amount)} points`);
    await refreshBalances(session.user.id);
  };

  const convertFree = async (amount) => {
    if (!session) {
      setAuthOpen(true);
      return;
    }
    if (!supabaseConfigured) {
      setNotice("Conversion indisponible : Supabase n’est pas configuré.");
      return;
    }
    const { error } = await callRpc("convert_free_to_poker", { p_free: amount });
    if (error) {
      setNotice(formatBackendError(error));
      return;
    }
    setNotice("Conversion effectuée.");
    await refreshBalances(session.user.id);
  };

  const simulatePokerDeposit = async amount => {
    if (!session) {
      setAuthOpen(true);
      return;
    }
    if (!supabaseConfigured) {
      setNotice("Crédit de démonstration indisponible : Supabase n’est pas configuré.");
      return;
    }
    const { error } = await callRpc("simulate_poker_deposit", {
      p_amount: amount
    });
    if (error) {
      setNotice(formatBackendError(error));
      return;
    }
    setNotice(`${amount} jetons de démonstration ajoutés. Aucun paiement n’a été effectué.`);
    await refreshBalances(session.user.id);
  };

  const playDemoSlots = async () => {
    if (!session) {
      setAuthOpen(true);
      return;
    }
    if (!supabaseConfigured) {
      setNotice("Jeu indisponible : Supabase n’est pas configuré.");
      return;
    }
    setSlotsBusy(true);
    let data;
    let error;
    try {
      ({ data, error } = await callRpc("play_demo_slots"));
    } catch (requestError) {
      setNotice(formatBackendError(requestError));
      return;
    } finally {
      setSlotsBusy(false);
    }
    if (error) {
      setNotice(formatBackendError(error));
      return;
    }
    setSlotsResult(data);
    setNotice(data.payout > 0
      ? `Triple ${data.symbols[0]} ! Gain de ${data.payout} jetons test.`
      : `Pas de combinaison. ${data.bet} jetons test utilisés.`);
    await refreshBalances(session.user.id);
  };

  const requestWithdrawal = async (event) => {
    event.preventDefault();
    if (!session) {
      setAuthOpen(true);
      return;
    }
    const amount = Number(new FormData(event.currentTarget).get("amount"));
    if (!Number.isFinite(amount) || amount <= 0) {
      setNotice("Saisis un montant de retrait supérieur à zéro.");
      return;
    }
    if (!supabaseConfigured) {
      setNotice("Retrait indisponible : Supabase n’est pas configuré.");
      return;
    }
    const { error } = await callRpc("request_withdrawal", { p_amount: amount });
    if (error) {
      setNotice(formatBackendError(error));
      return;
    }
    setNotice("Demande de retrait enregistrée.");
    await refreshBalances(session.user.id);
    const { data, error: historyError } = await runSupabase(supabase
      .from("withdrawals")
      .select("*")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false }));
    if (historyError) setNotice(formatBackendError(historyError));
    else setWithdrawals(data || []);
  };

  const copyReferralLink = async () => {
    if (!profile?.referral_code) {
      setNotice("Aucun code de parrainage n’est disponible.");
      return;
    }
    const referralUrl = getReferralUrl(profile.referral_code);
    try {
      await navigator.clipboard.writeText(referralUrl);
      setNotice("Lien de parrainage copié.");
    } catch (error) {
      setNotice(`Impossible de copier le lien : ${error.message}`);
    }
  };

  const configureWheel = async event => {
    event.preventDefault();
    if (!isOwner || !supabaseConfigured) {
      setNotice("Configuration réservée au propriétaire connecté à Supabase.");
      return;
    }

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const wheel = String(form.get("wheel") || "");
    const dailyLimit = Number(form.get("dailyLimit"));
    const timezone = String(form.get("timezone") || "UTC").trim();
    let rewards;
    try {
      rewards = JSON.parse(String(form.get("rewards") || ""));
    } catch {
      setNotice("Le JSON des récompenses est invalide.");
      return;
    }

    if (!Array.isArray(rewards) || rewards.length === 0 || !timezone || !Number.isInteger(dailyLimit) || dailyLimit < 1) {
      setNotice("Renseignez une limite quotidienne valide et au moins une récompense.");
      return;
    }
    if (rewards.some(reward =>
      !reward.name ||
      !Number.isFinite(Number(reward.amount)) ||
      Number(reward.amount) < 0 ||
      !Number.isFinite(Number(reward.probability)) ||
      Number(reward.probability) < 0
    )) {
      setNotice("Chaque récompense doit avoir un nom, un montant positif ou nul et une probabilité valide.");
      return;
    }

    const { error } = await callRpc("configure_wheel", {
      p_wheel: wheel,
      p_daily_limit: dailyLimit,
      p_timezone: timezone,
      p_rewards: rewards
    });
    if (error) {
      setNotice(formatBackendError(error));
      return;
    }

    const [configResult, rewardsResult] = await Promise.all([
      runSupabase(supabase.from("wheel_configurations").select("*")),
      runSupabase(supabase.from("wheel_rewards").select("*").eq("active", true))
    ]);
    if (configResult.error || rewardsResult.error) {
      setNotice(formatBackendError(configResult.error || rewardsResult.error));
      return;
    }
    setWheelConfigs(configResult.data || []);
    setWheelRewards(rewardsResult.data || []);
    formElement.reset();
    setNotice("Configuration de la roue enregistrée.");
  };

  const saveOwnerMission = async event => {
    event.preventDefault();
    if (!isOwner || !supabaseConfigured) {
      setNotice("Cette action est réservée au propriétaire.");
      return;
    }

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const missionId = String(form.get("missionId") || "") || null;
    const title = String(form.get("title") || "").trim();
    const description = String(form.get("description") || "").trim();
    const reward = Number(form.get("reward"));
    if (!title || !Number.isFinite(reward) || reward < 0) {
      setNotice("Saisissez un titre et une récompense FREE valide.");
      return;
    }

    const activeInput = formElement.querySelector('[name="active"]');
    const { data: missionIdResult, error } = await callRpc("owner_save_mission", {
      p_mission: missionId,
      p_title: title,
      p_description: description,
      p_reward: reward,
      p_active: activeInput ? form.has("active") : true
    });
    if (error) {
      setNotice(formatBackendError(error));
      return;
    }

    const { data, error: loadError } = await runSupabase(
      supabase.from("missions").select("*").eq("id", missionIdResult).single()
    );
    if (loadError) {
      setNotice(`Mission enregistrée, mais impossible de rafraîchir la liste : ${formatBackendError(loadError)}`);
      return;
    }
    setMissions(items => [data, ...items.filter(item => item.id !== data.id)]);
    if (!missionId) formElement.reset();
    setNotice(missionId ? "Mission modifiée." : "Mission publiée.");
  };

  const deleteOwnerMission = async mission => {
    if (!isOwner || !supabaseConfigured) {
      setNotice("Cette action est réservée au propriétaire.");
      return;
    }
    if (!window.confirm(`Supprimer la mission « ${mission.title} » ?`)) return;
    const { error } = await callRpc("owner_delete_mission", { p_mission: mission.id });
    if (error) {
      setNotice(formatBackendError(error));
      return;
    }
    setMissions(items => items.filter(item => item.id !== mission.id));
    setNotice("Mission supprimée.");
  };

  const setOwnerUserRole = async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const userId = String(form.get("userId"));
    const role = String(form.get("role"));
    const { error } = await callRpc("owner_set_user_role", { p_user: userId, p_role: role });
    if (error) {
      setNotice(formatBackendError(error));
      return;
    }
    setOwnerUsers(users => users.map(user => user.user_id === userId ? { ...user, role } : user));
    setNotice("Rôle utilisateur mis à jour.");
  };

  const setOwnerUserSuspended = async event => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const userId = String(form.get("userId"));
    const action = String(event.nativeEvent.submitter?.value || "");
    const suspended = action === "suspend";
    const reason = String(form.get("reason") || "").trim();
    const { error } = await callRpc("owner_set_user_suspended", {
      p_user: userId,
      p_suspended: suspended,
      p_reason: reason
    });
    if (error) {
      setNotice(formatBackendError(error));
      return;
    }
    setOwnerUsers(users => users.map(user => user.user_id === userId ? { ...user, suspended } : user));
    formElement.reset();
    setNotice(suspended ? "Compte suspendu." : "Compte réactivé.");
  };

  const reviewOwnerWithdrawal = async event => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const withdrawalId = String(form.get("withdrawalId"));
    const decision = String(event.nativeEvent.submitter?.value || "");
    const reason = String(form.get("reason") || "").trim();
    const withdrawal = ownerWithdrawals.find(item => item.withdrawal_id === withdrawalId);
    const { error } = await callRpc("owner_review_withdrawal", {
      p_withdrawal: withdrawalId,
      p_decision: decision,
      p_reason: reason
    });
    if (error) {
      setNotice(formatBackendError(error));
      return;
    }
    setOwnerWithdrawals(items => items.map(item =>
      item.withdrawal_id === withdrawalId ? { ...item, status: decision } : item
    ));
    if (decision === "REJECTED" && withdrawal) {
      setOwnerWallets(items => items.map(item =>
        item.user_id === withdrawal.user_id && item.wallet_type === "REWARD"
          ? { ...item, balance: Number(item.balance) + Number(withdrawal.amount_eur) }
          : item
      ));
    }
    formElement.reset();
    setNotice(decision === "APPROVED"
      ? "Demande approuvée pour traitement manuel. Aucun paiement n’a été envoyé."
      : "Demande rejetée et solde REWARD remboursé.");
  };

  const reviewOwnerMission = async event => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const completionId = String(form.get("completionId") || "");
    const decision = String(event.nativeEvent.submitter?.value || "");
    const reason = String(form.get("reason") || "").trim();
    if (!["APPROVED", "REJECTED"].includes(decision) || reason.length < 5 || reason.length > 500) {
      setNotice("Choisis une décision et indique un motif de 5 à 500 caractères.");
      return;
    }

    const { error } = await callRpc("owner_review_mission", {
      p_completion: completionId,
      p_decision: decision,
      p_reason: reason
    });
    if (error) {
      setNotice(formatBackendError(error));
      return;
    }

    setOwnerMissionCompletions(items => items.filter(item => item.id !== completionId));
    setMissionCompletions(items => {
      const completion = ownerMissionCompletions.find(item => item.id === completionId);
      if (!completion || completion.user_id !== session?.user?.id) return items;
      return [
        ...items.filter(item => item.mission_id !== completion.mission_id),
        { mission_id: completion.mission_id, status: decision, created_at: completion.created_at }
      ];
    });
    formElement.reset();
    setNotice(decision === "APPROVED" ? "Mission validée et récompense créditée." : "Mission refusée; le membre peut réessayer.");
  };

  const adjustOwnerWallet = async event => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const userId = String(form.get("userId"));
    const walletType = String(form.get("walletType"));
    const amount = Number(form.get("amount"));
    const reason = String(form.get("reason") || "").trim();
    const { error } = await callRpc("owner_adjust_wallet", {
      p_user: userId,
      p_wallet_type: walletType,
      p_amount: amount,
      p_reason: reason
    });
    if (error) {
      setNotice(formatBackendError(error));
      return;
    }
    const { data, error: walletsError } = await runSupabase(
      supabase.from("wallets").select("user_id,wallet_type,balance")
    );
    if (walletsError) {
      setNotice(`Correction enregistrée, mais le tableau de bord n’a pas pu être rafraîchi : ${formatBackendError(walletsError)}`);
      return;
    }
    setOwnerWallets(data || []);
    formElement.reset();
    setNotice("Correction du portefeuille enregistrée et auditée.");
  };

  const renderHome = () => (
    <>
      <section className="hero hero-feature">
        <div className="hero-copy">
          <p className="eyebrow"><Sparkles size={14} /> TON ESPACE CASH ZONE</p>
          <h1>Chaque action<br /><span>compte.</span></h1>
          <p>Transforme tes activités en récompenses, à ton rythme.</p>
          <div className="hero-actions">
            <button className="primary-button" onClick={() => navigateToPage("Missions")}>
              Explorer les missions <ArrowRight size={17} />
            </button>
            <button className="secondary-button" onClick={() => navigateToPage("Portefeuille")}>
              Mon portefeuille <ArrowUpRight size={16} />
            </button>
            {!session && (
              <button className="secondary-button" onClick={() => setAuthOpen(true)}>
                Se connecter <UserRound size={16} />
              </button>
            )}
          </div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-token">
            <span>cz</span>
            <small>ZONE</small>
          </div>
          <div className="hero-float-card">
            <span className="live-dot" /> REWARDS IN MOTION
          </div>
        </div>
      </section>
      <section className="section-block">
        <div className="section-title">
          <div>
            <p className="eyebrow">VUE D’ENSEMBLE</p>
            <h2>Tes portefeuilles</h2>
          </div>
          <button className="text-link" onClick={() => navigateToPage("Portefeuille")}>
            Tout voir <ChevronRight size={16} />
          </button>
        </div>
        <div className="wallet-summary">
          {Object.entries(wallets).map(([type, amount]) => (
            <button className={`balance-card balance-${type.toLowerCase()}`} key={type} onClick={() => navigateToPage("Portefeuille")}>
              <span className="balance-icon">{type === "FREE" ? <Sparkles /> : type === "POKER" ? <RotateCw /> : <Gift />}</span>
              <span className="balance-label">{type === "FREE" ? "Points gratuits" : type === "POKER" ? "Points poker" : "Récompenses"}</span>
              <strong>{Number(amount).toLocaleString("fr-FR")}</strong>
              <small>{type} <ArrowUpRight size={13} /></small>
            </button>
          ))}
        </div>
      </section>
      <section className="section-block">
        <div className="section-title">
          <div>
            <p className="eyebrow">À DÉCOUVRIR</p>
            <h2>Choisis ton prochain move</h2>
          </div>
        </div>
        <div className="activity-grid">
          {[
            [Target, "Missions", "Actions et récompenses", "Missions"],
            [Play, "Vidéos", "Contenus éducatifs gratuits", "Vidéos"],
            [RotateCw, "La roue", "Récompenses configurées", "Roue"],
            [Cpu, "Casino démo", "Jeux virtuels uniquement", "Casino"],
            [ArrowDownLeft, "Parrainage", "Ton lien personnel", "Parrainage"]
          ].map(([Icon, title, subtitle, page]) => (
            <button className="activity-card" key={title} onClick={() => navigateToPage(page)} aria-label={`Ouvrir ${title}`}>
              <span className="activity-icon"><Icon size={20} /></span>
              <span className="activity-card-copy">
                <strong>{title}</strong>
                <small>{subtitle}</small>
              </span>
              <ChevronRight className="activity-arrow" size={18} />
            </button>
          ))}
        </div>
      </section>
      <AdPlacement />
    </>
  );

  const renderWallet = () => (
    <section className="page-section">
      <div className="page-heading">
        <p className="eyebrow">TES SOLDES, EN UN COUP D’ŒIL</p>
        <h1>Mon portefeuille</h1>
        <p>Garde le contrôle de tes points et de tes récompenses.</p>
      </div>
      {!session && (
        <div className="auth-required-card">
          <LockKeyhole size={19} />
          <div><strong>Connecte-toi pour utiliser ton portefeuille</strong><span>Ton solde et tes opérations apparaîtront ici après connexion.</span></div>
          <button className="primary-button" onClick={() => setAuthOpen(true)}>Se connecter <ArrowRight size={15} /></button>
        </div>
      )}
      <div className="wallet-list">
        {[
          ["FREE", "Points gratuits", "Missions, publicités et parrainage", Sparkles],
          ["POKER", "Points virtuels", "Jeux gratuits uniquement", RotateCw],
          ["REWARD", "Récompenses", "Retraits et avantages", Gift]
        ].map(([type, title, description, Icon]) => (
          <article className={`wallet-card balance-${type.toLowerCase()}`} key={type}>
            <div className="wallet-card-top">
              <span className="balance-icon"><Icon size={20} /></span>
              <span className="wallet-type">{type}</span>
            </div>
            <p>{title}</p>
            <strong>{Number(wallets[type]).toLocaleString("fr-FR")}</strong>
            <small>{description}</small>
          </article>
        ))}
      </div>
      <div className="section-title section-title-spaced">
        <div>
          <p className="eyebrow">MODE DÉMONSTRATION</p>
          <h2>Créditer des jetons virtuels</h2>
        </div>
      </div>
      <div className="conversion-card">
        <div className="conversion-copy">
          <span className="balance-icon"><Sparkles size={19} /></span>
          <div>
            <strong>Dépôt simulé — aucun paiement</strong>
            <small>Jetons sans valeur monétaire, non retirables et non convertibles en récompenses.</small>
          </div>
        </div>
        <div className="conversion-options">
          {[100, 500, 1000].map(amount => (
            <button key={amount} onClick={() => simulatePokerDeposit(amount)} disabled={!session}>
              Ajouter {amount.toLocaleString("fr-FR")} jetons test
            </button>
          ))}
        </div>
      </div>
      <div className="section-title section-title-spaced">
        <div>
          <p className="eyebrow">ÉCHANGE DE POINTS</p>
          <h2>Conversion</h2>
        </div>
        <span className="conversion-rate">100 FREE <ArrowRight size={14} /> 50 POKER</span>
      </div>
      <div className="conversion-card">
        <div className="conversion-copy">
          <span className="balance-icon"><RotateCw size={19} /></span>
          <div><strong>Convertir en points POKER</strong><small>Les points POKER sont réservés au jeu gratuit.</small></div>
        </div>
        <div className="conversion-options">
          {[200, 500, 1000].map(amount => (
            <button key={amount} onClick={() => convertFree(amount)} disabled={!session || wallets.FREE < amount}>
              {amount.toLocaleString("fr-FR")} FREE <ArrowRight size={14} /> {Number(amount / 2).toLocaleString("fr-FR")} POKER
            </button>
        ))}
        </div>
      </div>
      <div className="section-title section-title-spaced">
        <div>
          <p className="eyebrow">ACTIVITÉ RÉCENTE</p>
          <h2>Dernières transactions</h2>
        </div>
      </div>
      <div className="transaction-list">
        {transactions.slice(0, 10).map(transaction => (
          <div key={transaction.id}>
            <span className="transaction-mark"><ArrowUpRight size={16} /></span>
            <div className="transaction-description"><strong>{transaction.kind}</strong><small>{new Date(transaction.created_at).toLocaleDateString("fr-FR")}</small></div>
            <strong className={Number(transaction.amount) < 0 ? "amount-negative" : "amount-positive"}>
              {Number(transaction.amount) > 0 ? "+" : ""}{Number(transaction.amount).toLocaleString("fr-FR")} <small>{transaction.wallet_type}</small>
            </strong>
          </div>
        ))}
        {transactions.length === 0 && <div className="empty-state"><Wallet size={22} /><span>Aucune transaction enregistrée.</span></div>}
      </div>
    </section>
  );

  const renderWheel = () => (
    <section className="page-section">
      <div className="page-heading">
        <p className="eyebrow">UN PETIT EXTRA AU QUOTIDIEN</p>
        <h1>La roue des récompenses</h1>
        <p>{session ? "Une participation est disponible lorsque la roue est configurée." : "Connecte-toi pour jouer avec les points de ton compte."}</p>
      </div>
      {["FREE", "POKER"].map(type => {
        const config = wheelConfigs.find(item => item.wheel_type === type);
        const rewards = wheelRewards.filter(item => item.wheel_type === type);
        const probabilityTotal = Math.round(
          rewards.reduce((sum, reward) => sum + Number(reward.probability), 0) * 100
        ) / 100;
        const ready = Boolean(config && rewards.length && probabilityTotal === 100);
        return (
          <article className={`wheel-card wheel-${type.toLowerCase()}`} key={type}>
            <div className="wheel-card-copy">
              <span className="wheel-icon"><RotateCw size={24} /></span>
              <div>
                <p className="eyebrow">CASH ZONE · {type}</p>
                <h2>Roue {type}</h2>
                <p>{ready
                ? `Participation quotidienne : ${config.daily_limit}`
                : "Configuration des récompenses en attente"}</p>
              </div>
            </div>
            <button className="primary-button" disabled={!ready} onClick={() => spinWheel(type)}>
              {ready ? "Faire tourner" : "Indisponible"}
            </button>
          </article>
        );
      })}
    </section>
  );

  const renderVideos = () => (
    <section className="page-section">
      <div className="page-heading">
        <p className="eyebrow">APPRENDRE À TON RYTHME</p>
        <h1>Vidéos gratuites</h1>
        <p>Des ressources éducatives accessibles librement. Le visionnage ne génère pas de points CASH ZONE.</p>
      </div>
      <section className="free-video-section" aria-labelledby="free-videos-heading">
        <div className="section-title">
          <div><p className="eyebrow">CONTENUS ÉDITORIAUX</p><h2 id="free-videos-heading">Choisis un sujet</h2></div>
          <span className="free-video-badge">GRATUIT · SANS COMPTE</span>
        </div>
        <div className="free-video-grid">
          {FREE_VIDEO_TOPICS.map(({ title, description, search }) => (
            <article className="free-video-card" key={title}>
              <span className="free-video-icon"><Play size={18} fill="currentColor" /></span>
              <div className="free-video-copy"><h3>{title}</h3><p>{description}</p></div>
              <a
                className="secondary-button free-video-link"
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(search)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Rechercher des vidéos gratuites : ${title} sur YouTube`}
              >
                Regarder <ArrowUpRight size={15} />
              </a>
            </article>
          ))}
        </div>
        <p className="free-video-disclaimer">Les résultats sont fournis par YouTube. CASH ZONE n'enregistre pas les visionnages et n'accorde aucune récompense pour ces contenus.</p>
      </section>
      <div className="free-points-note">
        <CircleHelp size={18} />
        <p><strong>À distinguer des vidéos publicitaires rémunérées.</strong> Ces dernières nécessitent un partenaire approuvé et une validation serveur ; elles ne sont pas encore activées.</p>
        <button type="button" className="text-link" onClick={() => navigateToPage("Gains")}>Voir l’état des gains <ArrowRight size={15} /></button>
      </div>
    </section>
  );

  const renderMissions = () => {
    const activeMissions = missions.filter(mission => mission.active || isOwner);
    const getCompletion = mission => missionCompletions.find(item => item.mission_id === mission.id);
    const filteredMissions = activeMissions.filter(mission => {
      const status = getCompletion(mission)?.status;
      if (missionFilter === "available") return status !== "PENDING" && status !== "APPROVED";
      if (missionFilter === "pending") return status === "PENDING";
      if (missionFilter === "approved") return status === "APPROVED";
      return true;
    });
    const missionFilters = [
      ["all", "Toutes"],
      ["available", "À faire"],
      ["pending", "En attente"],
      ["approved", "Validées"]
    ];

    return (
      <section className="page-section">
        <div className="page-heading">
          <p className="eyebrow">PASSE À L’ACTION</p>
          <h1>Missions</h1>
          <p>Découvre les actions disponibles, suis leur validation et consulte tes récompenses.</p>
        </div>


        <AdPlacement />
        <OfferwallGG authenticated={Boolean(session)} />

        <div className="mission-list-heading">
          <div><p className="eyebrow">TES OPPORTUNITÉS</p><h2>Missions disponibles</h2></div>
          {session && <span className="mission-count">{activeMissions.length} mission{activeMissions.length === 1 ? "" : "s"}</span>}
        </div>
        {!session ? (
          <div className="auth-required-card">
            <LockKeyhole size={19} />
            <div><strong>Connecte-toi pour participer aux missions</strong><span>Les missions et leur validation sont liées à ton compte.</span></div>
            <button className="primary-button" onClick={() => setAuthOpen(true)}>Se connecter <ArrowRight size={15} /></button>
          </div>
        ) : (
          <>
            <div className="mission-filters" role="group" aria-label="Filtrer les missions">
              {missionFilters.map(([value, label]) => {
                const count = value === "all" ? activeMissions.length : activeMissions.filter(mission => {
                  const status = getCompletion(mission)?.status;
                  if (value === "available") return status !== "PENDING" && status !== "APPROVED";
                  return status === value.toUpperCase();
                }).length;
                return (
                  <button
                    className={missionFilter === value ? "active" : ""}
                    key={value}
                    type="button"
                    aria-pressed={missionFilter === value}
                    onClick={() => setMissionFilter(value)}
                  >
                    {label}<span>{count}</span>
                  </button>
                );
              })}
            </div>
            {activeMissions.length === 0 ? (
              <div className="empty-state"><Target size={24} /><strong>Aucune mission pour le moment</strong><span>Reviens bientôt pour découvrir les prochaines opportunités.</span></div>
            ) : filteredMissions.length === 0 ? (
              <div className="empty-state"><CircleCheck size={24} /><strong>Aucune mission dans cette catégorie</strong><span>Choisis un autre filtre pour consulter tes missions.</span></div>
            ) : filteredMissions.map(mission => {
              const completion = getCompletion(mission);
              const completed = completion?.status === "PENDING" || completion?.status === "APPROVED";
              const statusLabel = completion?.status === "PENDING"
                ? "EN ATTENTE"
                : completion?.status === "APPROVED"
                  ? "VALIDÉE"
                  : completion?.status === "REJECTED"
                    ? "À REFAIRE"
                    : "DISPONIBLE";
              return (
                <article className="list-card mission-card" key={mission.id}>
                  <span className="mission-icon"><Target size={20} /></span>
                  <div className="mission-content">
                    <div className="mission-meta">
                      <span>MISSION</span>
                      <span className={`mission-status status-${(completion?.status || "AVAILABLE").toLowerCase()}`}>
                        {completion?.status === "PENDING" ? <Clock3 size={12} /> : completion?.status === "APPROVED" ? <CircleCheck size={12} /> : null}
                        {statusLabel}
                      </span>
                    </div>
                    <h3>{mission.title}</h3>
                    <p>{mission.description}</p>
                    <small className="mission-reward"><Sparkles size={14} /> {Number(mission.reward_free).toLocaleString("fr-FR")} FREE après validation</small>
                  </div>
                  <button className="secondary-button" disabled={completed || missionBusyId === mission.id} onClick={() => completeMission(mission)}>
                    {missionBusyId === mission.id ? "Envoi…" : completion?.status === "APPROVED" ? "Validée" : completed ? "En attente" : completion?.status === "REJECTED" ? "Réessayer" : "Participer"} <ArrowRight size={15} />
                  </button>
                </article>
              );
            })}
          </>
        )}
      </section>
    );
  };

  const renderEarnings = () => (
    <section className="page-section">
      <div className="page-heading">
        <p className="eyebrow">TÂCHES & RÉCOMPENSES</p>
        <h1>Gains réels</h1>
        <p>Consulte l’état des vidéos et tâches rémunérées prévues pour Cash Zone.</p>
      </div>

      <article className="earnings-readiness-card" role="status">
        <span className="earnings-readiness-icon"><LockKeyhole size={21} /></span>
        <div>
          <span className="earnings-status-label">PROGRAMME EN PRÉPARATION</span>
          <h2>Les gains en argent réel ne sont pas encore activés</h2>
          <p>Ils resteront indisponibles tant qu’un partenaire publicitaire, un prestataire de paiement et les validations légales ne seront pas configurés.</p>
        </div>
      </article>
      <AdPlacement variant="banner" />

      <div className="earnings-list-heading">
        <div><p className="eyebrow">AUCUNE RÉCOMPENSE SIMULÉE</p><h2>Activités rémunérées prévues</h2></div>
      </div>
      <div className="earnings-task-list">
        {[
          ["Regarder une vidéo partenaire", "La vue devra être confirmée par le fournisseur publicitaire.", "Fournisseur à configurer"],
          ["Réaliser une tâche partenaire", "La complétion devra être confirmée côté serveur.", "Partenaire à configurer"]
        ].map(([title, description, status]) => (
          <article className="earnings-task-card" key={title}>
            <span className="earnings-task-icon"><Play size={18} /></span>
            <div className="earnings-task-copy"><h3>{title}</h3><p>{description}</p></div>
            <button type="button" className="secondary-button" disabled>{status}</button>
          </article>
        ))}
      </div>

      <article className="payout-readiness-card">
        <div><p className="eyebrow">VERSEMENTS</p><h2>Moyens envisagés</h2></div>
        <p>Virement, PayPal, Wero et Paysafecard sont des options à vérifier avec les fournisseurs. Aucun moyen de paiement n’est connecté et aucun versement n’est possible actuellement.</p>
      </article>

      <div className="free-points-note">
        <Sparkles size={18} />
        <p><strong>Les missions disponibles aujourd’hui rapportent uniquement des points FREE</strong>, après validation. Ils ne constituent pas de l’argent et ne sont pas convertibles en espèces.</p>
        <button type="button" className="text-link" onClick={() => navigateToPage("Missions")}>Voir les missions FREE <ArrowRight size={15} /></button>
      </div>
    </section>
  );

  const renderProfile = () => (
    <section className="page-section">
      <button className="text-link profile-back-link" onClick={() => setActivePage("Accueil")}>
        <ArrowLeft size={15} /> Retour à l’accueil
      </button>
      <div className="page-heading">
        <p className="eyebrow">TON COMPTE CASH ZONE</p>
        <h1>Mon profil</h1>
        <p>Gère tes informations et la sécurité de ton compte.</p>
      </div>
      {!session ? (
        <div className="profile-signed-out">
          <div className="empty-state"><UserRound size={25} /><strong>Tu n’es pas connecté</strong><span>Connecte-toi pour consulter et gérer ton profil.</span><button className="primary-button" onClick={() => setAuthOpen(true)}>Se connecter <ArrowRight size={16} /></button></div>
        </div>
      ) : (
        <>
          <article className="profile-identity-card">
            {avatarUrl ? <img className="profile-large-avatar profile-avatar-image" src={avatarUrl} alt="Photo de profil" /> : <span className="profile-large-avatar">{profile?.display_name?.charAt(0)?.toUpperCase() || session.user.email?.charAt(0)?.toUpperCase() || "C"}</span>}
            <div className="profile-identity-copy">
              <p className="eyebrow">PROFIL PERSONNEL</p>
              <h2>{profile?.display_name || "Compte Cash Zone"}</h2>
              <span>{session.user.email}</span>
            </div>
            <span className={`profile-role ${isOwner ? "profile-role-owner" : ""}`}>{isOwner ? <><Crown size={13} /> OWNER</> : "MEMBRE"}</span>
          </article>

          <article className="profile-panel profile-shortcuts-panel">
            <div className="profile-panel-heading">
              <span className="profile-panel-icon"><Gift size={18} /></span>
              <div><h2>Accès rapides</h2><p>Retrouve tes espaces et tes outils depuis ton profil.</p></div>
            </div>
            <div className="profile-action-grid">
              {[
                ["Portefeuille", Wallet, "Portefeuille"],
                ["Missions", Target, "Missions"],
                ["Parrainage", Users, "Parrainage"],
                ["Roue de la fortune", RotateCw, "Roue"],
                ["Mes gains", Banknote, "Gains"],
                ["Pronostics IA", Sparkles, "Pronos"],
                ["Assistant IA", MessageCircle, "Assistant"],
                ["Tous les services", Gift, "Plus"],
                ...(isOwner ? [
                  ["Espace OWNER", Crown, "Espace OWNER"],
                  ["Command Center IA", Cpu, "AI Command Center"],
                  ["Clés et connexions", LockKeyhole, "Clés & accès"]
                ] : [])
              ].map(([label, Icon, destination]) => (
                <button key={destination} type="button" className="profile-action-button" onClick={() => navigateToPage(destination)}>
                  <Icon size={17} /><span>{label}</span><ChevronRight size={15} />
                </button>
              ))}
            </div>
          </article>

          <div className="profile-grid">
            <article className="profile-panel">
              <div className="profile-panel-heading">
                <span className="profile-panel-icon"><UserRound size={18} /></span>
                <div><h2>Informations personnelles</h2><p>Modifie ton pseudo, ton nom et ta photo de profil.</p></div>
              </div>
              {profile ? (
                <form className="profile-form" onSubmit={updateProfile}>
                  <label>Pseudo unique<input name="username" defaultValue={profile.username || ""} minLength="3" maxLength="24" pattern="[a-z0-9_]{3,24}" autoCapitalize="none" autoCorrect="off" placeholder="ex. cashzone_93" /></label>
                  <small className="profile-field-hint">3 à 24 caractères : lettres minuscules, chiffres et tiret bas.</small>
                  <label>Nom affiché<input name="displayName" defaultValue={profile.display_name || ""} maxLength="60" autoComplete="nickname" required /></label>
                  <label>Photo de profil<input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadAvatar} disabled={avatarBusy} /></label>
                  <small className="profile-field-hint">{avatarBusy ? "Envoi de la photo…" : "JPG, PNG ou WebP · 5 Mo maximum · photo privée."}</small>
                  <label>Identifiant CASH ZONE<span className="profile-readonly">{session.user.id}</span></label>
                  <label>Adresse e-mail<span className="profile-readonly"><Mail size={15} />{session.user.email}</span></label>
                  <button className="primary-button" type="submit" disabled={profileBusy}><Save size={16} /> {profileBusy ? "Enregistrement…" : "Enregistrer le profil"}</button>
                </form>
              ) : <p className="profile-loading">Chargement des informations du compte…</p>}
            </article>

            <article className="profile-panel">
              <div className="profile-panel-heading">
                <span className="profile-panel-icon"><LockKeyhole size={18} /></span>
                <div><h2>Sécurité</h2><p>Choisis un nouveau mot de passe.</p></div>
              </div>
              <form className="profile-form" onSubmit={updatePassword}>
                <label>Nouveau mot de passe<input name="password" type="password" minLength="6" autoComplete="new-password" placeholder="6 caractères minimum" required /></label>
                <label>Confirmer le mot de passe<input name="passwordConfirmation" type="password" minLength="6" autoComplete="new-password" placeholder="Répète le nouveau mot de passe" required /></label>
                <button className="secondary-button" type="submit"><LockKeyhole size={16} /> Modifier le mot de passe</button>
              </form>
            </article>
            <PasskeyPanel />
            <AccountMfaPanel />
          </div>

          <article className="profile-logout-panel">
            <div><h2>Session</h2><p>Tu peux te déconnecter de cet appareil à tout moment.</p></div>
            <button type="button" className="logout-button" onClick={signOut}><LogOut size={17} /> Se déconnecter</button>
          </article>
        </>
      )}
    </section>
  );

  const renderCasino = () => (
    <section className="page-section">
      <div className="page-heading">
        <p className="eyebrow">JEUX ET DIVERTISSEMENT</p>
        <h1>Casino</h1>
        <p>Les jeux disponibles sont clairement séparés des services en argent réel.</p>
      </div>
      <div className="plus-grid">
        <article className="plus-card">
          <h3>Machine à sous — démonstration</h3>
          <p>Jeu fictif avec jetons POKER de démonstration, sans valeur monétaire.</p>
          <div className="catalog-status">
            <span>Solde : {Number(wallets.POKER).toLocaleString("fr-FR")} jetons test</span>
            <div className="slot-reels" aria-live="polite" aria-label="Résultat du dernier tour">
              {(slotsResult?.symbols || ["?", "?", "?"]).map((symbol, index) => <span key={index}>{symbol}</span>)}
            </div>
            {slotsResult && <small>{slotsResult.payout > 0 ? `Gain net : ${slotsResult.net_change} jetons` : `Perte : ${slotsResult.bet} jetons`}</small>}
            <button className="primary-button" disabled={!session || slotsBusy || wallets.POKER < 10} onClick={playDemoSlots}>
              {slotsBusy ? "En cours…" : "Jouer pour 10 jetons test"}
            </button>
            {wallets.POKER < 10 && <small>Ajoute des jetons de démonstration depuis ton portefeuille pour jouer.</small>}
            <small>Aucun paiement, aucune valeur monétaire et aucun retrait.</small>
          </div>
        </article>
        <article className="plus-card">
          <h3>Poker gratuit</h3>
          <p>Texas Hold’em via un prestataire externe à sélectionner et configurer.</p>
          <div className="catalog-status">
            <span>Prestataire : {pokerProviderConfig.provider}</span>
            <button className="primary-button" disabled={pokerProviderConfig.provider === "not_configured"} onClick={() => openPokerTable("FREE")}>
              {pokerProviderConfig.provider === "not_configured" ? "Prestataire requis" : "Préparer une table"}
            </button>
          </div>
        </article>
        <article className="plus-card">
          <h3>Poker avec argent réel</h3>
          <p>Fonction indisponible tant que les autorisations, contrôles et prestataires ne sont pas validés.</p>
          <span className="status disabled">ARGENT RÉEL DÉSACTIVÉ</span>
        </article>
      </div>
    </section>
  );

  const renderReferral = () => (
    <section className="page-section">
      <div className="page-heading">
        <p className="eyebrow">INVITE ET GAGNE</p>
        <h1>Parrainage</h1>
        <p>Partage ton lien personnel. Les commissions ne sont comptabilisées que sur les revenus éligibles effectivement vérifiés.</p>
      </div>
      <article className="plus-card">
        <h3>Mon lien de parrainage</h3>
        <p>{profile?.referral_code ? "Ton lien personnel est prêt à être partagé." : "Connecte-toi pour obtenir ton lien personnel."}</p>
        <div className="catalog-status">
          <code>{profile?.referral_code ? getReferralUrl(profile.referral_code) : "Lien indisponible"}</code>
          <button type="button" className="primary-button" disabled={!session || !profile?.referral_code} onClick={copyReferralLink}>
            Copier mon lien <Copy size={15} />
          </button>
        </div>
        <small>Le filleul doit s’inscrire avec ce lien pour rattacher le parrainage à ton compte.</small>
      </article>
    </section>
  );

  const renderPlus = () => {
    const items = [
      ["Missions", "Découvrir les missions disponibles et leur validation", "Missions"],
      ["Vidéos gratuites", "Contenus éducatifs sans récompense", "Vidéos"],
      ["Publicités rémunérées", "En attente d’un partenaire publicitaire approuvé", "Gains"],
      ["Parrainage", "Lien unique et commissions proportionnelles aux revenus vérifiés", "Parrainage"],
      ["Roue de la fortune", "Consulter la roue et ses règles de récompense", "Roue"],
      ["Machine à sous", "Jeu de démonstration avec jetons POKER sans valeur monétaire", "Casino"],
      ["Poker gratuit", "Texas Hold’em avec points POKER — prestataire whitelabel à sélectionner", "Casino"],
      ["Poker réel", "WhiteCasino à valider — jeu et paiements réels désactivés", "Casino"],
      ["Retraits", "Consulter le portefeuille et les opérations disponibles", "Portefeuille"],
      ["Historique", "Toutes les transactions", "Portefeuille"],
      ["CASH ZONE MAIL", "Messagerie interne et passerelle e-mail externe", "Cash Zone Mail"],
      ["Pronostics IA", "Analyses indicatives et sources vérifiables", "Pronos"],
      ["Laboratoire crypto", "Simulations éducatives sans valeur monétaire", "Crypto"],
      ["Mes gains", "Activité et récompenses", "Gains"],
      ["Mon profil", "Compte, sécurité et préférences", "Profil"],
      ...(isOwner ? [["Assistant OWNER", "Ouvrir le volet de pilotage et de demandes à l’agent", "owner-assistant"]] : []),
      ...(canUseUserAssistant ? [["Assistant IA", "Aide et réponses pour utiliser CASH ZONE", "Assistant"]] : []),
      ...(isOwner ? [
        ["Gestionnaire IA", "Centre de contrôle complet : bots, modèles, mémoire, automatisations et sécurité", "AI Command Center"],
        ...Object.entries(AI_DASHBOARD_ROUTES).map(([label]) => [
          `Tableau OWNER · ${label}`,
          "Accès direct à cette page de pilotage, réservé au compte OWNER",
          label
        ]),
        ["Memory Cloud", "Gestionnaire multi-comptes Blomp, mémoire et sauvegardes", "Memory Cloud"],
        ["Clés et accès", "État des intégrations et configuration sécurisée", "Clés & accès"],
        ["Espace OWNER", "Gestion et suivi de la plateforme", "Espace OWNER"]
      ] : []),
      ["Support", "Assistance et notifications", "Assistant"]
    ];
    return (
      <section className="page-section">
        <div className="page-heading">
          <p className="eyebrow">TOUT AU MÊME ENDROIT</p>
          <h1>Plus</h1>
          <p>Découvre les services et leur disponibilité actuelle.</p>
        </div>
        <div className="plus-grid">
          {items.map(([title, description, destination]) => (
            <article className="plus-card" key={title}>
              <h3>{title}</h3>
              <p>{description}</p>
              {destination && (
                <button
                  type="button"
                  className="secondary-button plus-card-open"
                  onClick={() => {
                    if (destination === "owner-assistant") {
                      setOwnerAssistantOpen(true);
                    } else {
                      navigateToPage(destination);
                    }
                  }}
                  aria-label={`Ouvrir ${title}`}
                >
                  Ouvrir <ArrowRight size={15} />
                </button>
              )}
              {title === "Poker gratuit" && (
                <div className="catalog-status">
                  <span>Texas Hold’em · Tournois · Tables privées</span>
                  <span>Prestataire : {pokerProviderConfig.provider}</span>
                  <button
                    className="primary-button"
                    disabled={pokerProviderConfig.provider === "not_configured"}
                    onClick={() => openPokerTable("FREE")}
                  >
                    {pokerProviderConfig.provider === "not_configured" ? "Prestataire requis" : "Préparer une table"}
                  </button>
                  {pokerProviderConfig.provider === "not_configured" && (
                    <small>Le jeu gratuit nécessite lui aussi un prestataire whitelabel configuré.</small>
                  )}
                </div>
              )}
              {title === "Machine à sous" && (
                <div className="catalog-status">
                  <span>Mise fixe : 10 jetons POKER · 3 symboles identiques : 50 jetons</span>
                  <span>Solde : {Number(wallets.POKER).toLocaleString("fr-FR")} jetons test</span>
                  <div className="slot-reels" aria-live="polite" aria-label="Résultat du dernier tour">
                    {(slotsResult?.symbols || ["?", "?", "?"]).map((symbol, index) => (
                      <span key={index}>{symbol}</span>
                    ))}
                  </div>
                  {slotsResult && (
                    <small>
                      Dernier tour : {slotsResult.payout > 0
                        ? `gain net de ${slotsResult.net_change} jetons`
                        : `-${slotsResult.bet} jetons`}
                    </small>
                  )}
                  <button
                    className="primary-button"
                    disabled={!session || slotsBusy || wallets.POKER < 10}
                    onClick={playDemoSlots}
                  >
                    {slotsBusy ? "En cours…" : "Jouer pour 10 jetons test"}
                  </button>
                  {wallets.POKER < 10 && <small>Ajoute des jetons de démonstration depuis ton portefeuille pour jouer.</small>}
                  <small>Jeu fictif : aucun paiement, aucune valeur monétaire et aucun retrait.</small>
                </div>
              )}
              {title === "Vidéo publicitaire" && (
                <div className="catalog-status">
                  <span className="status disabled">EN ATTENTE D’UN PRESTATAIRE PUBLICITAIRE</span>
                  <small>Aucun visionnage ni récompense n’est simulé sans vérification du fournisseur.</small>
                </div>
              )}
              {title === "Poker réel" && (
                <div className="catalog-status">
                  <span>Prestataire envisagé : {pokerProviderConfig.realMoneyProviderCandidate}</span>
                  <span>Statut : validation réglementaire et intégration technique requises</span>
                  <span className="status disabled">ARGENT RÉEL DÉSACTIVÉ</span>
                </div>
              )}
              {title === "Retraits" && (
                <>
                  <form onSubmit={requestWithdrawal} className="inline-form">
                    <input name="amount" type="number" min="0.000001" step="0.000001" placeholder={`Montant en ${COMPLIANCE_CONFIG.withdrawalCurrency}`} required />
                    <button>Demander</button>
                  </form>
                  <div className="transaction-list">
                    {withdrawals.map(withdrawal => (
                      <div key={withdrawal.id}>
                        <span>{withdrawal.status}</span>
                        <strong>{Number(withdrawal.amount_eur).toLocaleString("fr-FR")} €</strong>
                      </div>
                    ))}
                    {withdrawals.length === 0 && <small>Aucune demande de retrait.</small>}
                  </div>
                </>
              )}
              {title === "Parrainage" && (
                <div className="catalog-status">
                  <code>{profile?.referral_code ? getReferralUrl(profile.referral_code) : "Connectez-vous pour obtenir un lien"}</code>
                  <button type="button" className="primary-button" disabled={!session || !profile?.referral_code} onClick={copyReferralLink}>
                    Copier mon lien <Copy size={15} />
                  </button>
                  <small>Le filleul doit s’inscrire avec ce lien pour rattacher le parrainage.</small>
                </div>
              )}
              {title === "Historique" && (
                <div className="transaction-list">
                  {transactions.slice(0, 8).map(transaction => (
                    <div key={transaction.id}>
                      <span>{transaction.kind}</span>
                      <strong>{Number(transaction.amount).toLocaleString("fr-FR")} {transaction.wallet_type}</strong>
                    </div>
                  ))}
                  {transactions.length === 0 && <small>Aucune transaction.</small>}
                </div>
              )}
            </article>
          ))}
        </div>
      </section>
    );
  };

  const submitOwnerAgentTask = async event => {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!isOwner || !session?.access_token) {
      setNotice("Connecte-toi au compte OWNER pour utiliser cet agent.");
      return;
    }
    if (!supabaseConfigured || ownerAgentBusy) {
      setNotice("Le service sécurisé de l'agent n'est pas disponible.");
      return;
    }
    const form = new FormData(formElement);
    const prompt = String(form.get("prompt") || "").trim();
    const category = String(form.get("category") || "GENERAL");
    if (prompt.length < 2 || prompt.length > 5000) {
      setNotice("La demande doit contenir entre 2 et 5000 caractères.");
      return;
    }
    setOwnerAgentBusy(true);
    setOwnerAgentReply("");
    setNotice("L'agent OWNER analyse ta demande…");
    try {
      const { data: agentData, error: agentError } = await supabase.functions.invoke(
        "owner-control-agent", { body: { message: `[Catégorie: ${category}] ${prompt}` } }
      );
      if (agentError) {
        let message = agentError.message || "Le service sécurisé a refusé la demande.";
        if (agentError.context instanceof Response) {
          try {
            const errorBody = await agentError.context.clone().json();
            if (typeof errorBody?.error === "string") message = errorBody.error;
          } catch {
            // Keep the safe generic message when the server response is not JSON.
          }
        }
        setNotice(`Agent OWNER : ${message}`);
        return;
      }
      if (!agentData?.text) {
        setNotice("Agent OWNER : le serveur n’a pas renvoyé de réponse exploitable.");
        return;
      }
      setOwnerAgentReply(agentData.text);
      const { data: task, error: taskError } = await runSupabase(supabase
        .from("owner_agent_tasks")
        .insert({ owner_id: session.user.id, title: prompt.slice(0, 100), prompt, category,
          status: "REQUESTED", result: agentData.text })
        .select("*").single());
      if (!taskError && task) setOwnerAgentTasks(tasks => [task, ...tasks]);
      formElement.reset();
      setNotice(taskError ? "Réponse reçue. Son historique n'a pas pu être enregistré."
        : "L'agent OWNER a répondu en mode lecture seule.");
    } catch (error) {
      setNotice(error?.message || "Impossible de joindre l'agent OWNER.");
    } finally {
      setOwnerAgentBusy(false);
    }
  };

  const renderOwner = () => {
    if (!isOwner) {
      return (
        <section className="page-section">
          <div className="page-heading">
            <p className="eyebrow">ZONE PRIVÉE</p>
            <h1>Accès refusé</h1>
          </div>
          <div className="empty-state"><ShieldCheck size={24} /><strong>Cette zone est réservée au propriétaire.</strong></div>
        </section>
      );
    }

    const totalBonus = ownerBonuses.reduce(
      (sum, bonus) => sum + Number(bonus.bonus_amount || 0),
      0
    );
    const pendingWithdrawals = ownerWithdrawals.filter(item => item.status === "PENDING");
    const filteredOwnerUsers = ownerUsers.filter(user =>
      `${user.display_name || ""} ${user.email || ""} ${user.role}`.toLowerCase().includes(ownerSearch.trim().toLowerCase())
    );
    const walletBalance = (userId, walletType) => Number(
      ownerWallets.find(item => item.user_id === userId && item.wallet_type === walletType)?.balance || 0
    );

    const linkOwnerTelegram = async botId => {
      const telegram = window.Telegram?.WebApp;
      const initData = typeof telegram?.initData === "string" ? telegram.initData : "";
      if (!session?.access_token || !isOwner) {
        setOwnerTelegramLinkMessage("Connecte-toi avec le compte OWNER existant.");
        return;
      }
      if (!initData) {
        setOwnerTelegramLinkMessage("Ouvre CASH ZONE depuis le bot Telegram officiel, puis relance l’association.");
        return;
      }
      setOwnerTelegramLinkBusy(true);
      setOwnerTelegramLinkMessage("");
      try {
        const { data, error } = await supabase.functions.invoke("link-owner-telegram", {
          body: { initData, botId }
        });
        if (error) throw error;
        if (!data?.linked) throw new Error("L’association Telegram n’a pas été confirmée par le serveur.");
        setOwnerTelegramLinkMessage(`@${botId === "agent_cashbot" ? "Agent_cashbot" : "Czfr65bot"} associé au compte OWNER existant. Aucun rôle ni portefeuille n’a été modifié.`);
      } catch (error) {
        let message = error?.message;
        if (typeof error?.context?.clone === "function") {
          try {
            const responseBody = await error.context.clone().json();
            if (typeof responseBody?.error === "string") message = responseBody.error;
          } catch { /* Utiliser le message générique si la réponse n'est pas du JSON. */ }
        }
        setOwnerTelegramLinkMessage(
          typeof message === "string" && message.length < 240
            ? message
            : "Association refusée. Vérifie la session OWNER, la MFA AAL2 et le bot Telegram sélectionné."
        );
      } finally {
        setOwnerTelegramLinkBusy(false);
      }
    };

    return (
      <section className="page-section owner-console">
        <header className="owner-command-hero">
          <div className="owner-command-grid" aria-hidden="true" />
          <div className="owner-command-topline">
            <p><ShieldCheck size={15} /> CASH ZONE <span>/</span> HOLDING GROUP</p>
            <span className="owner-live-status"><i /> ENVIRONNEMENT PRIVÉ</span>
          </div>
          <div className="owner-command-copy">
            <p className="owner-overline">OWNER INTELLIGENCE · {new Date().getFullYear()}</p>
            <h1>Command<span>Center</span></h1>
            <p>Pilotage centralisé des opérations, des membres et de l’écosystème CASH ZONE.</p>
          </div>
          <div className="owner-command-footer">
            <span><small>SESSION SÉCURISÉE</small><strong>{profile?.display_name || "OWNER"}</strong></span>
            <span><small>CONTRÔLE D’ACCÈS</small><strong>IDENTITÉ VÉRIFIÉE</strong></span>
            <span className="owner-command-mark"><Crown size={25} /></span>
          </div>
        </header>

        <article className="owner-panel owner-manager-launch">
          <div className="owner-panel-heading">
            <div><span className="owner-panel-index">00.1</span><h2>Manager avancé</h2></div>
            <span className="status">CONSOLE INTERACTIVE</span>
          </div>
          <p className="owner-panel-description">Ouvre le poste de pilotage dédié : équipes IA, tâches persistées, file OWNER, services et sécurité.</p>
          <button type="button" className="primary-button" onClick={() => {
            const managerUrl = new URL(window.location.href);
            managerUrl.searchParams.set("owner", "1");
            window.location.assign(managerUrl.toString());
          }}>Ouvrir le manager OWNER <ArrowRight size={15} /></button>
        </article>

        <article className="owner-panel owner-telegram-link-panel">
          <div className="owner-panel-heading">
            <div><span className="owner-panel-index">00.2</span><h2>Liaison Telegram OWNER</h2></div>
            <span className="status">MFA AAL2 REQUISE</span>
          </div>
          <p className="owner-panel-description">
            Associe un compte Telegram vérifié à cette identité OWNER existante. L’opération est signée côté Telegram et contrôlée côté serveur avec le token du bot sélectionné. Elle ne crée aucun compte, ne change aucun rôle et ne déplace aucun portefeuille.
          </p>
          <div className="owner-mail-status-grid">
            <div className="owner-mail-status-item"><span>BOT PRINCIPAL</span><strong>@Agent_cashbot</strong><small>Accès par défaut et nouveaux utilisateurs</small></div>
            <div className="owner-mail-status-item"><span>BOT DE CONTINUITÉ</span><strong>@Czfr65bot</strong><small>Compatibilité des liens existants</small></div>
            <div className="owner-mail-status-item"><span>PROTECTION</span><strong>HMAC + OWNER + AAL2</strong><small>Refus si le compte Telegram est déjà lié à un autre OWNER</small></div>
          </div>
          <div className="owner-record-actions">
            <button type="button" className="primary-button" onClick={() => linkOwnerTelegram("agent_cashbot")} disabled={ownerTelegramLinkBusy || !session}>
              {ownerTelegramLinkBusy ? "Vérification…" : "Associer via @Agent_cashbot"} <ArrowRight size={15} />
            </button>
            <button type="button" className="secondary-button" onClick={() => linkOwnerTelegram("czfr65bot")} disabled={ownerTelegramLinkBusy || !session}>
              {ownerTelegramLinkBusy ? "Vérification…" : "Associer via @Czfr65bot"} <ArrowRight size={15} />
            </button>
          </div>
          {ownerTelegramLinkMessage && <p className="owner-panel-description" role="status" aria-live="polite">{ownerTelegramLinkMessage}</p>}
          <small className="owner-panel-description">À lancer depuis CASH ZONE ouvert dans Telegram, avec une session OWNER renforcée par MFA AAL2. Aucun secret Telegram n’est demandé dans l’interface.</small>
        </article>

        <article className="owner-panel owner-mail-control">
          <div className="owner-panel-heading">
            <div><span className="owner-panel-index">00.3</span><h2>CASH ZONE MAIL</h2></div>
            <span className="status">MODULE INTÉGRÉ</span>
          </div>
          <p className="owner-panel-description">Pilotage de la messagerie depuis l’espace OWNER. Ouvre ta propre boîte, contrôle les modes disponibles et conserve une séparation stricte entre administration et contenu privé des membres.</p>
          <div className="owner-mail-status-grid">
            <div className="owner-mail-status-item"><span>MESSAGERIE INTERNE</span><strong>PRÊTE APRÈS MIGRATION</strong><small>Alias membre au format pseudo@cashzone</small></div>
            <div className="owner-mail-status-item"><span>E-MAIL INTERNET</span><strong>VERROUILLÉ</strong><small>Domaine et passerelle vérifiés requis · aucun service payant activé</small></div>
            <div className="owner-mail-status-item"><span>CONFIDENTIALITÉ</span><strong>RLS · ACCÈS PAR PARTICIPANT</strong><small>L’OWNER ne lit pas les conversations privées des autres membres</small></div>
          </div>
          <div className="owner-record-actions">
            <button type="button" className="primary-button" onClick={() => navigateToPage("Cash Zone Mail")}><Mail size={16} /> Ouvrir ma boîte CASH ZONE MAIL <ArrowRight size={15} /></button>
          </div>
        </article>

        <div className="owner-metrics-grid">
          <article className="owner-metric-card"><span>MEMBRES</span><strong>{ownerUsers.length}</strong><small>Comptes connus</small></article>
          <article className="owner-metric-card"><span>MISSIONS EN LIGNE</span><strong>{missions.filter(item => item.active).length}</strong><small>Sur {missions.length} au total</small></article>
          <article className="owner-metric-card owner-metric-alert"><span>RETRAITS À TRAITER</span><strong>{pendingWithdrawals.length}</strong><small>Décision manuelle requise</small></article>
          <article className="owner-metric-card owner-metric-bonus"><span>BONUS COMPTABILISÉS</span><strong>{totalBonus.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €</strong><small>Historique OWNER privé</small></article>
        </div>

        <div className="owner-section-heading">
          <span>00 / HUB DES ASSISTANTS</span>
          <p>Accès centralisé aux assistants CASH ZONE. Chaque assistant conserve ses propres permissions et contrôles serveur.</p>
        </div>
        <div className="owner-workbench-grid owner-agent-workbench">
          <article className="owner-panel owner-agent-panel">
            <div className="owner-panel-heading"><div><span className="owner-panel-index">A1</span><h2>Assistant privé</h2></div><span className="status">ACTIF</span></div>
            <p className="owner-panel-description">Chat conversationnel privé pour t’aider à comprendre et utiliser CASH ZONE. Il ne reçoit pas de pouvoir d’administration libre.</p>
            <button type="button" className="primary-button" onClick={() => navigateToPage("Assistant")}>Ouvrir l’assistant <ArrowRight size={15} /></button>
          </article>
          <article className="owner-panel owner-agent-panel">
            <div className="owner-panel-heading"><div><span className="owner-panel-index">A2</span><h2>Agent OWNER</h2></div><span className="status">ACTIF</span></div>
            <p className="owner-panel-description">Diagnostic et préparation de demandes de pilotage. Les changements sensibles restent soumis à une validation distincte.</p>
            <button type="button" className="primary-button" onClick={() => document.getElementById("owner-agent-workbench")?.scrollIntoView({ behavior: "smooth", block: "start" })}>Accéder à l’agent OWNER <ArrowRight size={15} /></button>
          </article>
          <article className="owner-panel owner-agent-panel">
            <div className="owner-panel-heading"><div><span className="owner-panel-index">A3</span><h2>Agent intégrations &amp; sécurité</h2></div><span className="status">ACTIF · MFA</span></div>
            <p className="owner-panel-description">Inventaire des connexions et opérations protégées par MFA, liste blanche et approbation explicite. Les valeurs secrètes ne sont jamais affichées.</p>
            <button type="button" className="primary-button" onClick={() => navigateToPage("Clés & accès")}>Ouvrir clés &amp; accès <ArrowRight size={15} /></button>
          </article>
          <article className="owner-panel owner-agent-panel">
            <div className="owner-panel-heading"><div><span className="owner-panel-index">A5</span><h2>AI Command Center</h2></div><span className="status">CONTRÔLE OWNER</span></div>
            <p className="owner-panel-description">Centre graphique des équipes, des profils configurables, des workflows, des journaux et du plafond de calcul réellement appliqué côté serveur.</p>
            <button type="button" className="primary-button" onClick={() => navigateToPage("AI Command Center")}>Ouvrir le centre de commande IA <ArrowRight size={15} /></button>
          </article>
          <article className="owner-panel owner-agent-panel">
            <div className="owner-panel-heading"><div><span className="owner-panel-index">A4</span><h2>Agent de pronostics</h2></div><span className="status">ACTIF · ANALYSES</span></div>
            <p className="owner-panel-description">Analyses indicatives via le service serveur de pronostics. Les résultats ne sont pas des garanties.</p>
            <button type="button" className="primary-button" onClick={() => navigateToPage("Pronos")}>Ouvrir les pronostics <ArrowRight size={15} /></button>
          </article>
        </div>

        <div className="owner-section-heading">
          <span>01 / CONTENU &amp; EXPÉRIENCE</span>
          <p>Orchestration des campagnes, des probabilités et des catalogues.</p>
        </div>
        <article className="owner-panel" id="owner-missions">
          <div className="owner-panel-heading"><div><span className="owner-panel-index">01.1</span><h2>Missions</h2></div><span className="owner-panel-count">{missions.length} CONFIGURÉES</span></div>
          <form className="owner-management-form owner-create-form" onSubmit={saveOwnerMission}>
            <div className="owner-form-title"><span>NOUVELLE CAMPAGNE</span><small>Publication instantanée</small></div>
            <input name="title" placeholder="Titre de la mission" maxLength="120" required />
            <textarea name="description" rows="2" maxLength="2000" placeholder="Description et critères de validation" />
            <div className="owner-form-row">
              <input name="reward" type="number" min="0" max="1000000000" step="0.000001" placeholder="Récompense en FREE" required />
              <button type="submit" className="primary-button">Créer la mission <ArrowRight size={15} /></button>
            </div>
          </form>
          <div className="owner-record-list">
            {missions.map(mission => (
              <form className={`owner-record-card ${mission.active ? "" : "is-inactive"}`} key={mission.id} onSubmit={saveOwnerMission}>
                <input type="hidden" name="missionId" value={mission.id} />
                <div className="owner-record-topline"><span>{mission.active ? "EN LIGNE" : "ARCHIVÉE"}</span><small>{new Date(mission.created_at).toLocaleDateString("fr-FR")}</small></div>
                <input name="title" aria-label="Titre de mission" defaultValue={mission.title} maxLength="120" required />
                <textarea name="description" aria-label="Description de mission" defaultValue={mission.description || ""} rows="2" maxLength="2000" />
                <div className="owner-form-row">
                  <input name="reward" aria-label="Récompense en FREE" type="number" min="0" max="1000000000" step="0.000001" defaultValue={mission.reward_free} required />
                  <label className="owner-switch"><input type="checkbox" name="active" defaultChecked={mission.active} /><span>Visible</span></label>
                </div>
                <div className="owner-record-actions">
                  <button type="submit" className="secondary-button"><Save size={14} /> Enregistrer</button>
                  <button type="button" className="owner-danger-button" onClick={() => deleteOwnerMission(mission)}>Supprimer</button>
                </div>
              </form>
            ))}
            {missions.length === 0 && <p className="owner-empty-state">Aucune mission configurée.</p>}
          </div>
          <div className="owner-panel-heading owner-review-heading">
            <div><span className="owner-panel-index">01.2</span><h2>Validations de missions</h2></div>
            <span className="owner-panel-count">{ownerMissionCompletions.length} EN ATTENTE</span>
          </div>
          <div className="owner-withdrawal-list">
            {ownerMissionCompletions.map(completion => {
              const mission = missions.find(item => item.id === completion.mission_id);
              const user = ownerUsers.find(item => item.user_id === completion.user_id);
              return (
                <article className="owner-withdrawal-card" key={completion.id}>
                  <div>
                    <strong>{mission?.title || "Mission"}</strong>
                    <small>{user?.display_name || user?.email || completion.user_id} · {new Date(completion.created_at).toLocaleString("fr-FR")}</small>
                  </div>
                  <span>{Number(mission?.reward_free || 0).toLocaleString("fr-FR")} FREE</span>
                  <form className="owner-withdrawal-form" onSubmit={reviewOwnerMission}>
                    <input type="hidden" name="completionId" value={completion.id} />
                    <input name="reason" minLength="5" maxLength="500" placeholder="Motif obligatoire" required />
                    <button type="submit" className="secondary-button" name="decision" value="APPROVED">Valider</button>
                    <button type="submit" className="owner-danger-button" name="decision" value="REJECTED">Refuser</button>
                  </form>
                </article>
              );
            })}
            {ownerMissionCompletions.length === 0 && <p className="owner-empty-state">Aucune mission à valider.</p>}
          </div>
        </article>

        <div className="owner-workbench-grid">
          <article className="owner-panel">
            <div className="owner-panel-heading"><div><span className="owner-panel-index">01.3</span><h2>Roues de récompenses</h2></div><span className="owner-panel-count">PROBABILITÉS 100 %</span></div>
            <p className="owner-panel-description">Les probabilités doivent totaliser exactement 100 %. Les anciens tirages sont conservés dans l’historique.</p>
            {["FREE", "POKER"].map(wheelType => {
              const config = wheelConfigs.find(item => item.wheel_type === wheelType);
              const rewards = wheelRewards
                .filter(item => item.wheel_type === wheelType && item.active)
                .map(({ name, amount, probability, active }) => ({ name, amount: Number(amount), probability: Number(probability), active }));
              return (
                <form className="owner-management-form owner-wheel-form" key={wheelType} onSubmit={configureWheel}>
                  <div className="owner-form-title"><span>ROUE {wheelType}</span><small>{config ? "Configuration active" : "Non configurée"}</small></div>
                  <input type="hidden" name="wheel" value={wheelType} />
                  <div className="owner-form-row">
                    <input name="dailyLimit" type="number" min="1" step="1" defaultValue={config?.daily_limit || 1} required aria-label={`Limite quotidienne ${wheelType}`} />
                    <input name="timezone" defaultValue={config?.timezone || "UTC"} required aria-label={`Fuseau horaire ${wheelType}`} />
                  </div>
                  <textarea name="rewards" rows="6" required aria-label={`Récompenses ${wheelType}`} defaultValue={JSON.stringify(rewards, null, 2)} />
                  <button type="submit" className="primary-button">Enregistrer la roue {wheelType}</button>
                </form>
              );
            })}
          </article>
          <article className="owner-panel owner-provider-panel">
            <div className="owner-panel-heading"><div><span className="owner-panel-index">01.4</span><h2>Intégrations</h2></div><span className="status disabled">VERROUILLÉ</span></div>
            <h3>WhiteCasino · argent réel</h3>
            <p className="owner-panel-description">Fournisseur non connecté. Contrats, licences applicables, KYC et revue juridique requis avant toute intégration réelle.</p>
            <span className="status disabled">PAIEMENTS RÉELS DÉSACTIVÉS</span>
          </article>
        </div>

        <div className="owner-section-heading">
          <span>02 / MEMBRES &amp; ACCÈS</span>
          <p>Gestion des comptes avec journalisation des actions sensibles.</p>
        </div>
        <article className="owner-panel" id="owner-users">
          <div className="owner-panel-heading"><div><span className="owner-panel-index">02.1</span><h2>Répertoire des membres</h2></div><span className="owner-panel-count">{ownerUsers.length} / 200</span></div>
          <input className="owner-search" value={ownerSearch} onChange={event => setOwnerSearch(event.target.value)} placeholder="Rechercher par nom ou e-mail…" aria-label="Rechercher un membre" />
          <div className="owner-user-list">
            {filteredOwnerUsers.map(user => (
              <article className={`owner-user-card ${user.suspended ? "is-suspended" : ""}`} key={user.user_id}>
                <div className="owner-user-identity">
                  <span className="owner-user-avatar">{(user.display_name || user.email || "U").slice(0, 1).toUpperCase()}</span>
                  <span><strong>{user.display_name || "Sans nom"}</strong><small>{user.email || user.user_id}</small></span>
                  <span className={`owner-user-state ${user.suspended ? "suspended" : ""}`}>{user.suspended ? "SUSPENDU" : user.role}</span>
                </div>
                <div className="owner-user-balances">
                  {["FREE", "POKER", "REWARD"].map(type => (
                    <span key={type}><small>{type}</small><strong>{walletBalance(user.user_id, type).toLocaleString("fr-FR")}</strong></span>
                  ))}
                </div>
                {["USER", "SUPPORT", "MODERATOR"].includes(user.role) && user.user_id !== session?.user?.id && (
                  <div className="owner-user-actions">
                    <form className="owner-inline-form" onSubmit={setOwnerUserRole}>
                      <input type="hidden" name="userId" value={user.user_id} />
                      <select name="role" defaultValue={user.role} aria-label={`Rôle de ${user.display_name || user.email}`}>
                        <option value="USER">Membre</option>
                        <option value="SUPPORT">Support</option>
                        <option value="MODERATOR">Modérateur</option>
                      </select>
                      <button type="submit" className="secondary-button">Appliquer le rôle</button>
                    </form>
                    <form className="owner-inline-form owner-suspension-form" onSubmit={setOwnerUserSuspended}>
                      <input type="hidden" name="userId" value={user.user_id} />
                      <input name="reason" minLength="5" maxLength="500" placeholder="Motif obligatoire" required />
                      <button type="submit" className={user.suspended ? "secondary-button" : "owner-danger-button"} name="action" value={user.suspended ? "reactivate" : "suspend"}>
                        {user.suspended ? "Réactiver" : "Suspendre"}
                      </button>
                    </form>
                  </div>
                )}
              </article>
            ))}
            {filteredOwnerUsers.length === 0 && <p className="owner-empty-state">Aucun membre ne correspond à la recherche.</p>}
          </div>
        </article>

        <div className="owner-section-heading">
          <span>03 / TRÉSORERIE &amp; CONTRÔLE</span>
          <p>Chaque correction est motivée, inscrite au grand livre et protégée contre les soldes négatifs.</p>
        </div>
        <div className="owner-workbench-grid">
          <article className="owner-panel">
            <div className="owner-panel-heading"><div><span className="owner-panel-index">03.1</span><h2>Corrections de portefeuille</h2></div><span className="owner-panel-count">JOURNALISÉ</span></div>
            <p className="owner-panel-description">Les corrections s’appliquent aux points FREE, POKER démo ou REWARD. Aucun solde en argent réel n’est modifiable ici.</p>
            <form className="owner-management-form" onSubmit={adjustOwnerWallet}>
              <select name="userId" required aria-label="Membre">
                <option value="">Choisir un membre</option>
                {ownerUsers.filter(user => user.role !== "OWNER").map(user => (
                  <option key={user.user_id} value={user.user_id}>{user.display_name || user.email || user.user_id}</option>
                ))}
              </select>
              <select name="walletType" required aria-label="Portefeuille">
                <option value="FREE">FREE</option>
                <option value="POKER">POKER (démo)</option>
                <option value="REWARD">REWARD</option>
              </select>
              <input name="amount" type="number" step="0.000001" placeholder="Montant signé (ex. -10 ou 25)" required />
              <textarea name="reason" rows="3" minLength="5" maxLength="500" placeholder="Motif de la correction (obligatoire)" required />
              <button type="submit" className="primary-button">Enregistrer la correction</button>
            </form>
          </article>
          <article className="owner-panel owner-withdrawals-panel">
            <div className="owner-panel-heading"><div><span className="owner-panel-index">03.2</span><h2>Demandes de retrait</h2></div><span className="owner-panel-count">{pendingWithdrawals.length} EN ATTENTE</span></div>
            <p className="owner-panel-description">Une approbation autorise le traitement manuel, mais n’envoie aucun paiement. Un rejet recrédite les points REWARD.</p>
            <div className="owner-withdrawal-list">
              {ownerWithdrawals.map(withdrawal => (
                <article className="owner-withdrawal-card" key={withdrawal.withdrawal_id}>
                  <div><strong>{withdrawal.display_name || withdrawal.email || withdrawal.user_id}</strong><small>{new Date(withdrawal.created_at).toLocaleString("fr-FR")} · {withdrawal.status}</small></div>
                  <span>{Number(withdrawal.amount_eur).toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €</span>
                  {withdrawal.status === "PENDING" && (
                    <form className="owner-withdrawal-form" onSubmit={reviewOwnerWithdrawal}>
                      <input type="hidden" name="withdrawalId" value={withdrawal.withdrawal_id} />
                      <input name="reason" minLength="5" maxLength="500" placeholder="Motif obligatoire" required />
                      <button type="submit" className="secondary-button" name="decision" value="APPROVED">Approuver</button>
                      <button type="submit" className="owner-danger-button" name="decision" value="REJECTED">Rejeter</button>
                    </form>
                  )}
                </article>
              ))}
              {ownerWithdrawals.length === 0 && <p className="owner-empty-state">Aucune demande de retrait.</p>}
            </div>
          </article>
        </div>

        <div className="owner-section-heading">
          <span>05 / STUDIO IA</span>
          <p>Workflow de développement sur branche, tests puis revue humaine.</p>
        </div>
        <div className="owner-workbench-grid owner-agent-workbench" id="owner-agent-workbench">
          <article className="owner-panel owner-agent-panel">
            <div className="owner-panel-heading"><div><span className="owner-panel-index">05.1</span><h2>Agent OWNER — diagnostic &amp; demandes</h2></div><span className="status">ANALYSE ACTIVE</span></div>
            <p className="owner-panel-description">L’agent OWNER analyse les demandes et les enregistre dans la file de travail. Il n’est pas encore relié à un exécuteur GitHub : il ne modifie pas directement le dépôt et ne crée pas de déploiement.</p>
            <form className="owner-management-form" onSubmit={submitOwnerAgentTask}>
              <select name="category" aria-label="Catégorie">
                <option value="CONTENU">Contenu</option>
                <option value="APPARENCE">Apparence</option>
                <option value="ERREUR">Correction d’erreur</option>
                <option value="FONCTIONNALITE">Fonctionnalité</option>
                <option value="GENERAL">Général</option>
              </select>
              <textarea name="prompt" rows="5" minLength="10" maxLength="4000" required placeholder="Décris la modification à préparer. L’agent devra ouvrir une proposition vérifiable, sans déployer automatiquement." />
              <button type="submit" className="primary-button">Enregistrer la demande</button>
            </form>
          </article>
          <article className="owner-panel owner-agent-queue">
            <div className="owner-panel-heading"><div><span className="owner-panel-index">05.2</span><h2>File de travail</h2></div><span className="owner-panel-count">{ownerAgentTasks.length} DEMANDES</span></div>
            {ownerAgentTasks.map(task => (
              <article className="owner-task-card" key={task.id}>
                <small>{task.category} · {task.status === "REQUESTED" ? "EN ATTENTE" : task.status} · {new Date(task.created_at).toLocaleDateString("fr-FR")}</small>
                <strong>{task.title}</strong>
                {task.result && <p>{task.result}</p>}
              </article>
            ))}
            {ownerAgentTasks.length === 0 && <p className="owner-empty-state">Aucune demande enregistrée.</p>}
          </article>
        </div>

        <div className="owner-section-heading">
          <span>06 / COMPTABILITÉ &amp; CONFORMITÉ</span>
          <p>Indicateurs réservés au compte propriétaire.</p>
        </div>
        <div className="owner-workbench-grid">
          <article className="owner-panel owner-bonus-panel">
            <div className="owner-panel-heading"><div><span className="owner-panel-index">06.1</span><h2>Bonus OWNER cumulés</h2></div><span className="owner-panel-count">PRIVÉ</span></div>
            <strong className="owner-large-figure">{totalBonus.toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €</strong>
            <div className="owner-bonus-history">
              {ownerBonuses.map(bonus => (
                <div key={bonus.id}><span>{bonus.accounting_kind} · {new Date(bonus.created_at).toLocaleDateString("fr-FR")}</span><strong>{Number(bonus.bonus_amount).toLocaleString("fr-FR")} €</strong></div>
              ))}
              {ownerBonuses.length === 0 && <p className="owner-empty-state">Aucun bonus comptabilisé.</p>}
            </div>
          </article>
          <article className="owner-panel owner-provider-panel">
            <div className="owner-panel-heading"><div><span className="owner-panel-index">06.2</span><h2>Garde-fous</h2></div><ShieldCheck size={19} /></div>
            <ul className="owner-safety-list">
              <li>Les corrections de solde sont limitées aux portefeuilles de démonstration et aux points.</li>
              <li>Les retraits approuvés ne déclenchent aucun paiement automatique.</li>
              <li>Le poker en argent réel reste désactivé tant que les autorisations requises ne sont pas validées.</li>
            </ul>
          </article>
        </div>
      </section>
    );
  };

  const predictionDomains = [
    {
      name: "Météo",
      title: "Prévision météorologique sourcée",
      text: "Prévisions sur trois jours à partir des données Open-Meteo. Indications informatives, à vérifier auprès des services météorologiques locaux.",
      confidence: "DONNÉES SOURCÉES"
    },
    {
      name: "Sport",
      title: "Analyse sportive",
      text: "Cette rubrique reste en préparation : une source sportive officielle ou licenciée doit être raccordée avant toute prévision.",
      confidence: "SOURCE À RACCORDER"
    }
  ];

  const selectedPrediction = predictionDomains.find(domain => domain.name === predictionDomain);

  const renderPrivateChat = () => (
    <section className="page-section private-chat-page">
      <div className="page-heading">
        <p className="eyebrow"><LockKeyhole size={13} /> {isOwner ? "ASSISTANT OWNER" : "ASSISTANT UTILISATEUR"}</p>
        <h1>Parle avec moi</h1>
        <p>Un espace de conversation personnel. Historique privé enregistré dans ton compte et synchronisé entre tes appareils.</p>
      </div>

      <div className="private-chat-panel">
        <div className="private-chat-header">
          <span className="private-chat-avatar"><Sparkles size={19} /></span>
          <div><strong>Assistant IA CASH ZONE</strong><small>{isOwner ? "Espace privé OWNER" : "Aide personnalisée pour ton compte"}</small></div>
          <span className="private-chat-lock"><LockKeyhole size={14} /> PRIVÉ</span>
        </div>

        <div className="private-chat-messages" aria-live="polite" aria-relevant="additions text">
          {privateChatLoading && <p className="private-chat-loading" role="status">Chargement de ta conversation sécurisée…</p>}
          {privateChatMessages.length === 0 && !privateChatLoading && (
            <article className="private-chat-bubble assistant">
              <small>ASSISTANT</small>
              <p>Salut ! Je suis là pour discuter, répondre à tes questions et t’aider à utiliser Cash Zone. Que veux-tu faire ?</p>
              <div className="assistant-quick-actions" aria-label="Actions pour continuer la discussion">
                <button type="button" onClick={() => sendPrivateChatMessage(null, "Continuons sur le sujet actuel. Développe la suite de ta réponse.")} disabled={privateChatBusy || !privateChatConversationId}>Continuer</button>
                <button type="button" onClick={() => sendPrivateChatMessage(null, "Prépare l’application de la solution que tu viens de proposer. Explique les étapes et demande-moi une validation explicite avant toute action sensible ou irréversible.")} disabled={privateChatBusy || !privateChatConversationId}>Appliquer la solution</button>
                <button type="button" onClick={() => sendPrivateChatMessage(null, "Propose-moi une autre solution, avec ses avantages et ses limites.")} disabled={privateChatBusy || !privateChatConversationId}>Autre solution</button>
              </div>
            </article>
          )}
          {privateChatMessages.map((message, index) => (
            <article className={`private-chat-bubble ${message.role}`} key={`${index}-${message.role}`}>
              <small>{message.role === "user" ? "TOI" : "ASSISTANT"}</small>
              <p>{message.content}</p>
              {message.role === "assistant" && index === privateChatMessages.length - 1 && !privateChatBusy && (
                <div className="assistant-quick-actions" aria-label="Actions pour continuer la discussion">
                  <button type="button" onClick={() => sendPrivateChatMessage(null, "Continuons sur le sujet actuel. Développe la suite de ta réponse.")} disabled={privateChatBusy}>Continuer</button>
                  <button type="button" onClick={() => sendPrivateChatMessage(null, "Prépare l’application de la solution que tu viens de proposer. Explique les étapes et demande-moi une validation explicite avant toute action sensible ou irréversible.")} disabled={privateChatBusy}>Appliquer la solution</button>
                  <button type="button" onClick={() => sendPrivateChatMessage(null, "Propose-moi une autre solution, avec ses avantages et ses limites.")} disabled={privateChatBusy}>Autre solution</button>
                </div>
              )}
            </article>
          ))}
          {privateChatBusy && (
            <article className="private-chat-bubble assistant" role="status">
              <small>ASSISTANT</small>
              <p>Je prépare ma réponse…</p>
            </article>
          )}
          <div ref={privateChatEndRef} />
        </div>

        <form className="private-chat-form" onSubmit={sendPrivateChatMessage}>
          <label className="sr-only" htmlFor="private-chat-input">Ton message</label>
          <textarea
            id="private-chat-input"
            value={privateChatInput}
            onChange={event => setPrivateChatInput(event.target.value)}
            maxLength={1500}
            rows={2}
            placeholder="Écris ton message…"
            disabled={privateChatBusy || privateChatLoading || !privateChatConversationId}
            required
          />
          <button type="submit" className="primary-button" disabled={privateChatBusy || !privateChatInput.trim()}>
            {privateChatBusy ? "Envoi…" : "Envoyer"} <ArrowRight size={16} />
          </button>
        </form>
        <p className="private-chat-disclaimer">Tes messages sont traités par le fournisseur IA gratuit configuré côté serveur et ne sont pas enregistrés dans l’historique CASH ZONE. Ne partage aucun mot de passe, code de connexion, clé secrète ou donnée bancaire.</p>
      </div>
    </section>
  );

  const requestPrediction = async event => {
    event.preventDefault();
    const question = predictionQuestion.trim();
    if (!question) {
      setNotice("Décris le sujet à analyser.");
      return;
    }
    if (!session) {
      setAuthOpen(true);
      setNotice("Connecte-toi pour demander une analyse.");
      return;
    }
    if (!supabaseConfigured) {
      setNotice("Supabase doit être configuré pour contacter l’agent IA.");
      return;
    }

    setPredictionBusy(true);
    setPredictionResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("prediction-agent", {
        body: { domain: predictionDomain, question }
      });
      if (error) throw error;
      if (typeof data?.text !== "string" || !Array.isArray(data?.citations)) {
        throw new Error("La réponse de l’agent de prévision est invalide.");
      }
      setPredictionResult({ ...data, createdAt: data.createdAt || new Date().toISOString() });
    } catch (error) {
      setNotice(error?.message || "L’analyse IA a échoué. Réessaie plus tard.");
    } finally {
      setPredictionBusy(false);
    }
  };

  const renderPredictions = () => (
    <section className="page-section">
      <div className="page-heading">
        <p className="eyebrow">INTELLIGENCE PRÉDICTIVE</p>
        <h1>Pronostics IA</h1>
        <p>Deux domaines au démarrage : météo sourcée et sport en attente d’une source officielle. Aucune certitude ni garantie de résultat.</p>
      </div>

      <div className="prediction-toolbar" aria-label="Domaines de pronostic">
        {predictionDomains.map(domain => (
          <button
            type="button"
            key={domain.name}
            className={predictionDomain === domain.name ? "active" : ""}
            onClick={() => {
              setPredictionDomain(domain.name);
              setPredictionResult(null);
            }}
          >
            {domain.name}
          </button>
        ))}
      </div>

      <article className="prediction-hero">
        <div className="prediction-agent">
          <span><Sparkles size={20} /></span>
          <div>
            <small>AGENT D’ANALYSE</small>
            <strong>{predictionDomain}</strong>
          </div>
          <span className="status disabled">{predictionResult?.mode === "source_only" ? "SOURCE OFFICIELLE · SANS IA" : "TRAITEMENT CÔTÉ SERVEUR"}</span>
        </div>

        <div className="prediction-main">
          <p className="eyebrow">DERNIÈRE ANALYSE</p>
          <h2>{selectedPrediction.title}</h2>
          <p>{selectedPrediction.text}</p>
          <div className="prediction-confidence">
            <span>CONFIANCE</span>
            <strong>{predictionResult ? "À vérifier" : selectedPrediction.confidence}</strong>
          </div>
        </div>
      </article>

      <form className="prediction-request" onSubmit={requestPrediction}>
        <label htmlFor="prediction-question">Que veux-tu analyser ?</label>
        <textarea
          id="prediction-question"
          value={predictionQuestion}
          onChange={event => setPredictionQuestion(event.target.value)}
          maxLength={600}
          rows={3}
          placeholder={predictionDomain === "Météo" ? "Ex. Tarbes, France" : "Ex. PSG - Marseille"}
          required
        />
        <div className="prediction-request-footer">
          <small>Les sources sont interrogées côté serveur. Les pronostics sportifs restent bloqués tant qu’une source autorisée n’est pas raccordée.</small>
          <button type="submit" className="primary-button" disabled={predictionBusy}>
            {predictionBusy ? "Recherche en cours…" : "Analyser avec l’IA"}
          </button>
        </div>
      </form>

      {predictionResult && (
        <article className="prediction-result" aria-live="polite">
          <div className="prediction-result-heading">
            <h2>Analyse générée</h2>
            <time dateTime={predictionResult.createdAt}>
              {new Date(predictionResult.createdAt).toLocaleString("fr-FR")}
            </time>
          </div>
          <p>{predictionResult.text}</p>
          {predictionResult.citations.length > 0 && (
            <div className="prediction-citations">
              <h3>Sources citées par la recherche web</h3>
              <ul>
                {predictionResult.citations.map(source => (
                  <li key={source.url}>
                    <a href={source.url} target="_blank" rel="noreferrer">{source.title || source.url}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
      )}

      <div className="prediction-grid">
        <article className="prediction-panel">
          <h3>Sources surveillées</h3>
          <ul>
            <li>Organismes officiels et fédérations</li>
            <li>Agences de presse vérifiables</li>
            <li>Statistiques publiques et historiques</li>
            <li>Données locales, nationales et internationales</li>
          </ul>
        </article>
        <article className="prediction-panel">
          <h3>Contrôles obligatoires</h3>
          <ul>
            <li>Date, langue et provenance de chaque source</li>
            <li>Détection des sources contradictoires</li>
            <li>Niveau d’incertitude et facteurs influents</li>
            <li>Historique des analyses et vérification ultérieure</li>
          </ul>
        </article>
        <article className="prediction-panel prediction-safe">
          <h3>Usage responsable</h3>
          <p>Les pronostics restent indicatifs. Aucun pari, dépôt, transaction financière ou avantage en argent n’est créé par cette interface.</p>
        </article>
      </div>
    </section>
  );

  const renderCrypto = () => (
    <section className="page-section">
      <div className="page-heading">
        <p className="eyebrow">LABORATOIRE CRYPTO</p>
        <h1>Mine Bitcoin</h1>
        <p>Mode éducatif et démonstration. Aucun matériel ni crypto-monnaie réelle n’est utilisé.</p>
      </div>

      <article className="crypto-console">
        <div className="crypto-console-heading">
          <span className={`crypto-status ${cryptoMining ? "active" : ""}`}>
            <i /> {cryptoMining ? "SIMULATION ACTIVE" : "MINEUR EN PAUSE"}
          </span>
          <span>BTC · DÉMO</span>
        </div>

        <div className="crypto-core">
          <span className={`crypto-ring ${cryptoMining ? "active" : ""}`}>
            <Cpu size={32} />
          </span>
          <div>
            <small>PUISSANCE SIMULÉE</small>
            <strong>{cryptoMining ? "12.5" : "0"} MH/s</strong>
          </div>
        </div>

        <div className="crypto-metrics">
          <div><small>CRÉDITS DÉMO</small><strong>{cryptoCredits.toLocaleString("fr-FR")}</strong></div>
          <div><small>POOL</small><strong>MODE LOCAL</strong></div>
          <div><small>VALEUR RÉELLE</small><strong>0 €</strong></div>
        </div>

        <button
          type="button"
          className={cryptoMining ? "crypto-stop-button" : "primary-button"}
          onClick={() => {
            setCryptoMining(active => !active);
            setNotice(cryptoMining
              ? "Simulation crypto mise en pause."
              : "Simulation Bitcoin démarrée. Aucun minage réel.");
          }}
        >
          {cryptoMining ? "Arrêter la simulation" : "Démarrer la simulation"}
        </button>

        {cryptoMining && (
          <button type="button" className="text-link crypto-reset" onClick={() => setCryptoCredits(0)}>
            Réinitialiser les crédits
          </button>
        )}
      </article>

      <aside className="crypto-warning">
        <CircleHelp size={18} />
        <div>
          <strong>Pourquoi aucun gain réel ?</strong>
          <p>Le minage Bitcoin réel nécessite du matériel spécialisé, de l’électricité, un pool vérifié, des contrats et des contrôles réglementaires. Ce bouton ne calcule jamais de hash ni n’envoie de données à un pool.</p>
        </div>
      </aside>
    </section>
  );

  const renderPage = () => {
    if (authInitializing) {
      return <section className="page-section" aria-live="polite"><p>Vérification de ta session sécurisée…</p></section>;
    }
    if (!PUBLIC_PAGES.has(activePage) && !session) return renderHome();
    if (["Espace OWNER", "AI Command Center", "OCTOPUS", "Clés & accès", "Memory Cloud"].includes(activePage) && !isOwner) return renderHome();
    if (activePage === "Assistant" && !canUseUserAssistant) return renderHome();
    if (activePage === "Accueil") return renderHome();
    if (activePage === "Portefeuille") return renderWallet();
    if (activePage === "Gains") return renderEarnings();
    if (activePage === "Crypto") return renderCrypto();
    if (activePage === "Pronos") return renderPredictions();
    if (activePage === "Assistant") return canUseUserAssistant ? renderPrivateChat() : renderHome();
    if (activePage === "Cash Zone Mail") return <CashZoneMail supabase={supabase} session={session} />;
    if (activePage === "Roue") return renderWheel();
    if (activePage === "Missions") return renderMissions();
    if (activePage === "Vidéos") return renderVideos();
    if (activePage === "Casino") return renderCasino();
    if (activePage === "Parrainage") return renderReferral();
    if (activePage === "Espace OWNER") return renderOwner();
    if (activePage === "OCTOPUS") return isOwner ? <OctopusPanel supabase={supabase} session={session} compact /> : renderHome();
    if (activePage === "Clés & accès") return <IntegrationAccessAgent />;
    if (activePage === "Memory Cloud" && !isOwner) return renderHome();
    if (activePage === "Memory Cloud") return (
      <Suspense fallback={<section className="page-section" role="status"><p>Chargement du module Memory Cloud…</p></section>}>
        <MemoryCloud onNotice={setNotice} />
      </Suspense>
    );
    if (activePage === "AI Command Center" || Object.hasOwn(AI_DASHBOARD_ROUTES, activePage)) {
      const requestedTab = new URLSearchParams(window.location.search).get("ownerTab");
      const initialTab = AI_DASHBOARD_ROUTES[activePage] || requestedTab || "overview";
      return isOwner ? <AICommandCenter onNotice={setNotice} supabase={supabase} session={session} initialTab={initialTab} /> : renderHome();
    }
    if (activePage === "Profil") return renderProfile();
    return renderPlus();
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => setActivePage("Accueil")} aria-label="Cash Zone, accueil">
          <span className="brand-mark">cz</span>
          <span className="brand-wordmark">CASH<span>ZONE</span></span>
        </button>
        <p className="sidebar-label">ESPACE PERSONNEL</p>
        <nav className="sidebar-nav" aria-label="Navigation principale">
          {PAGES.map(({ label, icon: Icon, destination }) => (
            <button key={label} className={activePage === destination ? "active" : ""} onClick={() => navigateToPage(destination)} aria-current={activePage === destination ? "page" : undefined}>
              <Icon size={19} strokeWidth={1.8} /><span>{label}</span>{activePage === destination && <span className="nav-active-mark" />}
            </button>
          ))}
          {isOwner && (
            <>
              <button className={`owner-nav-link ${activePage === "Espace OWNER" ? "active" : ""}`} onClick={() => navigateToPage("Espace OWNER")} aria-current={activePage === "Espace OWNER" ? "page" : undefined}>
                <Crown size={19} strokeWidth={1.8} /><span>Espace OWNER</span>{activePage === "Espace OWNER" && <span className="nav-active-mark" />}
              </button>
              <button className={`owner-nav-link ai-owner-nav-link ${activePage === "AI Command Center" ? "active" : ""}`} onClick={() => navigateToPage("AI Command Center")} aria-current={activePage === "AI Command Center" ? "page" : undefined} aria-label="Ouvrir le gestionnaire IA">
                <Cpu size={19} strokeWidth={1.8} /><span>Gestionnaire IA</span>{activePage === "AI Command Center" && <span className="nav-active-mark" />}
              </button>
              <button className={`owner-nav-link ${activePage === "OCTOPUS" ? "active" : ""}`} onClick={() => navigateToPage("OCTOPUS")} aria-current={activePage === "OCTOPUS" ? "page" : undefined} aria-label="Ouvrir OCTOPUS">
                <BrainCircuit size={19} strokeWidth={1.8} /><span>OCTOPUS</span>{activePage === "OCTOPUS" && <span className="nav-active-mark" />}
              </button>
            </>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note"><CircleHelp size={17} /><span>Un espace pour faire grandir tes récompenses.</span></div>
          <button className="account-card" onClick={session ? () => setActivePage("Profil") : () => setAuthOpen(true)} title={session ? "Ouvrir mon profil" : "Se connecter"}>
            <span className="account-avatar">{session ? profile?.display_name?.charAt(0)?.toUpperCase() || "C" : <LogOut size={18} />}</span>
            <span className="account-copy"><strong>{session ? profile?.display_name || "Mon compte" : "Bienvenue"}</strong><small>{session ? "Profil et paramètres" : "Se connecter"}</small></span>
            <ArrowUpRight size={16} />
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-mobile-brand">
            <span className="brand-mark">cz</span>
            <span className="brand-wordmark">CASH<span>ZONE</span></span>
          </div>
          <div className="topbar-context">
            <span>TON ESPACE DE RÉCOMPENSES</span>
            <strong>{activePage}</strong>
          </div>
          <button className="topbar-account" onClick={session ? () => setActivePage("Profil") : () => setAuthOpen(true)} title={session ? "Ouvrir mon profil" : "Se connecter"}>
            <span className="account-avatar">{session ? profile?.display_name?.charAt(0)?.toUpperCase() || "C" : <LogOut size={17} />}</span>
            <span>{session ? "Mon compte" : "Connexion"}</span>
          </button>
        </header>

        {notice && <div className="notice" role="status"><span>{notice}</span><button aria-label="Fermer la notification" onClick={() => setNotice("")}><X size={16} /></button></div>}
        <main className="main-content">{renderPage()}</main>
      </div>

      <nav className="bottom-nav bottom-nav-modern" aria-label="Navigation principale">
        {[
          ...PAGES.filter(({ destination }) => ["Accueil", "Missions", "Vidéos", "Portefeuille", "Profil"].includes(destination)),
        ].map(({ label, icon: Icon, destination }) => {
          const isActive = activePage === destination;
          return (
            <button key={destination} type="button" className={isActive ? "active" : ""} onClick={() => { setQuickMenuOpen(false); navigateToPage(destination); }} aria-current={isActive ? "page" : undefined}>
              <Icon size={19} strokeWidth={1.8} /><span>{label}</span>
            </button>
          );
        })}
        <button type="button" className={activePage === "Plus" ? "active nav-more-trigger" : "nav-more-trigger"} onClick={() => { setQuickMenuOpen(false); setOwnerAssistantOpen(false); navigateToPage("Plus"); window.scrollTo({ top: 0, behavior: "smooth" }); }} aria-label="Ouvrir tous les services" aria-current={activePage === "Plus" ? "page" : undefined}>
          <Gift size={19} /><span>Plus</span>
        </button>
      </nav>

      {isOwner && (
        <>
          {ownerAssistantOpen && (
            <section className="owner-assistant-window owner-assistant-panel" role="dialog" aria-modal="true" aria-label="Assistant propriétaire" aria-live="polite">
              <header>
                <div className="assistant-heading">
                  <span className="assistant-avatar"><Sparkles size={18} /></span>
                  <span><strong>Assistant OWNER</strong><small>Agent IA sécurisé · lecture seule</small></span>
                </div>
                <button type="button" aria-label="Fermer" onClick={() => setOwnerAssistantOpen(false)}><X size={18} /></button>
              </header>
              <form onSubmit={submitOwnerAgentTask}>
                <select name="category" aria-label="Catégorie">
                  <option value="CONTENU">Contenu</option>
                  <option value="APPARENCE">Apparence</option>
                  <option value="ERREUR">Correction d'erreur</option>
                  <option value="FONCTIONNALITE">Fonctionnalité</option>
                  <option value="GENERAL">Général</option>
                </select>
                <textarea
                  name="prompt"
                  rows="3"
                  required
                  placeholder="Demandez une modification..."
                />
                <button type="submit" className="primary-button" disabled={ownerAgentBusy}>{ownerAgentBusy ? "Analyse en cours…" : "Envoyer à l’agent"} <ArrowRight size={16} /></button>
              </form>
              {ownerAgentReply && <article className="owner-agent-reply" aria-live="polite"><strong>Réponse de l’agent</strong><p>{ownerAgentReply}</p></article>}
              <div className="owner-assistant-tasks" aria-live="polite">
                {ownerAgentTasks.slice(0, 5).map(task => (
                  <article key={task.id}>
                    <small>{task.category} · {task.status}</small>
                    <p>{task.title}</p>
                  </article>
                ))}
                {ownerAgentTasks.length === 0 && (
                  <p className="owner-assistant-empty">Aucune demande pour le moment.</p>
                )}
              </div>
            </section>
          )}
        </>
      )}

      {recoveryMode && (
        <div className="modal-backdrop recovery-backdrop">
          <form className="auth-modal recovery-modal" role="dialog" aria-modal="true" aria-labelledby="recovery-title" onSubmit={handleRecoveryPassword}>
            <span className="auth-mark"><span className="brand-mark">cz</span></span>
            <p className="eyebrow">SÉCURISATION DU COMPTE</p>
            <h2 id="recovery-title">Nouveau mot de passe</h2>
            <p className="auth-subtitle">Ton lien a été reconnu. Choisis un nouveau mot de passe pour retrouver ton compte.</p>
            <label>Nouveau mot de passe<input name="newPassword" type="password" autoComplete="new-password" minLength="8" placeholder="8 caractères minimum" required /></label>
            <label>Confirmer le mot de passe<input name="confirmPassword" type="password" autoComplete="new-password" minLength="8" placeholder="Répète ton mot de passe" required /></label>
            {recoveryMessage && <p className="auth-message" role="alert">{recoveryMessage}</p>}
            <button type="submit" className="primary-button auth-submit" disabled={recoveryBusy}>
              {recoveryBusy ? "Enregistrement…" : "Enregistrer le nouveau mot de passe"}
              {!recoveryBusy && <ArrowRight size={17} />}
            </button>
          </form>
        </div>
      )}

      {authOpen && (
        <div className="modal-backdrop" onMouseDown={() => setAuthOpen(false)}>
          <form className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title" noValidate onSubmit={handleAuth} onMouseDown={event => event.stopPropagation()}>
            <button type="button" className="auth-close" aria-label="Fermer" onClick={() => setAuthOpen(false)}><X size={19} /></button>
            <span className="auth-mark"><span className="brand-mark">cz</span></span>
            <p className="eyebrow">
              {authMode === "login" ? "BON RETOUR" : authMode === "signup" ? "REJOINS CASH ZONE" : authMode === "magiclink" ? "CONNEXION SANS MOT DE PASSE" : "RÉCUPÉRATION DU COMPTE"}
            </p>
            <h2 id="auth-title">
              {authMode === "login" ? "Content de te revoir." : authMode === "signup" ? "Crée ton espace." : authMode === "magiclink" ? "Connecte-toi par e-mail." : "Mot de passe oublié ?"}
            </h2>
            <p className="auth-subtitle">
              {authMode === "login"
                ? "Connecte-toi pour retrouver tes récompenses."
                : authMode === "signup"
                  ? "Un compte, toutes tes récompenses au même endroit."
                  : authMode === "magiclink"
                    ? "Aucun mot de passe nécessaire. Un lien à usage unique sera envoyé à l’adresse de ton compte."
                    : "Saisis ton e-mail et nous t’enverrons un lien sécurisé."}
            </p>
            {authMode === "signup" && <label>Nom affiché<input name="displayName" placeholder="Ex. Alex" autoComplete="nickname" required /></label>}
            <label>Adresse e-mail<input name="email" type="email" placeholder="nom@exemple.com" autoComplete="email" required /></label>
            {["login", "signup"].includes(authMode) && (
              <label>Mot de passe<input name="password" type="password" placeholder="6 caractères minimum" autoComplete={authMode === "login" ? "current-password" : "new-password"} minLength="6" required /></label>
            )}
            {authMessage && <p className={`auth-message ${authMessage.startsWith("Si cette adresse") || authMessage.startsWith("Compte créé") ? "auth-message-success" : ""}`} role="status">{authMessage}</p>}
            <button type="submit" className="primary-button auth-submit" disabled={authBusy}>
              {authBusy ? "Un instant…" : authMode === "login" ? "Se connecter" : authMode === "signup" ? "Créer mon compte" : authMode === "magiclink" ? "M’envoyer un lien de connexion" : "Envoyer le lien"}
              {!authBusy && <ArrowRight size={17} />}
            </button>
            {authMode === "login" && (
              <button type="button" className="secondary-button auth-passkey-button" onClick={handlePasskeyLogin} disabled={authBusy}>
                <LockKeyhole size={17} /> {authBusy ? "Connexion…" : "Se connecter avec Face ID / passkey"}
              </button>
            )}
            {["login", "signup"].includes(authMode) ? (
              <>
                {authMode === "login" && (
                  <button type="button" className="text-button" onClick={() => { setAuthMode("magiclink"); setAuthMessage(""); }}>
                    Se connecter sans mot de passe par e-mail
                  </button>
                )}
                {SOCIAL_AUTH_PROVIDERS.length > 0 && <div className="social-divider"><span>ou continuer avec</span></div>}
                {SOCIAL_AUTH_PROVIDERS.map(provider => (
                  <button
                    key={provider.provider}
                    type="button"
                    className={`social-button ${provider.provider}-button`}
                    disabled={authBusy}
                    onClick={() => handleSocialLogin(provider.provider)}
                  >
                    <span aria-hidden="true">{provider.icon}</span> {provider.label}
                  </button>
                ))}
                {authMode === "login" && (
                  <button type="button" className="text-button" onClick={() => { setAuthMode("recovery"); setAuthMessage(""); }}>
                    Mot de passe oublié ?
                  </button>
                )}
                <button type="button" className="text-button" onClick={() => { setAuthMode(authMode === "login" ? "signup" : "login"); setAuthMessage(""); }}>
                  {authMode === "login" ? "Créer un compte" : "J’ai déjà un compte"}
                </button>
              </>
            ) : (
              <button type="button" className="text-button" onClick={() => { setAuthMode("login"); setAuthMessage(""); }}>
                Retour à la connexion
              </button>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
