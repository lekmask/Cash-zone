import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Archive, ArrowDown, ArrowRight, Bot, Cable, Check, Cloud, Database, Download, FileCode2, GitBranch, Globe, KeyRound, Layers3, LockKeyhole, Plus, Save, Search, Server, ShieldCheck, Smartphone, Trash2, Upload, Wallet, X } from "lucide-react";
import "./infrastructure-live-editor.css";
import { supabase, supabaseConfigured } from "./supabase";

const STORAGE_KEY = "cash-zone-owner-infrastructure-v1";
const STATUS = [
  ["configured", "Configuré"],
  ["verified", "Vérifié"],
  ["to_verify", "À vérifier"],
  ["planned", "À construire"],
  ["blocked", "Bloqué"],
  ["disabled", "Désactivé"]
];
const SEED = [
  { id:"access", name:"Accès utilisateurs", icon:"Globe", description:"Portes d'entrée vers une seule application et une seule identité.", items:[
    ["telegram","Telegram Mini App","Accès officiel à CASH ZONE depuis le bot Telegram.","Bot Telegram","Vérifier BotFather, initData et les parcours OWNER.","verified",["Supabase Auth","Cloudflare"],"Accès produit officiel. La cible Mini App BotFather reste à confirmer."],
    ["web","Web navigateur","Accès responsive de secours et de bureau.","GitHub Pages / Cloudflare","Servir la même application et les mêmes comptes.","verified",["Supabase","GitHub"],"Pages est un fallback déployé ; confirmer l'URL de production retenue."],
    ["ios","iOS natif","Application native iPhone.","Équipe mobile","Capacitor, bundle ID, signature et publication App Store.","planned",["Application React","Apple Developer"],"Projet natif non confirmé."],
    ["android","Android natif","Application native Android.","Équipe mobile","Capacitor, package ID, signature et publication Play Store.","planned",["Application React","Google Play Console"],"Projet natif non confirmé."]
  ]},
  { id:"product", name:"Application métier", icon:"Layers3", description:"Fonctionnalités visibles par les membres.", items:[
    ["accounts","Comptes & profils","Inscription, connexion, profils et sessions.","Application","Une identité commune sur tous les accès.","configured",["Supabase Auth"],"Les fournisseurs OAuth et SMTP doivent être vérifiés."],
    ["missions","Missions rémunérées","Catalogue, attribution, validation et récompenses.","Application + Supabase","Vérifier règles métier, anti-fraude et calcul des gains.","configured",["Supabase RPC"],"Ne pas modifier les règles financières sans test."],
    ["videos","Vidéos publicitaires","Visionnage et validation des événements rémunérés.","Application + partenaires","Valider les callbacks et l'idempotence.","to_verify",["Partenaires publicitaires"],"Disponibilité des partenaires à vérifier."],
    ["wallet","Portefeuille & retraits","Soldes séparés, ledger et demandes de retrait.","Supabase","Règles transactionnelles, prestataire et contrôles antifraude.","to_verify",["Supabase","Prestataire de paiement"],"Retraits réels non confirmés."],
    ["commissions","Parrainage & commissions","Arbre de parrainage et calcul des commissions.","Supabase","Vérifier les bases de calcul et les plafonds.","to_verify",["Profils","Wallet"],"Bonus OWNER 30 % : base de calcul à préciser."],
    ["ads","Publicité & PPC","Campagnes, impressions, clics et facturation.","Application + partenaire","Anti-fraude, consentement et mesure.","planned",["Partenaire publicitaire"],"Fonctionnalités publicitaires à connecter."],
    ["casino","Casino réglementé","Fonctionnalités soumises aux règles applicables.","Prestataire agréé","Aucune mise réelle sans validation légale et fournisseur.","disabled",["Conformité","Prestataire agréé"],"Mode argent réel désactivé."]
  ]},
  { id:"services", name:"Services techniques", icon:"Server", description:"Exécution, API, code source et infrastructure.", items:[
    ["supabase","Supabase","Auth, PostgreSQL, RLS, Edge Functions et index.","Backend","Réconcilier les migrations avant toute écriture production.","configured",["Application"],"Ne pas pousser les migrations non réconciliées."],
    ["cloudflare","Cloudflare","Workers, assets et services edge.","Infrastructure","Vérifier le dernier déploiement et les secrets côté serveur.","to_verify",["GitHub","Supabase"],"Worker existant ; déploiement récent non confirmé."],
    ["github","GitHub","Code source, branches, PR, Actions et CI/CD.","Ingénierie","Audits, tests, revue et publication contrôlée.","verified",["Dépôt lekmask/Cash-zone"],"Dépôt principal CASH ZONE."],
    ["telegram-bot","Bot Telegram","Point d'entrée et configuration Mini App.","Accès Telegram","Vérifier le token et l'URL BotFather sans exposer le token.","to_verify",["Telegram Mini App","Cloudflare"],"Ne jamais afficher le jeton."],
    ["api","API & Edge Functions","Contrats d'échange et traitements serveur.","Backend","Vérifier authentification, autorisation et idempotence.","configured",["Supabase","Cloudflare"],"État fonction par fonction à auditer."]
  ]},
  { id:"storage", name:"Données & mémoire Blomp", icon:"Database", description:"Blomp est le stockage externe des fichiers mémoire CASH ZONE ; CENTRAL BLUMP reste un système séparé.", items:[
    ["postgres","PostgreSQL","Données métier, comptes, index et métadonnées.","Supabase","RLS, sauvegardes et migrations réconciliées.","configured",["Supabase"],"Données structurées et références."],
    ["blomp-memory","Blomp Memory Cloud","Fichiers mémoire IA, archives et espaces de travail.","Blomp FTP/S3","Tester lecture/écriture/restauration avant activation.","to_verify",["Supabase","Memory Cloud"],"Blomp est le stockage FTP/S3 des fichiers mémoire, distinct de CENTRAL BLUMP."],
    ["blomp-bootstrap","Identifiants techniques Blomp","Accès serveur aux comptes de stockage Blomp.","Supabase Vault (bootstrap actuel)","Conserver l'accès serveur, la rotation et l'audit sans exposer les clés.","to_verify",["Blomp FTP/S3","Edge Functions"],"L'intégration actuelle protège les identifiants Blomp dans Supabase Vault pour amorcer l'accès au stockage ; ce n'est pas le coffre de secrets CENTRAL BLUMP."],
    ["vault","Clés de chiffrement Blomp","Clé d'enveloppe utilisée pour chiffrer les objets stockés sur Blomp.","Backend CASH ZONE","Séparer les clés racines des objets chiffrés et préparer leur rotation.","to_verify",["Blomp FTP/S3","Gestion bootstrap"],"Les clés ne doivent jamais être exposées au navigateur ou incluses dans les exports."],
    ["backup","Sauvegardes & restauration","Copies de secours et procédures de reprise.","Blomp + base de données","Tester la restauration complète et les versions.","to_verify",["Blomp","Supabase"],"Workflow conditionné par les secrets et paramètres de sauvegarde."]
  ]},
  { id:"central-blump", name:"CENTRAL BLUMP · coffre de secrets", icon:"LockKeyhole", description:"Système distinct de CASH ZONE et de Blomp FTP ; les échanges éventuels passent par une passerelle autorisée.", items:[
    ["central-blump","CENTRAL BLUMP","Backend indépendant de gestion et d'orchestration propre à BLUMP.","Supabase CENTRAL BLUMP","Vérifier l'API, l'identité, les permissions et l'isolation du projet.","to_verify",["Passerelle autorisée","OWNER AAL2"],"Ne pas fusionner les bases, les agents, les comptes ou les secrets des deux projets."],
    ["central-blump-secrets","Gestionnaire des secrets","Coffre de secrets géré dans CENTRAL BLUMP selon les consignes OWNER.","CENTRAL BLUMP","Valider chiffrement, rotation, journalisation et délégation avant toute liaison CASH ZONE.","to_verify",["CENTRAL BLUMP","Passerelle autorisée"],"Aucune valeur secrète ne transite vers le navigateur. Les secrets CASH ZONE restent cloisonnés jusqu'à validation explicite de la passerelle."],
    ["central-blump-gateway","Passerelle CASH ZONE ↔ CENTRAL BLUMP","Échanges strictement autorisés entre les deux systèmes.","API serveur","Authentifier chaque appel, limiter la portée, auditer et exiger AAL2 pour les actions sensibles.","to_verify",["CASH ZONE OWNER","CENTRAL BLUMP"],"Pas d'accès direct d'un téléphone ou d'un agent aux secrets de l'autre système."]
  ]},
  { id:"ai", name:"Intelligence artificielle", icon:"Bot", description:"Hiérarchie, métiers, agents, workers et orchestration.", items:[
    ["foreman","Contremaître IA","Coordination, priorisation et synthèse des spécialistes.","Runtime IA","Vérifier runtime, tâches et remontées de statut.","to_verify",["Supabase Edge Functions","Registre agents"],"Rôle de coordination ; ne pas prétendre qu'un agent a travaillé sans preuve."],
    ["main-agent","Agent principal exécution & intégration","Décomposition, code, tests et intégrations.","Runtime IA","Valider périmètre et permissions serveur.","configured",["Contremaître","GitHub"],"Profil configuré ; runtime autonome non confirmé."],
    ["supabase-agent","Agent IA Supabase","PostgreSQL, Auth, RLS, fonctions et migrations.","Runtime IA","Lecture seule par défaut ; validation OWNER pour écritures.","configured",["Agent principal","Supabase"],"Profil configuré ; runtime autonome non confirmé."],
    ["workers","Workers & automatisations","Exécution de tâches asynchrones et planifiées.","Workers serveur","Vérifier leases, retries, journaux et garde-fous.","to_verify",["File de tâches","Supabase"],"Un rôle déclaré n'est pas une exécution active."],
    ["registry","Registre des agents & métiers","Identités, rôles, superviseurs et permissions.","Supabase","Comparer registre, manifeste et runtime.","configured",["Supabase","Gouvernance"],"Les profils et les agents autonomes sont deux choses distinctes."]
  ]},
  { id:"owner", name:"Pilotage OWNER", icon:"ShieldCheck", description:"Tableaux de bord et commandes réservés aux permissions OWNER.", items:[
    ["overview","Vue générale IA","État global des composants et alertes.","OWNER","Afficher des états sourcés et horodatés.","configured",["Diagnostic live"],"Tableau de bord dédié."],
    ["diagnostic","Diagnostic live","Santé des services, erreurs et dépendances.","OWNER","Séparer les états vérifiés des états déclaratifs.","configured",["Services","Journaux"],"Ne pas confondre configuration et disponibilité réelle."],
    ["agents-ui","Agents & métiers","Registre, rôles, outils et supervision.","OWNER","Afficher statut runtime et permissions effectives.","configured",["Registre agents"],"Tableau de bord dédié."],
    ["architecture-ui","Architecture IA","Cartographie et dépendances éditables.","OWNER","Sauvegarder les brouillons et contrôler les changements sensibles.","configured",["Inventaire infrastructure"],"Interface graphique de cette page."],
    ["memory-ui","Mémoire IA","Index, mémoires et stockage externe.","OWNER","Respecter séparation des espaces et accès.","configured",["Blomp"],"Tableau de bord dédié."],
    ["integrations-ui","Connexions IA","Fournisseurs, API et intégrations.","OWNER","Montrer uniquement métadonnées et état de connexion.","configured",["Services"],"Aucune valeur secrète affichée."],
    ["security-ui","Sécurité IA","MFA, RLS, rôles, politiques et audits.","OWNER","Actions sensibles sous MFA AAL2.","configured",["Supabase"],"Tableau de bord dédié."],
    ["logs-ui","Journaux système","Historique des événements et preuves.","OWNER","Journaliser acteur, action, cible et résultat.","configured",["Backend"],"Tableau de bord dédié."]
  ]},
  { id:"governance", name:"Sécurité, finances & conformité", icon:"LockKeyhole", description:"Garde-fous indépendants des fonctions métier.", items:[
    ["identity","Identité & authentification","Sessions, MFA, Telegram et fournisseurs OAuth.","Sécurité","Vérifier les facteurs MFA et les fournisseurs activés.","to_verify",["Supabase Auth"],"AAL2 pour opérations OWNER sensibles."],
    ["permissions","Permissions & RLS","Accès par rôle et politiques base de données.","Sécurité","Auditer les droits effectifs et les fonctions SECURITY DEFINER.","to_verify",["Supabase"],"Ne pas révoquer en masse sans audit."],
    ["secret-policy","Politique secrets","Accès aux secrets, rotation et audit.","Sécurité","Secrets jamais exposés au navigateur ni aux logs.","to_verify",["Blomp","Chiffrement"],"Interface = métadonnées seulement."],
    ["finance","Contrôles financiers","Paiements, retraits, commissions et rapprochements.","Finance","Prestataire et contrôles réglementaires requis.","to_verify",["Wallet","Prestataire"],"Ne pas activer les paiements réels sans validation."],
    ["compliance","Conformité","Protection des données, publicité et jeux réglementés.","Conformité","Registre des traitements et obligations applicables.","to_verify",["Sécurité","Casino","Publicité"],"Validation réglementaire avant ouverture."]
  ]},
  { id:"delivery", name:"Exploitation & déploiement", icon:"GitBranch", description:"Cycle de vie du code, des tests et des mises en production.", items:[
    ["source","Code source & branches","Dépôt, branches et historique de changements.","GitHub","PR relues et protection des branches.","verified",["GitHub"],"Ne jamais pousser directement une modification non testée."],
    ["tests","Tests & CI","Build, tests unitaires, smoke tests et qualité.","GitHub Actions","Exiger les contrôles requis avant merge.","verified",["GitHub"],"Vérifier les runs de chaque commit."],
    ["pages","Déploiement Web","Publication GitHub Pages fallback.","GitHub Actions","Vérifier build, assets et URL publique.","verified",["GitHub Actions"],"Dernière publication connue réussie ; vérifier à chaque version."],
    ["telegram-release","Déploiement Telegram","Publication de la même application accessible via le bot.","Telegram + hébergement","Vérifier URL Mini App, BotFather et parcours sur iOS/Android.","to_verify",["Telegram Bot","Cloudflare / Pages"],"Telegram est un accès officiel, pas un service de stockage."],
    ["cloud-release","Déploiement Cloudflare","Publication du Worker et des assets.","Cloudflare","Vérifier le workflow et le commit effectivement déployé.","to_verify",["Cloudflare"],"Déploiement récent non confirmé."],
    ["native-release","Applications natives","Builds et publication stores.","Apple / Google","Signature, tests appareils et validation stores.","planned",["iOS","Android"],"Projets natifs non confirmés."]
  ]}
].map(category=>({...category,items:category.items.map(([key,label,role,owner,notes,status,dependencies,detail])=>({id:key,label,role,owner,notes,status,dependencies,detail}))}));

