import React,{useState} from "react";
import {ArrowUpRight,LockKeyhole,ShieldCheck,X} from "lucide-react";
import {supabase} from "./supabase";
const PUBLIC_KEY=String(import.meta.env.VITE_OFFERWALL_GG_PUBLIC_KEY||"").trim();
const OFFERWALL_ENABLED=import.meta.env.VITE_OFFERWALL_GG_ENABLED==="true";
export default function OfferwallGG({authenticated=false}){
  const [userRef,setUserRef]=useState("");const [open,setOpen]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState("");
  const launch=async()=>{if(!authenticated||!PUBLIC_KEY||busy)return;setBusy(true);setError("");try{const {data,error:rpcError}=await supabase.rpc("get_offerwall_gg_user_ref");if(rpcError)throw rpcError;const ref=typeof data==="string"?data:data?.get_offerwall_gg_user_ref;if(!ref)throw new Error("Identifiant partenaire indisponible. Réessaie après reconnexion.");setUserRef(ref);setOpen(true);}catch(err){setError(err?.message||"Impossible d'ouvrir les offres partenaires.");}finally{setBusy(false);}};
  const wallUrl=userRef&&PUBLIC_KEY?`https://offerwall.gg/wall/${encodeURIComponent(PUBLIC_KEY)}?userId=${encodeURIComponent(userRef)}`:"";
  const supportUrl=wallUrl?`https://offerwall.gg/wall/${encodeURIComponent(PUBLIC_KEY)}/support?userId=${encodeURIComponent(userRef)}`:"";
  return <><section className="free-video-section" aria-labelledby="offerwall-heading">
    <div className="section-title"><div><p className="eyebrow">PARTENAIRE EXTERNE</p><h2 id="offerwall-heading">Missions rémunérées</h2></div><span className="free-video-badge">OFFRES PARTENAIRES</span></div>
    {!authenticated?<div className="auth-required-card"><LockKeyhole size={18}/><div><strong>Connexion requise</strong><span>Connecte-toi pour ouvrir les offres et rattacher les récompenses à ton compte.</span></div></div>
    :(!PUBLIC_KEY||!OFFERWALL_ENABLED)?<div className="earnings-readiness-card" role="status"><span className="earnings-readiness-icon"><LockKeyhole size={20}/></span><div><span className="earnings-status-label">INTÉGRATION PRÉPARÉE · EN ATTENTE DU PARTENAIRE</span><h3>Le mur n'est pas encore connecté</h3><p>La clé publique de l'emplacement Offerwall.GG sera ajoutée aux variables de build après validation du site par le partenaire. Aucune offre fictive ni récompense simulée n'est affichée.</p></div></div>
    :<div className="earnings-readiness-card"><span className="earnings-readiness-icon"><ShieldCheck size={20}/></span><div><span className="earnings-status-label">RÉCOMPENSES VÉRIFIÉES CÔTÉ SERVEUR</span><h3>Ouvre les offres disponibles</h3><p>Les offres dépendent de ton pays et de ton appareil. Les récompenses confirmées sont créditées en points FREE, jamais directement en euros.</p><button type="button" className="primary-button" onClick={launch} disabled={busy}>{busy?"Préparation…":"Ouvrir les offres"} <ArrowUpRight size={15}/></button></div></div>}
    {error&&<p className="auth-message auth-message-error" role="alert">{error}</p>}
    <p className="free-video-disclaimer">Le mur est fourni par Offerwall.GG. Lis les conditions de chaque offre. Les conversions peuvent être annulées par l'annonceur ; les ajustements sont journalisés et les portefeuilles restent non négatifs.</p>
  </section>
  {open&&wallUrl&&<div role="dialog" aria-modal="true" aria-label="Offres partenaires Offerwall.GG" style={{position:"fixed",inset:0,zIndex:10000,background:"#080c16",display:"flex",flexDirection:"column",padding:"max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom))"}}>
    <header style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,padding:"8px 4px 12px",color:"#fff"}}><div><strong>Offres partenaires</strong><div style={{fontSize:12,opacity:.72}}>Offerwall.GG · CASH ZONE</div></div><button type="button" className="secondary-button" onClick={()=>setOpen(false)} aria-label="Fermer les offres"><X size={18}/> Fermer</button></header>
    <iframe title="Mur d'offres Offerwall.GG" src={wallUrl} allow="clipboard-write" referrerPolicy="strict-origin-when-cross-origin" style={{border:0,borderRadius:12,background:"#fff",width:"100%",flex:1,minHeight:0}}/>
    <a href={supportUrl} target="_blank" rel="noreferrer" style={{color:"#d9c06a",padding:"10px 4px",fontSize:13}}>Signaler une offre non créditée <ArrowUpRight size={13}/></a>
  </div>}</>;
}
