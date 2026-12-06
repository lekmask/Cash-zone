import React, { useCallback, useEffect, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, Clock3, LockKeyhole, RefreshCw, ShieldCheck, Smartphone, XCircle } from "lucide-react";
import { supabase } from "./supabase";
import "./environment-awareness.css";

const SLOT_LABELS = { "iphone-se": "iPhone SE", "iphone-13": "iPhone 13" };
const DB_NAME = "cash-zone-device-keys";
const STORE = "device-keys";
const APP_VERSION = "environment-enrollment-v1";

function openKeyDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "slot" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function keyRecord(slot) {
  const db = await openKeyDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).get(slot);
    request.onsuccess = () => { db.close(); resolve(request.result || null); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}
async function saveKeyRecord(record) {
  const db = await openKeyDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readwrite").objectStore(STORE).put(record);
    request.onsuccess = () => { db.close(); resolve(); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}
async function removeKeyRecord(slot) {
  const db = await openKeyDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readwrite").objectStore(STORE).delete(slot);
    request.onsuccess = () => { db.close(); resolve(); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}
const toBase64Url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
async function signedChallenge(challenge, privateKey) {
  const message = [challenge.purpose, challenge.id, challenge.nonce, challenge.owner_id, challenge.slot, challenge.device_id || "", challenge.expires_at].join("\n");
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privateKey, new TextEncoder().encode(message));
  return toBase64Url(signature);
}
async function invoke(body) {
  const { data, error } = await supabase.functions.invoke("owner-device-enrollment", { body });
  if (error) {
    let message = error.message || "Service d'enrôlement indisponible.";
    if (error.context instanceof Response) {
      try { const detail = await error.context.json(); if (detail?.error) message = detail.error; } catch {}
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}
function StateBadge({ state }) {
  const Icon = state === "HEALTHY" || state === "ENROLLED" ? CheckCircle2 : state === "REVOKED" ? XCircle : state === "STALE" ? Clock3 : AlertTriangle;
  return <span className={`cz-env-state state-${String(state || "UNKNOWN").toLowerCase()}`}><Icon size={12}/>{state || "UNKNOWN"}</span>;
}

export default function EnvironmentAwarenessPanel() {
  const [snapshot, setSnapshot] = useState(null);
  const [slot, setSlot] = useState("iphone-se");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setBusy("snapshot"); setError("");
    try { setSnapshot(await invoke({ action: "snapshot" })); }
    catch (e) { setError(e.message || "Inventaire indisponible."); }
    finally { setBusy(""); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const enroll = async () => {
    if (busy) return;
    if (!window.isSecureContext || !crypto?.subtle || !indexedDB) {
      setError("Cette fonction exige un navigateur sécurisé compatible Web Crypto et IndexedDB.");
      return;
    }
    setBusy("enroll"); setError(""); setMessage("");
    try {
      const current = await keyRecord(slot);
      if (current) {
        const liveSnapshot = await invoke({ action: "snapshot" });
        const registered = (liveSnapshot.devices || []).find(device => device.id === current.deviceId);
        if (registered && registered.status !== "REVOKED") throw new Error("Une clé active existe déjà pour cet emplacement. Révoque l'appareil avant de le remplacer.");
        await removeKeyRecord(slot);
      }
      const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
      const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
      const issued = await invoke({ action: "challenge", purpose: "enroll", slot });
      const signature = await signedChallenge(issued.challenge, pair.privateKey);
      const result = await invoke({
        action: "enroll", challenge_id: issued.challenge.id, signature, public_jwk: publicJwk,
        app_version: APP_VERSION, user_agent_hint: navigator.userAgent.slice(0, 180)
      });
      await saveKeyRecord({ slot, deviceId: result.device.id, privateKey: pair.privateKey, createdAt: new Date().toISOString() });
      setMessage(`${SLOT_LABELS[slot]} enrôlé avec une clé propre à ce navigateur. L'identité du modèle physique n'est pas attestée.`);
      await refresh();
    } catch (e) { setError(e.message || "Enrôlement impossible."); }
    finally { setBusy(""); }
  };

  const heartbeat = async device => {
    if (busy) return;
    setBusy(`heartbeat-${device.id}`); setError(""); setMessage("");
    try {
      const local = await keyRecord(device.slot);
      if (!local || local.deviceId !== device.id) throw new Error("La clé privée locale de cet appareil est absente. Aucun heartbeat ne sera envoyé.");
      const issued = await invoke({ action: "challenge", purpose: "heartbeat", slot: device.slot, device_id: device.id });
      const signature = await signedChallenge(issued.challenge, local.privateKey);
      await invoke({ action: "heartbeat", challenge_id: issued.challenge.id, signature, app_version: APP_VERSION });
      setMessage(`Présence signée reçue pour ${SLOT_LABELS[device.slot]}.`);
      await refresh();
    } catch (e) { setError(e.message || "Heartbeat impossible."); }
    finally { setBusy(""); }
  };

  const revoke = async device => {
    if (busy || !window.confirm(`Révoquer la liaison de ${SLOT_LABELS[device.slot]} ? La clé locale sera également effacée sur cet appareil.`)) return;
    setBusy(`revoke-${device.id}`); setError(""); setMessage("");
    try {
      await invoke({ action: "revoke", device_id: device.id });
      const local = await keyRecord(device.slot);
      if (local?.deviceId === device.id) await removeKeyRecord(device.slot);
      setMessage(`Liaison de ${SLOT_LABELS[device.slot]} révoquée côté serveur.`);
      await refresh();
    } catch (e) { setError(e.message || "Révocation impossible."); }
    finally { setBusy(""); }
  };

  const devices = snapshot?.devices || [];
  const services = snapshot?.services || [];
  const usedSlots = new Set(devices.filter(d => d.status !== "REVOKED").map(d => d.slot));
  return <div className="cz-env-page">
    <div className="cz-env-intro"><div><span className="cz-env-eyebrow"><Activity size={13}/> OWNER ENVIRONMENT AWARENESS</span><h2>Perception commune de l’environnement</h2><p>Inventaire provenant du serveur. Les appareils sont identifiés par une clé propre à chaque navigateur ; le nom de modèle reste un emplacement déclaré, pas une attestation matérielle.</p></div><button className="om-button secondary" onClick={refresh} disabled={Boolean(busy)}><RefreshCw size={14}/> Actualiser</button></div>
    {error && <p className="cz-env-error" role="alert">{error}</p>}
    {message && <p className="cz-env-message" role="status">{message}</p>}
    <section className="om-panel">
      <header><div><small>ENRÔLEMENT INDÉPENDANT</small><h3>iPhone SE / iPhone 13</h3></div><Smartphone size={18}/></header>
      <p className="om-muted">L'enrôlement crée une paire ECDSA P-256 distincte. La clé privée non exportable reste dans le stockage local du navigateur ; aucun accès au micro, à la caméra, aux contacts ou à la localisation n'est demandé.</p>
      <div className="cz-env-enroll">
        <label>Emplacement à enrôler<select value={slot} onChange={e=>setSlot(e.target.value)}><option value="iphone-se">iPhone SE</option><option value="iphone-13">iPhone 13</option></select></label>
        <button className="om-button" onClick={enroll} disabled={Boolean(busy)||usedSlots.has(slot)}><LockKeyhole size={14}/>{busy==="enroll"?"Enrôlement…":usedSlots.has(slot)?"Emplacement déjà enrôlé":"Enrôler cet appareil"}</button>
      </div>
      {devices.length ? <div className="cz-env-device-list">{devices.map(device=><article key={device.id}>
        <div><b>{SLOT_LABELS[device.slot] || device.slot}</b><StateBadge state={device.status}/><small>Clé {device.key_fingerprint?.slice(0,12) || "—"} · créé {device.created_at ? new Date(device.created_at).toLocaleString("fr-FR") : "—"}</small><small>Dernier heartbeat : {device.last_seen_at ? new Date(device.last_seen_at).toLocaleString("fr-FR") : "aucun"}</small></div>
        <div className="cz-env-actions"><button className="om-button secondary" onClick={()=>heartbeat(device)} disabled={Boolean(busy)||device.status==="REVOKED"}>Heartbeat signé</button><button className="om-button secondary" onClick={()=>revoke(device)} disabled={Boolean(busy)||device.status==="REVOKED"}>Révoquer</button></div>
      </article>)}</div> : <p className="om-muted">{busy==="snapshot"?"Chargement de l'inventaire…":"Aucun appareil enrôlé dans le registre serveur."}</p>}
    </section>
    <section className="om-panel">
      <header><div><small>INVENTAIRE DES SERVICES</small><h3>État observé des composants</h3></div><Activity size={18}/></header>
      <div className="cz-env-service-grid">{services.map(service=><article key={service.id}><b>{service.label}</b><StateBadge state={service.state}/><small>{service.source}</small></article>)}</div>
      <p className="cz-env-footnote">Les services affichés UNKNOWN ne sont pas déclarés en panne : leur télémétrie vérifiée n'est pas encore raccordée. Aucun état HEALTHY n'est inventé.</p>
    </section>
    <div className="om-note"><ShieldCheck size={16}/><span><b>Limite d'attestation.</b> WebCrypto crée une clé non exportable par le navigateur, mais cela ne prouve pas qu'elle est protégée par Secure Enclave. L'attestation matérielle iOS reste à développer et tester séparément sur les deux téléphones.</span></div>
  </div>;
}
