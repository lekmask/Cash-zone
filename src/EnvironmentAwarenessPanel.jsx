import React from "react";
import { Activity, AlertTriangle, ShieldCheck } from "lucide-react";
import OwnerDeviceGatewayPanel from "./OwnerDeviceGatewayPanel.jsx";
import "./environment-awareness.css";
import "./owner-device-gateway.css";

const SERVICES = [
  ["supabase", "Supabase / base et Edge Functions", "Télémétrie vérifiée non raccordée"],
  ["cloudflare", "Cloudflare / hébergement et Workers", "État du compte consultable séparément"],
  ["github", "GitHub / dépôts, PR et CI", "État CI daté ; flux live non raccordé"],
  ["blomp", "Blomp / mémoire et archives", "Compte et protocole non vérifiés"],
  ["agents", "Agents IA / workers", "Heartbeats des agents non raccordés"]
];

function UnknownState() {
  return <span className="cz-env-state state-unknown"><AlertTriangle size={12}/>UNKNOWN</span>;
}

export default function EnvironmentAwarenessPanel({ supabase, session }) {
  return <div className="cz-env-page">
    <div className="cz-env-intro">
      <div>
        <span className="cz-env-eyebrow"><Activity size={13}/> OWNER ENVIRONMENT AWARENESS</span>
        <h2>Perception commune de l’environnement</h2>
        <p>Un seul circuit sécurisé pour les deux téléphones : Centre OWNER central → Centre de commande → Centre de pilotage → passerelle serveur. Chaque iPhone conserve sa propre identité cryptographique et doit valider séparément.</p>
      </div>
    </div>
    <OwnerDeviceGatewayPanel supabase={supabase} session={session}/>
    <section className="om-panel">
      <header><div><small>INVENTAIRE DES SERVICES</small><h3>État observé des composants</h3></div><Activity size={18}/></header>
      <div className="cz-env-service-grid">
        {SERVICES.map(([id,label,source])=><article key={id}><b>{label}</b><UnknownState/><small>{source}</small></article>)}
      </div>
      <p className="cz-env-footnote">UNKNOWN signifie qu’aucune télémétrie récente, authentifiée et attribuable à une source n’est disponible. Aucun service n’est déclaré sain par déduction.</p>
    </section>
    <div className="om-note"><ShieldCheck size={16}/><span><b>Limite d’attestation.</b> La clé WebCrypto non extractible prouve la possession de la clé dans ce navigateur, pas une attestation matérielle Apple ni une protection Secure Enclave. Les modèles physiques des deux téléphones doivent être vérifiés lors des essais séparés.</span></div>
  </div>;
}
