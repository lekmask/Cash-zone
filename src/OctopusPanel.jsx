import React, { useCallback, useEffect, useRef, useState } from "react";
import { Activity, AudioLines, Bot, ChevronDown, Mic, MicOff, RefreshCw, Send, ShieldCheck, Volume2, Wifi } from "lucide-react";
import "./octopus-panel.css";
import { detectVoiceCapabilities, resolveVoiceMode } from "./octopus/voice-capabilities.js";

const gateway = "octopus-gateway";
const newId = () => window.crypto?.randomUUID?.() || null;

export default function OctopusPanel({ supabase, session, compact = false }) {
  const [conversationId, setConversationId] = useState(null);
  const [events, setEvents] = useState([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [voiceMode, setVoiceMode] = useState("auto");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const [showWidgets, setShowWidgets] = useState(true);
  const [widgets, setWidgets] = useState({ status: true, memory: true, agents: true });
  const [widgetOrder, setWidgetOrder] = useState(["status", "memory", "agents"]);
  const [memoryStatus, setMemoryStatus] = useState(null);
  const listRef = useRef(null);
  const recognitionRef = useRef(null);
  const voiceCapabilities = detectVoiceCapabilities();
  const speechAvailable = voiceCapabilities.speechInput;
  const speechOutputAvailable = voiceCapabilities.speechOutput;
  const resolvedVoiceMode = resolveVoiceMode(voiceMode, voiceCapabilities);

  const invoke = useCallback(async body => {
    if (!supabase || !session?.user?.id) throw new Error("Session OWNER indisponible.");
    const { data, error: invokeError } = await supabase.functions.invoke(gateway, { body });
    if (invokeError) {
      let message = invokeError.message || "Passerelle OCTOPUS indisponible.";
      if (invokeError.context instanceof Response) {
        try { const detail = await invokeError.context.json(); if (detail?.error) message = detail.error; } catch {}
      }
      throw new Error(message);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }, [supabase, session?.user?.id]);

  const loadHistory = useCallback(async id => {
    const data = await invoke({ action: "history", conversation_id: id });
    setEvents(Array.isArray(data.items) ? data.items : []);
  }, [invoke]);

  const refreshMemoryStatus = useCallback(async () => {
    if (!supabase || !session?.user?.id) throw new Error("Session OWNER indisponible.");
    const { data, error: statusError } = await supabase.functions.invoke("memory-cloud", { body: { action: "status" } });
    if (statusError || data?.error) throw new Error(data?.error || statusError?.message || "Statut Memory Cloud indisponible.");
    setMemoryStatus(data);
    return data;
  }, [supabase, session?.user?.id]);

  useEffect(() => {
    let alive = true;
    if (!session?.user?.id || !supabase) {
      setLoading(false);
      setError("Connecte-toi avec le compte OWNER pour ouvrir OCTOPUS.");
      return undefined;
    }
    setLoading(true);
    setError("");
    (async () => {
      try {
        const initialized = await invoke({ action: "get_or_create" });
        if (!alive) return;
        const id = initialized?.conversation?.id;
        if (!id) throw new Error("Identifiant de conversation manquant.");
        setConversationId(id);
        const history = await invoke({ action: "history", conversation_id: id });
        if (alive) setEvents(Array.isArray(history.items) ? history.items : []);
        try {
          const savedLayout = await invoke({ action: "layout_get" });
          if (alive && Array.isArray(savedLayout?.layout?.order) && savedLayout?.layout?.visible) {
            setWidgetOrder(savedLayout.layout.order);
            setWidgets(savedLayout.layout.visible);
          }
        } catch {
          if (alive) setVoiceNotice("La synchronisation des widgets sera disponible après activation du schéma OCTOPUS.");
        }
        try { await refreshMemoryStatus(); }
        catch { if (alive) setMemoryStatus({ unavailable: true }); }
      } catch (reason) {
        if (alive) setError(reason?.message || "Initialisation OCTOPUS impossible.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [invoke, refreshMemoryStatus, session?.user?.id, supabase]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [events]);

  // Poll the owner-scoped gateway so the same conversation appears on both
  // surfaces/devices without exposing direct table access to browser clients.
  useEffect(() => {
    if (!conversationId || loading) return undefined;
    let active = true;
    let inFlight = false;
    const pollHistory = async () => {
      if (inFlight || busy) return;
      inFlight = true;
      try {
        const data = await invoke({ action: "history", conversation_id: conversationId });
        if (active && Array.isArray(data.items)) setEvents(data.items);
      } catch {
        // Keep the last known conversation visible during temporary network loss.
      } finally {
        inFlight = false;
      }
    };
    const timer = window.setInterval(pollHistory, 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [conversationId, loading, busy, invoke]);


  useEffect(() => () => {
    recognitionRef.current?.stop?.();
    if (speechOutputAvailable) window.speechSynthesis.cancel();
  }, [speechOutputAvailable]);

  const refresh = async () => {
    if (!conversationId || busy) return;
    setLoading(true);
    setError("");
    try {
      await Promise.all([loadHistory(conversationId), refreshMemoryStatus().catch(() => setMemoryStatus({ unavailable: true }))]);
    } catch (reason) { setError(reason?.message || "Actualisation impossible."); }
    finally { setLoading(false); }
  };

  const send = async event => {
    event?.preventDefault?.();
    const content = draft.trim();
    if (!content || !conversationId || busy) return;
    const eventId = newId();
    if (!eventId) { setError("Identifiant sécurisé indisponible sur cet appareil."); return; }
    setBusy(true);
    setError("");
    setDraft("");
    const optimistic = {
      event_id: eventId, conversation_id: conversationId, event_type: "USER_MESSAGE",
      actor_id: session.user.id, surface: compact ? "cash_zone" : "owner_workspace",
      content, created_at: new Date().toISOString(), pending: true
    };
    setEvents(previous => [...previous, optimistic]);
    let messageSaved = false;
    try {
      const responseEventId = newId();
      if (!responseEventId) throw new Error("Identifiant de réponse sécurisé indisponible.");
      await invoke({
        action: "append_user_message",
        event_id: eventId,
        conversation_id: conversationId,
        surface: compact ? "cash_zone" : "owner_workspace",
        event_type: "USER_MESSAGE",
        content,
        metadata: { client: "octopus-panel" }
      });
      messageSaved = true;
      await loadHistory(conversationId);
      try {
        const response = await invoke({
          action: "respond",
          source_event_id: eventId,
          response_event_id: responseEventId,
          conversation_id: conversationId
        });
        setVoiceNotice("Réponse OCTOPUS reçue via le routeur IA gratuit autorisé.");
        if (response?.event?.content && speechOutputAvailable) speakText(response.event.content);
      } catch (responseError) {
        setError("Ton message est bien enregistré. Réponse IA indisponible : " + (responseError?.message || "aucun fournisseur gratuit autorisé n'est configuré."));
      }
      await loadHistory(conversationId);
    } catch (reason) {
      if (!messageSaved) {
        setEvents(previous => previous.filter(item => item.event_id !== eventId));
        setDraft(content);
        setError(reason?.message || "Enregistrement du message impossible.");
      } else {
        setError("Ton message est enregistré, mais l'actualisation de la conversation a échoué : " + (reason?.message || "erreur inconnue."));
      }
    } finally { setBusy(false); }
  };

  const startListening = () => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceNotice("La reconnaissance vocale n'est pas prise en charge par ce navigateur. Tu peux continuer en texte.");
      return;
    }
    try {
      const recognition = new Recognition();
      recognition.lang = "fr-FR";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = event => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) setDraft(previous => previous ? previous + " " + transcript : transcript);
      };
      recognition.onerror = event => setVoiceNotice("Micro : " + (event.error || "indisponible") + ". Le chat texte reste disponible.");
      recognition.onend = () => setListening(false);
      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
      setVoiceNotice("Écoute via l'API vocale du navigateur activée.");
    } catch {
      setListening(false);
      setVoiceNotice("Impossible d'activer le micro. Vérifie les autorisations du navigateur.");
    }
  };

  const stopListening = () => {
    recognitionRef.current?.stop?.();
    setListening(false);
  };

  const speakText = text => {
    if (!speechOutputAvailable || !text) return false;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "fr-FR";
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => { setSpeaking(false); setVoiceNotice("Lecture vocale interrompue."); };
    window.speechSynthesis.speak(utterance);
    return true;
  };

  const speakLatest = () => {
    if (!speechOutputAvailable) {
      setVoiceNotice("La synthèse vocale du navigateur n'est pas disponible sur cet appareil.");
      return;
    }
    const latest = [...events].reverse().find(item => item.event_type === "ASSISTANT_MESSAGE" || item.role === "assistant");
    if (!latest?.content && !latest?.text) {
      setVoiceNotice("Aucune réponse IA à lire pour le moment.");
      return;
    }
    speakText(latest.content || latest.text);
  };

  const persistWidgetLayout = async (order, visible) => {
    setWidgetOrder(order);
    setWidgets(visible);
    try {
      await invoke({ action: "layout_save", layout: { order, visible } });
    } catch (reason) {
      setVoiceNotice("Disposition modifiée sur cet écran, synchronisation serveur en attente : " + (reason?.message || "indisponible."));
    }
  };

  const toggleWidget = key => {
    const nextVisible = { ...widgets, [key]: !widgets[key] };
    void persistWidgetLayout(widgetOrder, nextVisible);
  };

  const reorderWidgets = (source, target) => {
    if (!source || !target || source === target || !widgetOrder.includes(source) || !widgetOrder.includes(target)) return;
    const nextOrder = [...widgetOrder];
    nextOrder.splice(nextOrder.indexOf(source), 1);
    nextOrder.splice(nextOrder.indexOf(target), 0, source);
    void persistWidgetLayout(nextOrder, widgets);
  };

  const moveWidget = (key, direction) => {
    const index = widgetOrder.indexOf(key);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= widgetOrder.length) return;
    const nextOrder = [...widgetOrder];
    [nextOrder[index], nextOrder[target]] = [nextOrder[target], nextOrder[index]];
    void persistWidgetLayout(nextOrder, widgets);
  };

  const widgetContent = {
    status: { icon: Wifi, title: "Passerelle", detail: conversationId ? "Conversation initialisée" : "En attente" },
    memory: {
      icon: Activity,
      title: "Blomp · connecteur existant",
      detail: memoryStatus?.unavailable ? "Statut indisponible · aucune écriture lancée"
        : memoryStatus ? [
          memoryStatus.blomp?.configured
            ? `Connecteur S3 compatible · ${memoryStatus.accounts_count || 0} compte(s) actif(s)`
            : "Aucun compte Blomp S3 actif détecté",
          `uploads ${memoryStatus.uploads_enabled ? "autorisés" : "verrouillés"}`,
          `mémoire IA ${memoryStatus.ai_memory_writes_enabled ? "autorisée" : "verrouillée"}`,
          memoryStatus.roundtrip_verified_at ? "aller-retour vérifié" : "aller-retour non vérifié",
          "cible FTP/SFTP à intégrer"
        ].join(" · ")
        : "Lecture du connecteur S3 existant…" 
    },
    agents: { icon: Bot, title: "Agents", detail: "Inactifs · autorisation OWNER" }
  };

  return <main className={`octopus-shell ${compact ? "octopus-compact" : ""}`}>
    <header className="octopus-header">
      <div className="octopus-brand-mark"><Bot size={23}/></div>
      <div className="octopus-heading"><span>INTERFACE CENTRALE OWNER</span><h2>OCTOPUS</h2><p>Une identité · Une conversation · Deux espaces</p></div>
      <div className="octopus-header-actions">
        <span className="octopus-secure"><ShieldCheck size={13}/> OWNER</span>
        <button type="button" onClick={refresh} disabled={loading || busy} aria-label="Actualiser"><RefreshCw size={16}/></button>
      </div>
    </header>

    <div className="octopus-layout">
      <section className="octopus-chat-card">
        <div className="octopus-chat-top">
          <div><b>Conversation centrale</b><small>{conversationId ? "Identité octopus_owner · synchronisation serveur" : "Initialisation…"}</small></div>
          <button type="button" onClick={() => setShowWidgets(value => !value)}><Activity size={15}/> Widgets <ChevronDown size={14}/></button>
        </div>
        {showWidgets && <div className="octopus-widget-strip">
          {widgetOrder.filter(key => widgets[key]).map(key => {
            const item = widgetContent[key];
            const WidgetIcon = item.icon;
            return <div className="octopus-widget" key={key} draggable
              onDragStart={event => event.dataTransfer.setData("text/plain", key)}
              onDragOver={event => event.preventDefault()}
              onDrop={event => { event.preventDefault(); reorderWidgets(event.dataTransfer.getData("text/plain"), key); }}>
              <WidgetIcon size={15}/>
              <span><b>{item.title}</b><small>{item.detail}</small></span>
              <button type="button" className="octopus-widget-move" onClick={() => moveWidget(key, -1)} aria-label={"Déplacer " + item.title + " vers le haut"}>↑</button>
              <button type="button" className="octopus-widget-move" onClick={() => moveWidget(key, 1)} aria-label={"Déplacer " + item.title + " vers le bas"}>↓</button>
            </div>;
          })}
          <div className="octopus-widget-toggles">
            <button type="button" className="octopus-widget-settings" onClick={() => toggleWidget("agents")}>{widgets.agents ? "Masquer" : "Afficher"} agents</button>
            <button type="button" className="octopus-widget-settings" onClick={() => toggleWidget("memory")}>{widgets.memory ? "Masquer" : "Afficher"} mémoire</button>
            <button type="button" className="octopus-widget-settings" onClick={() => toggleWidget("status")}>{widgets.status ? "Masquer" : "Afficher"} état</button>
          </div>
        </div>}
        <div className="octopus-events" ref={listRef} aria-live="polite">
          {loading && <p className="octopus-empty">Chargement de la conversation commune…</p>}
          {!loading && events.length === 0 && <div className="octopus-empty"><Bot size={28}/><b>Bonjour, je suis OCTOPUS.</b><span>Le canal central est initialisé. Envoie un premier message pour vérifier son enregistrement partagé.</span></div>}
          {events.map(item => <article className={`octopus-message ${item.event_type === "USER_MESSAGE" ? "from-owner" : "from-system"}`} key={item.event_id || item.id}>
            <small>{item.event_type === "USER_MESSAGE" ? "OWNER" : item.event_type || item.role || "SYSTÈME"} · {item.surface || "central"}</small>
            <p>{item.content || item.text}</p>
            {item.pending && <em>Enregistrement…</em>}
          </article>)}
        </div>
        {error && <p className="octopus-error" role="alert">{error}</p>}
        {voiceNotice && <p className="octopus-voice-notice" aria-live="polite">{voiceNotice}</p>}
        <form className="octopus-composer" onSubmit={send}>
          <textarea value={draft} onChange={event => setDraft(event.target.value)} placeholder="Écris à Octopus…" rows={2} maxLength={12000}/>
          <div className="octopus-composer-actions">
            <label>Voix
              <select value={voiceMode} onChange={event => { setVoiceMode(event.target.value); const selected = resolveVoiceMode(event.target.value, voiceCapabilities); setVoiceNotice(selected.reason === "ADVANCED_TRANSPORT_NOT_CONFIGURED" ? "Voix avancée indisponible : aucun transport audio temps réel n’est configuré. Bascule vers les fonctions vocales du navigateur, sans service payant." : selected.mode === "text" ? "Aucune API vocale compatible détectée. Le chat texte reste disponible." : event.target.value === "local" ? "Mode navigateur : dictée et lecture vocale selon les fonctions et autorisations de cet appareil." : "Mode automatique : utilisation des fonctions vocales disponibles dans le navigateur."); }}>
                <option value="auto">Automatique</option><option value="local">Voix du navigateur</option><option value="advanced">IA gratuite + voix du navigateur</option>
              </select>
            </label>
            <button type="button" onClick={listening ? stopListening : startListening} aria-label={listening ? "Arrêter le micro" : "Dicter"}>{listening ? <MicOff size={17}/> : <Mic size={17}/>}</button>
            <button type="button" onClick={speakLatest} disabled={!speechOutputAvailable || speaking} aria-label="Lire la dernière réponse"><Volume2 size={17}/></button>
            <button type="submit" disabled={!draft.trim() || busy || !conversationId}><Send size={17}/> Envoyer</button>
          </div>
        </form>
        <footer className="octopus-footnote"><Wifi size={12}/> Les réponses passent par le routeur IA gratuit autorisé lorsque le fournisseur et ses permissions sont configurés. Si le quota gratuit est indisponible, OCTOPUS signale l’erreur sans basculer vers un service payant.</footer>
      </section>

      <aside className="octopus-side">
        <section><span className="octopus-side-icon"><ShieldCheck size={17}/></span><b>Gouvernance OWNER</b><p>Session vérifiée côté serveur. Les commandes sensibles restent bloquées sans approbation explicite.</p></section>
        <section><span className="octopus-side-icon"><AudioLines size={17}/></span><b>Voix hybride</b><p>Dictée et synthèse via les fonctions vocales du navigateur, selon sa compatibilité et ses autorisations. La conversation vocale temps réel reste à intégrer. Le connecteur Blomp S3 existant est consulté en lecture seule ; la cible FTP/SFTP choisie reste à intégrer, sans écriture.</p><small>{speechAvailable ? "Reconnaissance vocale détectée" : "Reconnaissance vocale non détectée"} · Mode actif : {resolvedVoiceMode.mode === "advanced" ? "avancé" : resolvedVoiceMode.mode === "local" ? "navigateur" : "texte"}</small></section>
        <section><span className="octopus-side-icon"><Bot size={17}/></span><b>Écosystème IA</b><p>Les agents internes seront raccordés via une passerelle contrôlée. Aucun accès automatique aux autres fils ChatGPT.</p></section>
      </aside>
    </div>
  </main>;
}
