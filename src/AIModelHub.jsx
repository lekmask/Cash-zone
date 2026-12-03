import React, { useEffect, useMemo, useState } from "react";
import { Activity, Bot, CheckCircle2, CircleAlert, Cpu, KeyRound, LoaderCircle, RefreshCw, Send, Sparkles, Zap } from "lucide-react";
import { supabase } from "./supabase";

const PROVIDER_SECRETS = {
  openai: ["OPENAI_API_KEY", "OPENAI_MODEL"],
  openrouter: ["OPENROUTER_API_KEY", "OPENROUTER_MODEL"],
  groq: ["GROQ_API_KEY", "GROQ_MODEL"],
  cerebras: ["CEREBRAS_API_KEY", "CEREBRAS_MODEL"],
  gemini: ["GEMINI_API_KEY", "GEMINI_MODEL"],
  anthropic: ["ANTHROPIC_API_KEY", "ANTHROPIC_MODEL"],
  mistral: ["MISTRAL_API_KEY", "MISTRAL_MODEL"],
  deepseek: ["DEEPSEEK_API_KEY", "DEEPSEEK_MODEL"],
  together: ["TOGETHER_API_KEY", "TOGETHER_MODEL"],
  cloudflare: ["CLOUDFLARE_AI_TOKEN", "CLOUDFLARE_AI_MODEL", "CLOUDFLARE_ACCOUNT_ID"]
};
const FREE_LABELS = {
  possible: "Modèles gratuits possibles · selon disponibilité",
  limited: "Quota gratuit limité · conditions fournisseur",
  variable: "Essai / quota éventuel · à vérifier",
  paid: "Payant ou crédits requis"
};

