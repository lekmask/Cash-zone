
import { supabase } from './supabase'
import React from "react";

const missions = [
  {
    icon: "🎬",
    title: "Regarder une vidéo",
    reward: "Récompense à définir",
    description: "Découvre les vidéos partenaires."
  },
  {
    icon: "🎯",
    title: "Compléter une mission",
    reward: "Récompense à définir",
    description: "Réalise des missions proposées."
  },
  {
    icon: "👥",
    title: "Inviter un ami",
    reward: "Bonus à définir",
    description: "Partage ton lien de parrainage."
  }
];

export default function App() {
  return (
    <div className="app">
      <header className="header">
        <div className="logo">CASH <span>ZONE</span></div>
        <button className="profile">👤</button>
      </header>

      

      <main>
        <section className="welcome">
          <p>BIENVENUE SUR</p>
          <h1>CASH ZONE</h1>
          <p>Ta plateforme de récompenses.</p>
        </section>

        <section className="balance">
          <p>MON PORTEFEUILLE</p>
          <h2>0,00 €</h2>
          <small>Solde de démonstration</small>
          <button disabled>Retirer mes gains</button>
        </section>

        <section className="missions">
          <h2>Mes missions</h2>
          {missions.map((mission, index) => (
            <article className="mission" key={index}>
              <div className="mission-icon">{mission.icon}</div>
              <div className="mission-info">
                <h3>{mission.title}</h3>
                <p>{mission.description}</p>
                <small>{mission.reward}</small>
              </div>
              <span>›</span>
            </article>
          ))}
        </section>
      </main>

      <nav className="bottom-nav">
        <span>🏠 Accueil</span>
        <span>🎯 Missions</span>
        <span>💰 Portefeuille</span>
        <span>👤 Profil</span>
      </nav>
    </div>
  );
}
