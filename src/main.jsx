import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
const OwnerStudio = lazy(() => import("./OwnerStudio.jsx"));
import "./style.css";
import "./ux-polish.css";
import "./cash-zone-futuristic.css";
import "./cash-zone-experience-refresh.css";

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("CASH ZONE render error:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main
          role="alert"
          style={{
            minHeight: "100vh",
            display: "grid",
            placeContent: "center",
            gap: "14px",
            padding: "28px",
            background: "#080c16",
            color: "#f7f8fb",
            fontFamily: "system-ui, sans-serif",
            textAlign: "center"
          }}
        >
          <div style={{ color: "#f5c542", fontSize: "12px", fontWeight: 800, letterSpacing: "2px" }}>
            CASH ZONE
          </div>
          <h1 style={{ margin: 0, fontSize: "24px" }}>Un problème a interrompu l’affichage</h1>
          <p style={{ maxWidth: "420px", margin: 0, color: "#9ba8bd", lineHeight: 1.6 }}>
            L’application a rencontré une erreur inattendue. Recharge la page. Si le problème revient,
            contacte le support avec l’heure de l’erreur.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              minHeight: "44px",
              padding: "0 18px",
              border: 0,
              borderRadius: "10px",
              background: "#f5c542",
              color: "#111827",
              fontWeight: 800,
              cursor: "pointer"
            }}
          >
            Recharger CASH ZONE
          </button>
        </main>
      );
    }

    return this.props.children;
  }
}

// Initialize Telegram's Mini App shell here. App.jsx sends signed initData to the
// server-side telegram-auth function and exchanges its one-time magic-link hash for
// a Supabase session; the bot token and signature verification stay server-side.
const telegramWebApp = window.Telegram?.WebApp;
if (telegramWebApp) {
  try {
    telegramWebApp.ready();
    telegramWebApp.expand();
  } catch (error) {
    console.warn("Telegram Mini App display initialization failed:", error);
  }
}

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error('Élément racine "#root" introuvable dans index.html.');
}

const normalizedPath = window.location.pathname.replace(/\/+$/, "");
const routeParams = new URLSearchParams(window.location.search);
const telegramStartParam = window.Telegram?.WebApp?.initDataUnsafe?.start_param;
const hasOwnerPageRoute = routeParams.has("ownerPage");
const isOwnerStudio = !hasOwnerPageRoute && (
  normalizedPath.endsWith("/owner-studio")
  || routeParams.get("owner") === "1"
  || (Boolean(window.Telegram?.WebApp?.initData) && telegramStartParam === "owner")
);

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <AppErrorBoundary>
      {isOwnerStudio ? (
        <Suspense fallback={
          <main role="status" style={{ minHeight: "100vh", display: "grid", placeContent: "center", padding: "24px", background: "#080c16", color: "#f7f8fb", fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
            Chargement de l’espace OWNER…
          </main>
        }>
          <OwnerStudio />
        </Suspense>
      ) : <App />}
    </AppErrorBoundary>
  </React.StrictMode>
);