export default function AIModelHub() {
  const [providers, setProviders] = useState([]);
  const [provider, setProvider] = useState("auto");
  const [messages, setMessages] = useState([]);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastRun, setLastRun] = useState(null);
  const [note, setNote] = useState("");

  const configuredCount = useMemo(() => providers.filter(item => item.configured).length, [providers]);
  const selectedProvider = providers.find(item => item.id === provider);

  const refreshCatalog = async () => {
    if (!supabase) { setError("Supabase n'est pas configuré dans cette version de l'application."); return; }
    setCatalogLoading(true); setError("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("ai-gateway", { body: { action: "catalog" } });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      setProviders(Array.isArray(data?.providers) ? data.providers : []);
      setNote(data?.note || "");
    } catch (err) {
      setError(err?.message || "Catalogue indisponible. Vérifie la session OWNER, le MFA et le déploiement de ai-gateway.");
    } finally { setCatalogLoading(false); }
  };

  useEffect(() => { refreshCatalog(); }, []);

  const send = async () => {
    const value = prompt.trim();
    if (!value || loading || !supabase) return;
    const next = [...messages, { role: "user", content: value }];
    setMessages(next); setPrompt(""); setLoading(true); setError("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("ai-gateway", {
        body: { action: "chat", provider, messages: next }
      });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      setMessages(current => [...current, {
        role: "assistant",
        content: data.text,
        provider: data.provider,
        model: data.model,
        fallbackUsed: data.fallbackUsed
      }]);
      setLastRun({ provider: data.provider, model: data.model, fallbackUsed: data.fallbackUsed, at: new Date().toLocaleTimeString("fr-FR") });
    } catch (err) {
      setError(err?.message || "Le moteur multi-IA n'a pas répondu.");
      setMessages(current => [...current, { role: "assistant", content: "Je n'ai pas pu obtenir de réponse. Vérifie la configuration des fournisseurs et le quota." }]);
    } finally { setLoading(false); }
  };

  return (
    <section className="ai-model-hub">
      <div className="ai-model-summary">
        <article><span>Fournisseurs configurés</span><strong>{configuredCount}/{providers.length || 10}</strong><small><Activity size={13}/> Détectés côté serveur</small></article>
        <article><span>Routage intelligent</span><strong>Auto-failover</strong><small><Zap size={13}/> Bascule en cas de panne ou quota</small></article>
        <article><span>Sécurité</span><strong>OWNER + MFA</strong><small><KeyRound size={13}/> Clés jamais envoyées au navigateur</small></article>
      </div>

      <div className="ai-panel ai-provider-panel">
        <div className="ai-panel-title">
          <div><h3>Catalogue des moteurs IA</h3><p>Connecte plusieurs fournisseurs et laisse CASH ZONE choisir un moteur disponible.</p></div>
          <button className="ai-icon-button" onClick={refreshCatalog} disabled={catalogLoading}><RefreshCw size={15}/> Actualiser</button>
        </div>
        <div className="ai-provider-auto">
          <div className="ai-provider-icon"><Sparkles size={20}/></div>
          <div><strong>Routage automatique CASH ZONE</strong><small>Essaie les fournisseurs configurés dans l'ordre serveur, puis bascule si un service est indisponible.</small></div>
          <button className={provider === "auto" ? "ai-provider-selected" : "ai-provider-choose"} onClick={() => setProvider("auto")}>{provider === "auto" ? "Sélectionné" : "Choisir"}</button>
        </div>
        <div className="ai-provider-grid">
          {providers.map(item => (
            <article className={`ai-provider-card ${provider === item.id ? "is-selected" : ""}`} key={item.id}>
              <div className="ai-provider-card-top">
                <div className="ai-provider-icon"><Cpu size={18}/></div>
                <span className={item.paidLocked ? "ai-provider-status missing" : item.configured ? "ai-provider-status ready" : "ai-provider-status missing"}>{item.paidLocked ? "Payant bloqué" : item.configured ? "Connecté" : "À configurer"}</span>
              </div>
              <strong>{item.label}</strong>
              <small>{item.model || "Modèle non renseigné"}</small>
              <p>{FREE_LABELS[item.freeTier] || "Conditions et quotas à vérifier"}</p>
              <button disabled={!item.configured || item.paidLocked} className={provider === item.id ? "ai-provider-selected" : "ai-provider-choose"} onClick={() => setProvider(item.id)}>
                {provider === item.id ? "Sélectionné" : item.paidLocked ? "Bloqué · coût possible" : item.configured ? "Utiliser ce moteur" : "Clé serveur requise"}
              </button>
            </article>
          ))}
        </div>
        {catalogLoading && <div className="ai-model-loading"><LoaderCircle size={16}/> Lecture du catalogue serveur…</div>}
        {note && <p className="ai-model-note"><CircleAlert size={15}/>{note}</p>}
      </div>

      <div className="ai-panel ai-provider-chat">
        <div className="ai-panel-title"><div><h3>Laboratoire de test multi-IA</h3><p>Teste une question avec un fournisseur précis ou le routage automatique.</p></div><Bot size={20}/></div>
        <div className="ai-chat-transcript" aria-live="polite">
          {!messages.length && <div className="ai-chat-empty"><Sparkles size={24}/><strong>Le laboratoire est prêt</strong><span>Envoie une question pour vérifier le moteur connecté.</span></div>}
          {messages.map((message, index) => <div className={`ai-chat-message ${message.role}`} key={index}>
            <span>{message.role === "user" ? "OWNER" : message.provider ? `${message.provider} · ${message.model}` : "CASH ZONE"}</span>
            <p>{message.content}</p>
            {message.fallbackUsed && <small>Un fournisseur précédent était indisponible : bascule automatique effectuée.</small>}
          </div>)}
          {loading && <div className="ai-chat-working"><LoaderCircle size={16}/> Le moteur réfléchit…</div>}
        </div>
        <div className="ai-chat-compose">
          <textarea value={prompt} onChange={event => setPrompt(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(); } }} placeholder="Écris une question pour tester le moteur IA…" rows={3} maxLength={4000}/>
          <button className="ai-save-button" onClick={send} disabled={!prompt.trim() || loading}><Send size={16}/> Envoyer</button>
        </div>
        {lastRun && <small className="ai-last-run"><CheckCircle2 size={13}/> Dernière réponse : {lastRun.provider} / {lastRun.model} · {lastRun.at}{lastRun.fallbackUsed ? " · bascule effectuée" : ""}</small>}
      </div>

      <div className="ai-panel ai-provider-setup">
        <div className="ai-panel-title"><div><h3>Clés et modèles à configurer</h3><p>Ajoute uniquement les variables nécessaires dans Supabase → Edge Function Secrets.</p></div><KeyRound size={19}/></div>
        <div className="ai-secret-grid">
          {Object.entries(PROVIDER_SECRETS).map(([id, names]) => <div key={id}><strong>{id}</strong><code>{names.join(" · ")}</code></div>)}
          <div><strong>Routage</strong><code>AI_PROVIDER_ORDER (facultatif)</code></div>
        </div>
        <div className="ai-callout"><KeyRound size={17}/><p>Ne colle jamais tes clés ici, dans GitHub ou dans le navigateur. Les fournisseurs payants nécessitent leurs propres clés et facturation. Les offres gratuites ont des quotas, restrictions et conditions qui changent.</p></div>
      </div>
      {error && <div className="ai-model-error" role="alert">{error}</div>}
      {selectedProvider && !selectedProvider.configured && <div className="ai-model-note"><CircleAlert size={15}/> Ce fournisseur n'est pas encore configuré. Le routage automatique utilisera les moteurs disponibles.</div>}
      {selectedProvider?.paidLocked && <div className="ai-model-note"><CircleAlert size={15}/> Ce modèle est bloqué en mode sans paiement. Il ne sera activé qu'après autorisation explicite côté serveur.</div>}
    </section>
  );
}