const IconFor = ({name,size=18}) => {
  const icons={Globe,Layers3,Server,Database,Bot,ShieldCheck,LockKeyhole,GitBranch};
  const Icon=icons[name]||Layers3;
  return <Icon size={size}/>;
};
const statusLabel = value => STATUS.find(([key])=>key===value)?.[1]||"Inconnu";
const readInitial = () => {
  try {
    const raw=window.localStorage.getItem(STORAGE_KEY);
    if(!raw) return SEED;
    const parsed=JSON.parse(raw);
    return Array.isArray(parsed?.categories)?parsed.categories:SEED;
  } catch { return SEED; }
};

export default function InfrastructureLiveEditor({onNotice}) {
  const [categories,setCategories]=useState(readInitial);
  const [selectedCategory,setSelectedCategory]=useState("access");
  const [selectedId,setSelectedId]=useState("telegram");
  const [search,setSearch]=useState("");
  const [draft,setDraft]=useState(null);
  const [newCategory,setNewCategory]=useState("");
  const [showNewCategory,setShowNewCategory]=useState(false);
  const [message,setMessage]=useState("Brouillon local · aucune modification serveur publiée.");
  const [revision,setRevision]=useState(0);
  const [cloudRevision,setCloudRevision]=useState(0);
  const [cloudSnapshot,setCloudSnapshot]=useState(null);
  const [syncState,setSyncState]=useState("loading");
  const loadCloud=useCallback(async()=>{
    if(!supabaseConfigured||!supabase){setSyncState("local");setMessage("Supabase non configuré : sauvegarde locale uniquement.");return;}
    setSyncState("loading");
    const {data,error}=await supabase.functions.invoke("owner-architecture-config",{body:{action:"load"}});
    if(error||!data?.ok){
      setSyncState("local");
      setMessage(data?.error||error?.message||"Cloud inaccessible : le brouillon local reste disponible.");
      return;
    }
    const remoteCategories=data.config?.categories;
    const remoteRevision=Number(data.revision||0);
    setRevision(remoteRevision);
    setCloudRevision(remoteRevision);
    if(Array.isArray(remoteCategories)){
      let localCategories=null;
      try{const local=JSON.parse(window.localStorage.getItem(STORAGE_KEY)||"null");if(Array.isArray(local?.categories))localCategories=local.categories;}catch{}
      if(localCategories&&JSON.stringify(localCategories)!==JSON.stringify(remoteCategories)){
        setCloudSnapshot(data.config);
        setSyncState("conflict");
        setMessage("Deux versions existent : choisis le cloud ou conserve ton brouillon avant de synchroniser.");
        return;
      }
      setCategories(remoteCategories);
      setCloudSnapshot(null);
      setSyncState("synced");
      setMessage("Architecture chargée depuis le cloud · révision "+remoteRevision+".");
    }else{
      setCloudSnapshot(null);
      setSyncState("ready");
      setMessage("Cloud prêt · aucune architecture sauvegardée pour le moment.");
    }
  },[]);
  useEffect(()=>{loadCloud();},[loadCloud]);
  const chooseCloud=()=>{
    if(!Array.isArray(cloudSnapshot?.categories))return;
    setCategories(cloudSnapshot.categories);
    setRevision(cloudRevision);
    setCloudSnapshot(null);
    setSyncState("synced");
    try{window.localStorage.setItem(STORAGE_KEY,JSON.stringify({categories:cloudSnapshot.categories,revision:cloudRevision}));}catch{}
    setMessage("Version cloud chargée sur cet appareil.");
  };
  const keepLocal=()=>{
    setRevision(cloudRevision);
    setCloudSnapshot(null);
    setSyncState("ready");
    setMessage("Brouillon local conservé. Synchronise pour le publier dans le cloud.");
  };
  const currentCategory=categories.find(c=>c.id===selectedCategory)||categories[0];
  const currentItem=currentCategory?.items.find(i=>i.id===selectedId)||currentCategory?.items[0];
  const filteredCategories=useMemo(()=>categories.map(c=>({...c,items:c.items.filter(i=>(c.name+" "+i.label+" "+i.role+" "+i.owner+" "+i.detail).toLowerCase().includes(search.toLowerCase()))})).filter(c=>!search||c.items.length),[categories,search]);
  const allCount=categories.reduce((sum,c)=>sum+c.items.length,0);
  const verifiedCount=categories.reduce((sum,c)=>sum+c.items.filter(i=>i.status==="verified").length,0);
  const openEditor=item=>{setSelectedId(item.id);setDraft({...item,dependencies:[...(item.dependencies||[])]});};
  const updateDraft=(key,value)=>setDraft(current=>({...current,[key]:value}));
  const commitDraft=()=>{
    if(!draft||!draft.label.trim())return;
    setCategories(current=>current.map(c=>c.id===selectedCategory?{...c,items:c.items.map(i=>i.id===draft.id?{...draft,label:draft.label.trim()}:i)}:c));
    setDraft(null);setMessage("Fiche modifiée dans le brouillon local. Clique sur « Enregistrer » pour la conserver sur cet appareil.");
  };
  const addItem=()=>{
    const id="custom-"+Date.now();
    const item={id,label:"Nouvel élément",role:"Description à compléter",owner:"À définir",notes:"Définir les critères d'acceptation.",status:"planned",dependencies:[],detail:"Nouvelle fiche à configurer."};
    setCategories(current=>current.map(c=>c.id===selectedCategory?{...c,items:[...c.items,item]}:c));
    setSelectedId(id);setDraft({...item});setMessage("Nouvel élément ajouté au brouillon.");
  };
  const deleteItem=()=>{
    if(!currentItem||!window.confirm("Supprimer cette fiche du brouillon local ?"))return;
    setCategories(current=>current.map(c=>c.id===selectedCategory?{...c,items:c.items.filter(i=>i.id!==currentItem.id)}:c));
    setSelectedId("");setDraft(null);setMessage("Fiche retirée du brouillon local.");
  };
  const addCategory=()=>{
    const name=newCategory.trim();if(!name)return;
    const id="custom-category-"+Date.now();
    setCategories(current=>[...current,{id,name,icon:"Layers3",description:"Nouvelle catégorie à organiser.",items:[]}]);
    setSelectedCategory(id);setSelectedId("");setNewCategory("");setShowNewCategory(false);setMessage("Catégorie ajoutée au brouillon.");
  };
  const save=async()=>{
    try{window.localStorage.setItem(STORAGE_KEY,JSON.stringify({categories}));}
    catch{setMessage("Enregistrement local impossible. Exporte le JSON pour conserver tes changements.");return;}
    if(!supabaseConfigured||!supabase){
      setSyncState("local");setMessage("Architecture enregistrée localement sur cet appareil. Supabase n'est pas configuré.");
      onNotice?.("Brouillon Architecture Live enregistré localement.");return;
    }
    if(syncState==="conflict"){setMessage("Résous d'abord le conflit entre le cloud et le brouillon local.");return;}
    setSyncState("saving");
    const {data,error}=await supabase.functions.invoke("owner-architecture-config",{
      body:{action:"save",expected_revision:revision,config:{schema_version:1,categories}}
    });
    if(error){
      if(error.context?.status===409){await loadCloud();setMessage("Conflit de révision détecté. Choisis la version à conserver.");return;}
      setSyncState("local");
      setMessage(data?.error||error?.message||"Synchronisation impossible. Le brouillon local est conservé.");
      return;
    }
    if(data?.conflict){await loadCloud();setMessage(data.error||"La version cloud a changé. Recharge-la avant de réessayer.");return;}
    if(!data?.ok){setSyncState("local");setMessage(data?.error||"La sauvegarde cloud n'a pas été confirmée.");return;}
    setRevision(data.revision);setCloudRevision(data.revision);setCloudSnapshot(null);setSyncState("synced");
    try{window.localStorage.setItem(STORAGE_KEY,JSON.stringify({categories,revision:data.revision,savedAt:data.saved_at}));}catch{}
    setMessage("Architecture synchronisée avec Supabase · révision "+data.revision+".");
    onNotice?.("Architecture Live synchronisée dans le cloud.");
  };
  const exportJson=()=>{
    const blob=new Blob([JSON.stringify({schema_version:1,version:1,exportedAt:new Date().toISOString(),categories},null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="cash-zone-architecture-live.json";a.click();URL.revokeObjectURL(url);
    setMessage("Export JSON préparé.");
  };
  const importJson=async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{const parsed=JSON.parse(await file.text());const importedCategories=parsed?.categories||parsed?.config?.categories;if(!Array.isArray(importedCategories))throw new Error("Format invalide : catégories absentes.");
      if(!window.confirm("Remplacer le brouillon local actuel par les données de ce fichier ?"))return;
      setCategories(importedCategories);setSyncState("ready");setMessage("Import chargé en brouillon. Synchronise pour le partager entre appareils.");
    }catch(error){setMessage(error?.message||"Import JSON impossible.");}
    finally{event.target.value="";}
  };
  const deleteCategory=()=>{
    if(!currentCategory||!window.confirm("Supprimer cette catégorie et toutes ses fiches du brouillon ?"))return;
    setCategories(current=>current.filter(c=>c.id!==selectedCategory));setSelectedCategory(categories.find(c=>c.id!==selectedCategory)?.id||"");setSelectedId("");setDraft(null);
  };
  const editCategoryName=value=>setCategories(current=>current.map(c=>c.id===selectedCategory?{...c,name:value}:c));
  const selectItem=item=>{setSelectedId(item.id);setDraft(null);};
  return <section className="il-editor">
    <div className="il-toolbar">
      <div><span className="il-kicker">OWNER · ARCHITECTURE LIVE</span><h3>Éditeur graphique de l'infrastructure</h3><p>Modifie l'inventaire, les responsabilités, les statuts, les dépendances et les notes. Les données de cette édition restent un brouillon local jusqu'à une future synchronisation serveur.</p></div>
      <div className="il-toolbar-actions">
        <button type="button" onClick={save} disabled={syncState==="loading"||syncState==="saving"||syncState==="conflict"}><Save size={15}/> {syncState==="saving"?"Synchronisation…":supabaseConfigured?"Synchroniser":"Enregistrer localement"}</button>
        <button type="button" onClick={loadCloud} disabled={syncState==="loading"||syncState==="saving"}><Cloud size={15}/> Recharger cloud</button>
        <button type="button" onClick={exportJson}><Download size={15}/> Exporter</button>
        <label className="il-file-button"><Upload size={15}/> Importer<input type="file" accept="application/json,.json" onChange={importJson}/></label>
      </div>
    </div>
    <div className="il-stats">
      <div><strong>{categories.length}</strong><span>Catégories</span></div>
      <div><strong>{allCount}</strong><span>Composants</span></div>
      <div><strong>{verifiedCount}</strong><span>Vérifiés</span></div>
      <div><strong>{allCount-verifiedCount}</strong><span>À suivre</span></div>
    </div>
    <div className="il-sync-status"><span className={"il-sync-dot "+syncState}/><strong>{({loading:"Connexion au cloud…",saving:"Synchronisation…",synced:"Synchronisé",ready:"Cloud prêt",conflict:"Conflit à résoudre",local:"Mode local"})[syncState]||"État cloud"}</strong><span>{revision>0?"Révision cloud "+revision:"Aucune révision cloud"}</span></div>
    {syncState==="conflict"&&<div className="il-conflict"><span>Le brouillon local et la version cloud diffèrent. Aucune version n'a été écrasée.</span><button type="button" onClick={chooseCloud}>Charger le cloud</button><button type="button" onClick={keepLocal}>Garder mon brouillon</button></div>}
    <div className="il-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher un service, agent, accès, secret…" /></div>
    <div className="il-workspace">
      <aside className="il-sidebar">
        <div className="il-sidebar-head"><strong>Domaines</strong><button type="button" title="Ajouter une catégorie" onClick={()=>setShowNewCategory(v=>!v)}><Plus size={15}/></button></div>
        {showNewCategory&&<form className="il-new-category" onSubmit={e=>{e.preventDefault();addCategory();}}><input autoFocus value={newCategory} onChange={e=>setNewCategory(e.target.value)} placeholder="Nom de catégorie"/><button type="submit" disabled={!newCategory.trim()}><Check size={14}/></button></form>}
        {filteredCategories.map(category=><button type="button" key={category.id} className={"il-category "+(category.id===selectedCategory?"active":"")} onClick={()=>{setSelectedCategory(category.id);setSelectedId(category.items[0]?.id||"");setDraft(null);}}><IconFor name={category.icon}/><span>{category.name}</span><small>{category.items.length}</small></button>)}
      </aside>
      <div className="il-main">
        {currentCategory&&<>
          <div className="il-category-heading"><div><span className="il-kicker">DOMAINE CONFIGURABLE</span><input aria-label="Nom de la catégorie" value={currentCategory.name} onChange={e=>editCategoryName(e.target.value)}/><p>{currentCategory.description}</p></div><div className="il-heading-actions"><button type="button" onClick={addItem}><Plus size={15}/> Ajouter</button><button type="button" className="il-danger" onClick={deleteCategory}><Trash2 size={15}/></button></div></div>
          <div className="il-canvas">
            <div className="il-canvas-root"><CrownMark/> CASH ZONE · {currentCategory.name}</div>
            <div className="il-canvas-connector"><ArrowDown size={16}/></div>
            <div className="il-node-grid">
              {currentCategory.items.map((item,index)=><React.Fragment key={item.id}><button type="button" className={"il-node "+(item.id===selectedId?"selected":"")} onClick={()=>selectItem(item)}><span className="il-node-icon"><IconFor name={currentCategory.icon} size={16}/></span><strong>{item.label}</strong><small>{item.owner}</small><i className={"il-dot "+item.status}/></button>{index<currentCategory.items.length-1&&<span className="il-node-link"><ArrowRight size={13}/></span>}</React.Fragment>)}
              {!currentCategory.items.length&&<p className="il-empty">Aucun composant dans ce domaine. Ajoute une fiche pour commencer.</p>}
            </div>
          </div>
          <div className="il-editor-panel">
            <div className="il-editor-title"><div><span className="il-kicker">FICHE SÉLECTIONNÉE</span><h4>{draft?.label||currentItem?.label||"Aucun composant sélectionné"}</h4></div>{currentItem&&<button type="button" className="il-danger" onClick={deleteItem}><Trash2 size={15}/> Supprimer</button>}</div>
            {draft&&<div className="il-fields">
              <label>Nom du composant<input value={draft.label} onChange={e=>updateDraft("label",e.target.value)}/></label>
              <label>Responsabilité / fonction<textarea rows={2} value={draft.role} onChange={e=>updateDraft("role",e.target.value)}/></label>
              <label>Responsable / propriétaire<input value={draft.owner} onChange={e=>updateDraft("owner",e.target.value)}/></label>
              <label>Statut<select value={draft.status} onChange={e=>updateDraft("status",e.target.value)}>{STATUS.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
              <label>Dépendances (une par ligne)<textarea rows={3} value={(draft.dependencies||[]).join("\n")} onChange={e=>updateDraft("dependencies",e.target.value.split("\n").map(v=>v.trim()).filter(Boolean))}/></label>
              <label>Consignes / critères de validation<textarea rows={3} value={draft.notes} onChange={e=>updateDraft("notes",e.target.value)}/></label>
              <label>Détails et remarques<textarea rows={3} value={draft.detail} onChange={e=>updateDraft("detail",e.target.value)}/></label>
              <div className="il-sensitive-note"><KeyRound size={15}/> Les secrets sont représentés par leur coffre et leurs métadonnées uniquement. Aucun champ ne permet d'afficher ou d'exporter une valeur secrète.</div>
              <button type="button" className="il-primary" onClick={commitDraft}><Check size={15}/> Appliquer à la fiche</button>
            </div>}
            {!draft&&currentItem&&<div className="il-read-view"><p>{currentItem.role}</p><dl><dt>Responsable</dt><dd>{currentItem.owner}</dd><dt>Statut</dt><dd>{statusLabel(currentItem.status)}</dd><dt>Dépendances</dt><dd>{(currentItem.dependencies||[]).join(" · ")||"Aucune"}</dd><dt>Critères</dt><dd>{currentItem.notes}</dd><dt>Détails</dt><dd>{currentItem.detail}</dd></dl><button type="button" onClick={()=>openEditor(currentItem)}><PencilIcon/> Modifier cette fiche</button></div>}
          </div>
        </>}
      </div>
    </div>
    <div className="il-footer"><span>{message}</span><span>{syncState==="synced"?"Cloud Supabase · synchronisation entre appareils":syncState==="local"?"Mode local · cloud non disponible":"Les secrets restent hors de l’éditeur."}</span></div>
  </section>;
}
function CrownMark(){return <span className="il-crown">OWNER ROOT</span>}
function PencilIcon(){return <span aria-hidden="true">✎</span>}
