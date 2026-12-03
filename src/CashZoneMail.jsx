import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Archive, ArrowLeft, Inbox, Mail, MailOpen, Plus, RefreshCw, Send, ShieldCheck } from "lucide-react";

const EXTERNAL_MAIL_READY = false;

export default function CashZoneMail({ supabase, session }) {
  const [handle, setHandle] = useState("");
  const [messages, setMessages] = useState([]);
  const [selected, setSelected] = useState(null);
  const [folder, setFolder] = useState("inbox");
  const [composeOpen, setComposeOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [externalMode, setExternalMode] = useState(false);

  const load = useCallback(async () => {
    if (!session?.user?.id) return;
    setBusy(true);
    setNotice("");
    try {
      const mailbox = await supabase.rpc("cashzone_ensure_mailbox");
      if (mailbox.error) throw mailbox.error;
      const ownHandle = mailbox.data?.[0]?.handle;
      if (!ownHandle) throw new Error("La boîte CASH ZONE n'a pas pu être créée.");
      setHandle(ownHandle);
      const result = await supabase.from("cashzone_messages")
        .select("id,sender_id,recipient_id,subject,body,created_at,read_at,archived_at")
        .or(`sender_id.eq.${session.user.id},recipient_id.eq.${session.user.id}`)
        .order("created_at", { ascending: false }).limit(100);
      if (result.error) throw result.error;
      setMessages(result.data || []);
    } catch (error) {
      setNotice(error?.message || "Impossible de charger CASH ZONE MAIL.");
    } finally {
      setBusy(false);
    }
  }, [session?.user?.id, supabase]);

  useEffect(() => { load(); }, [load]);

  const visibleMessages = useMemo(() => messages.filter(message => {
    if (folder === "inbox") return message.recipient_id === session.user.id && !message.archived_at;
    if (folder === "sent") return message.sender_id === session.user.id;
    if (folder === "archive") return message.recipient_id === session.user.id && Boolean(message.archived_at);
    return false;
  }), [folder, messages, session.user.id]);

  const openMessage = async message => {
    setSelected(message);
    if (message.recipient_id === session.user.id && !message.read_at) {
      const { error } = await supabase.rpc("cashzone_mark_message_read", { p_message_id: message.id });
      if (!error) {
        const readAt = new Date().toISOString();
        setMessages(items => items.map(item => item.id === message.id ? { ...item, read_at: readAt } : item));
      }
    }
  };

  const sendMessage = async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setNotice("");
    try {
      const { error } = await supabase.rpc("cashzone_send_message", {
        p_recipient_handle: String(form.get("recipient") || "").trim().replace(/@cashzone$/i, ""),
        p_subject: String(form.get("subject") || ""),
        p_body: String(form.get("body") || "")
      });
      if (error) throw error;
      event.currentTarget.reset();
      setComposeOpen(false);
      setExternalMode(false);
      setFolder("sent");
      await load();
      setNotice("Message interne envoyé.");
    } catch (error) {
      setNotice(error?.message || "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  };

  const archiveMessage = async message => {
    const { error } = await supabase.from("cashzone_messages")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", message.id).eq("recipient_id", session.user.id);
    if (error) setNotice(error.message);
    else {
      setMessages(items => items.map(item => item.id === message.id ? { ...item, archived_at: new Date().toISOString() } : item));
      setSelected(null);
    }
  };

  const unreadCount = messages.filter(item => item.recipient_id === session.user.id && !item.read_at && !item.archived_at).length;

  return (
    <section className="page-section cz-mail-page">
      <header className="cz-mail-hero">
        <div><p className="eyebrow">MESSAGERIE PRIVÉE · CASH ZONE</p><h1>CASH ZONE <span>MAIL</span></h1><p>Ta boîte de réception et tes messages externes, au même endroit.</p></div>
        <div className="cz-mail-address"><Mail size={19}/><strong>{handle ? `${handle}@cashzone` : "Création de ta boîte…"}</strong><small>Alias interne · réservé aux membres</small></div>
      </header>

      <div className="cz-mail-layout">
        <aside className="cz-mail-sidebar">
          <button className={folder === "inbox" ? "active" : ""} onClick={() => { setFolder("inbox"); setSelected(null); }}><Inbox size={17}/> Réception <b>{unreadCount}</b></button>
          <button className={folder === "sent" ? "active" : ""} onClick={() => { setFolder("sent"); setSelected(null); }}><Send size={17}/> Envoyés</button>
          <button className={folder === "archive" ? "active" : ""} onClick={() => { setFolder("archive"); setSelected(null); }}><Archive size={17}/> Archives</button>
          <div className="cz-mail-security"><ShieldCheck size={17}/><span>Accès privé protégé par RLS</span></div>
          <button className="primary-button" onClick={() => { setComposeOpen(true); setSelected(null); }}><Plus size={17}/> Nouveau message</button>
          <button className="cz-mail-refresh" onClick={load} disabled={busy}><RefreshCw size={15}/> Actualiser</button>
        </aside>

        <div className="cz-mail-content">
          {notice && <p className="notice" role="status">{notice}</p>}
          {composeOpen ? (
            <form className="cz-mail-compose" onSubmit={sendMessage}>
              <div className="cz-mail-compose-head"><h2>Nouveau message</h2><button type="button" onClick={() => setComposeOpen(false)}>Fermer</button></div>
              <div className="cz-mail-mode">
                <button type="button" className={!externalMode ? "active" : ""} onClick={() => setExternalMode(false)}>Interne @cashzone</button>
                <button type="button" className={externalMode ? "active" : ""} onClick={() => setExternalMode(true)}>E-mail externe</button>
              </div>
              {externalMode ? (
                <div className="cz-mail-external-lock"><ShieldCheck size={20}/><div><strong>Passerelle externe non activée</strong><p>L'envoi et la réception Internet nécessitent un domaine vérifié, des enregistrements MX et un fournisseur SMTP. Aucun fournisseur payant n'est ajouté. Le mode externe restera bloqué tant que ces éléments gratuits et vérifiés ne sont pas disponibles.</p></div></div>
              ) : (
                <>
                  <label>Destinataire<input name="recipient" placeholder="pseudo ou pseudo@cashzone" required maxLength="40"/></label>
                  <label>Objet<input name="subject" placeholder="Objet du message" required maxLength="160"/></label>
                  <label>Message<textarea name="body" rows="7" maxLength="10000" required placeholder="Écris ton message…"/></label>
                  <button className="primary-button" type="submit" disabled={busy}><Send size={16}/> {busy ? "Envoi…" : "Envoyer"}</button>
                </>
              )}
            </form>
          ) : selected ? (
            <article className="cz-mail-reading">
              <button className="cz-mail-back" onClick={() => setSelected(null)}><ArrowLeft size={16}/> Retour à la liste</button>
              <div className="cz-mail-reading-head"><span>{selected.sender_id === session.user.id ? "Message envoyé" : "Message reçu"}</span><time>{new Date(selected.created_at).toLocaleString("fr-FR")}</time></div>
              <h2>{selected.subject}</h2>
              <p className="cz-mail-reading-meta">{selected.sender_id === session.user.id ? "À" : "De"} · membre CASH ZONE</p>
              <div className="cz-mail-body">{selected.body}</div>
              {selected.recipient_id === session.user.id && <button className="secondary-button" onClick={() => archiveMessage(selected)}><Archive size={16}/> Archiver</button>}
            </article>
          ) : (
            <div className="cz-mail-list">
              <div className="cz-mail-list-head"><h2>{folder === "inbox" ? "Boîte de réception" : folder === "sent" ? "Messages envoyés" : "Archives"}</h2><span>{visibleMessages.length} message(s)</span></div>
              {visibleMessages.map(message => (
                <button className={`cz-mail-row ${message.read_at ? "" : "unread"}`} key={message.id} onClick={() => openMessage(message)}>
                  <span className="cz-mail-row-icon">{message.read_at ? <MailOpen size={18}/> : <Mail size={18}/>}</span>
                  <span className="cz-mail-row-copy"><strong>{message.subject}</strong><small>{message.sender_id === session.user.id ? "À un membre" : "De CASH ZONE / membre"}</small></span>
                  <time>{new Date(message.created_at).toLocaleDateString("fr-FR")}</time>
                </button>
              ))}
              {!visibleMessages.length && <div className="cz-mail-empty"><Mail size={26}/><strong>Aucun message</strong><span>Ta boîte est prête pour tes échanges CASH ZONE.</span></div>}
            </div>
          )}
        </div>
      </div>
      <p className="cz-mail-footnote">Les alias @cashzone sont des identifiants internes, pas des adresses Internet. Aucun e-mail externe n'est envoyé tant que le domaine et la passerelle ne sont pas configurés.</p>
    </section>
  );
}
