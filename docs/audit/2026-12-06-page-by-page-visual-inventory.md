# CASH ZONE — Inventaire visuel page par page et composant par composant
Date : 2026-12-06
Périmètre : lecture seule, branche documentaire PR #332
Référence source : `main` à `d272145dfb9609664d6c36158114d34105fdc888`
Capture web : [session d’inspection desktop](https://agent.tinyfish.ai/runs/b027f553-3833-4bd6-a796-c2b92a2f3b28)
Application observée : https://lekmask.github.io/Cash-zone/

## 1. Méthode et limites de preuve

- Inspection visuelle navigateur de la version publiée, sans connexion ni soumission de formulaire.
- Viewport rapporté par l’outil navigateur : environ 1263 × 1000 px.
- Accueil et Vidéos sont visibles sans compte. Missions, Casino, Parrainage, Portefeuille et Profil ont été bloqués par la modale d’authentification.
- Les écrans OWNER et les composants privés sont inventoriés à partir du JSX/CSS de `main`, mais ne sont pas déclarés visuellement vérifiés.
- La session navigateur conserve la capture dans son interface ; aucun PNG/JPEG exportable séparément n’a été fourni par l’outil. Ne pas traiter ce rapport textuel comme une archive d’image.
- Aucun test iPhone SE, iPhone 13, Telegram iOS, VoiceOver, clavier, zoom, ni réseau mobile n’a été effectué.
- Aucun fichier applicatif, CSS, JS, donnée, migration, secret ou configuration n’a été modifié. Ce document est le seul livrable ajouté.

## 2. Inventaire des pages principales (App.jsx)

| Page / espace | Accès observé | Composants/sections repérés dans le code | État visuel |
|---|---|---|---|
| Accueil | Public | Hero, CTA Explorer les missions / Mon portefeuille / Connexion, cartes FREE/POKER/REWARD, grille À découvrir, emplacement publicitaire | Capture desktop consultée |
| Vidéos | Public | Intro, badge gratuit, cartes de contenus éducatifs, disclaimer, état des gains | Capture desktop consultée |
| Missions | Auth requise | Liste des missions, filtres, cartes de mission | Non capturée : modale de connexion |
| Portefeuille | Auth requise | Solde, créditer des jetons virtuels, conversion, dernières transactions | Non capturé |
| Gains | Auth requise | État des gains réels, activités rémunérées prévues, moyens de versement envisagés | Non capturé |
| Crypto | Route détectée | Écran/route Crypto dans le routeur principal | Capture et structure interne à compléter |
| Pronos | Route détectée | Espace pronostics | Capture et structure interne à compléter |
| Cash Zone Mail | Route détectée | Composant CashZoneMail : dossiers, liste, lecture, composition | Non capturé |
| Roue | Auth requise | Roue de récompenses, sous-sections de type FREE/POKER | Non capturé |
| Casino | Auth requise | Démonstration machine à sous, Poker gratuit, Poker argent réel | Non capturé |
| Parrainage | Auth requise | Lien de parrainage | Non capturé |
| Profil | Auth requise | Identité, informations personnelles, sécurité, session, accès rapides | Non capturé |
| Plus | Route détectée | Catalogue de raccourcis et accès secondaires | Capture et structure interne à compléter |
| Espace OWNER | OWNER | Console d’administration et sous-pages | Non capturé |
| Clés & accès | OWNER | MFA récente, intégrations, historique de sécurité, préparation d’opération, approbation, règles de protection | Non capturé |
| Memory Cloud | OWNER | Composant MemoryCloud | Non capturé |
| AI Command Center | OWNER | Console IA avec 12 onglets | Non capturé |
| Assistant | Route détectée | Assistant conversationnel | Capture et structure interne à compléter |

Remarque : une route repérée dans le code ne prouve ni son accessibilité actuelle ni son fonctionnement en production. Les routes marquées « détectée » doivent être rapprochées du rendu réel après accès autorisé.

## 3. Accueil — relevé visuel détaillé

### Shell et navigation
- Structure desktop à deux colonnes : navigation latérale sombre, contenu principal sombre.
- Logo CASH ZONE et bouton Connexion dans l’en-tête.
- Navigation latérale : Accueil, Missions, Vidéos, Casino, Parrainage, Portefeuille, Profil.
- Accueil est signalé comme actif par un fond vert plus lumineux.
- Zone basse de sidebar : aide / bienvenue / connexion.

### Hero
- Eyebrow « TON ESPACE CASH ZONE ».
- H1 « Chaque action compte. », accent vert sur « compte. ».
- Sous-texte de proposition de valeur.
- CTA Explorer les missions, Mon portefeuille et Se connecter.
- Illustration orbitale décorative, badge LIVE et REWARDS IN MOTION.

### Portefeuilles et découverte
- Trois cartes horizontales : FREE, POKER, REWARD ; valeurs visibles à zéro en session anonyme.
- Cinq cartes d’activité : Missions, Vidéos, La roue, Casino démo, Parrainage.
- Emplacement publicitaire présent avec statut DÉSACTIVÉ.

### Écarts et questions
- Valeurs à zéro sans microcopie explicative : risque de confusion entre « solde vide » et « données masquées faute de connexion ».
- Le bloc publicitaire inactif occupe de l’espace sans contenu utile.
- La sidebar et son bloc bas nécessitent une capture en hauteur réduite et sur petit écran.
- Aucun débordement manifeste n’a été signalé sur le viewport desktop observé.

## 4. Vidéos — relevé visuel détaillé

- H1 « Vidéos gratuites », badge « GRATUIT · SANS COMPTE ».
- Section « Choisis un sujet ».
- Trois cartes éditoriales : Construire son budget, Comprendre l’épargne, Repérer les arnaques.
- Boutons Regarder avec liens externes YouTube.
- Disclaimer indiquant que les visionnages éditoriaux ne génèrent pas de récompense.
- Bloc de distinction avec les vidéos publicitaires rémunérées, non activées.
- Grille à trois colonnes observée en desktop ; responsive mobile non vérifié.

Écarts à vérifier : uniformité des hauteurs de cartes, couleur et contraste des boutons Regarder, comportement des liens externes dans Telegram, reflow de la grille à 390 px et 320 px.

## 5. Modale d’authentification

Éléments observés :
- Titre « BON RETOUR » et message de bienvenue.
- Champs adresse e-mail et mot de passe.
- Connexion principale, Face ID/passkey, connexion par lien e-mail, mot de passe oublié, création de compte.
- Bouton de fermeture et texte d’état.
- Overlay sombre avec flou de l’arrière-plan.

Écarts à vérifier :
- Focus initial, ordre de tabulation, fermeture par Escape, restitution du focus au déclencheur.
- Hauteur disponible lorsque le clavier iOS est ouvert.
- Boutons et liens accessibles au lecteur d’écran.
- Pas de conclusion sur le succès réel des méthodes d’authentification : cet audit porte sur l’apparence, pas sur les flux Auth.

## 6. Espace OWNER — inventaire de navigation

Le composant `OwnerStudio.jsx` expose huit rubriques :
1. Vue générale — hero OWNER, métriques, actions immédiates, activité récente.
2. Tableaux de bord — hub de cartes vers les consoles spécialisées.
3. Équipes IA — hiérarchie du Contremaître, équipes, appareils, registre des métiers.
4. Contremaître — politique d’orchestration, supervision, modules expérimentaux, inventaire.
5. Tâches — file de tâches, création, historique, inspection.
6. Services — accès aux consoles et environnements.
7. Sécurité — contrôles et état d’audit daté.
8. Assistant OWNER — interface conversationnelle.

Composants transverses :
- écran de garde OWNER, authentification, challenge MFA ;
- sidebar desktop et sélecteur de rubrique mobile ;
- bandeau d’identité AAL2 ;
- en-tête de page, actions rapides, notices et états vides.

Écarts à vérifier sur captures authentifiées :
- cohérence entre la sidebar OWNER et la navigation globale ;
- comportement du sélecteur mobile et des tableaux larges ;
- densité des panneaux, longueurs de listes, états de chargement/erreur ;
- différenciation visuelle entre statut configuré, runtime actif et action en attente ;
- présence d’un état de confirmation clair avant les opérations sensibles.

## 7. AI Command Center — inventaire composant par composant

Le composant `AICommandCenter.jsx` expose douze onglets :
- Vue générale : cartes d’écosystème, hiérarchie, état des services.
- Diagnostic live : `AIOperations`.
- Agents & métiers : inventaire, sélection, éditeur d’agent, cartographe.
- Laboratoire IA : modèle et paramètres d’orchestration.
- Automatisations : workflows et déclencheurs.
- Architecture IA : `AIArchitecture`.
- Mémoire IA : `AIMemory`.
- Mémoire Cloud : `MemoryCloud`.
- Connexions : fournisseurs et intégrations.
- Sécurité OWNER : AAL2 et permissions.
- Réglages : préférences et import/export.
- Journaux système : historique.

Composants dédiés repérés :
- `AIArchitecture.jsx` : en-tête, métriques, tabs Organigramme/Autorisations/Liaisons/Inventaire, organigramme, panneaux d’agents, groupes de permissions, recherche, filtres et journal.
- `AIOperations.jsx` : diagnostic de services en lecture seule.
- `AIMemory.jsx` : mémoire persistante par agent, ajout et suppression de souvenirs.
- `MemoryCloud.jsx` : comptes Blomp, inventaire, affectation des espaces, politiques d’écriture, transfert, explorateur, téléchargements et suppressions.
- `InfrastructureLiveEditor.jsx` : catégories, inventaire des composants, fiche sélectionnée, ajout/suppression et édition locale.
- `OwnerGovernorDashboard.jsx` : événements du Contremaître, ligne de commande, file de travail, garde-fous.
- `CashZoneMail.jsx` : dossiers, liste, message sélectionné, composition.
- `OfferwallGG.jsx` : état de disponibilité du partenaire, état d’authentification, ouverture d’iframe.

Écarts de cohérence à examiner :
- Le Centre IA utilise sa propre navigation, ses propres cartes, badges et boutons, distincts des composants OwnerStudio.
- Les composants mémoire et architecture ont des styles spécialisés ; vérifier l’homogénéité des titres, marges, formulaires, tableaux et messages.
- L’Architecture IA et l’éditeur Infrastructure Live contiennent des contrôles denses : risque de surcharge sur iPhone.
- Memory Cloud expose des actions de configuration et d’écriture : distinguer très nettement lecture seule, configuration, opération autorisée et opération verrouillée.
- Les journaux, événements et états doivent avoir des libellés visuellement cohérents et non ambigus.

## 8. CSS — constats transverses confirmés par le code

Fichiers inspectés : `style.css`, `ux-polish.css`, `cash-zone-futuristic.css`, `cash-zone-experience-refresh.css`, `ai-command-center.css`, `ai-architecture.css`, `owner-studio.css`, `owner-governor-dashboard.css`, `memory-cloud.css`, `infrastructure-live-editor.css`.

- `style.css` contient cinq blocs `:root` et plusieurs couches de tokens historiques.
- `ux-polish.css` ajoute une couche de finition et des règles responsive/accessibilité.
- `cash-zone-futuristic.css` et `cash-zone-experience-refresh.css` introduisent leurs propres familles de tokens.
- Les modules OWNER/IA importent ou utilisent des feuilles spécialisées qui se superposent à la base globale.
- Les media queries sont dispersées et leurs seuils ne sont pas uniformes : 1050, 980, 900, 850, 760, 640, 620, 520, 390 et 380 px apparaissent selon les feuilles.
- Plusieurs feuilles sont compactées/minifiées sur une seule ligne, ce qui rend les audits et les corrections visuelles plus difficiles.
- La cascade actuelle rend nécessaire une cartographie des valeurs calculées avant tout nettoyage : ne pas remplacer massivement les tokens.

## 9. Matrice de preuve

| Domaine | Code inspecté | Capture navigateur | Mobile/Telegram | Verdict |
|---|---|---|---|---|
| Accueil | Oui | Oui, desktop | Non | Audit visuel desktop partiel |
| Vidéos | Oui | Oui, desktop | Non | Audit visuel desktop partiel |
| Modale Auth | Oui | Oui, desktop | Non | Audit visuel desktop partiel |
| Missions/Casino/Portefeuille/Profil/Parrainage | Oui | Écran auth uniquement | Non | Structure source seulement |
| OwnerStudio | Oui | Non | Non | Inventaire source seulement |
| AI Command Center et onglets | Oui | Non | Non | Inventaire source seulement |
| Architecture/MemoryCloud/Infrastructure/Mail/Governor | Oui | Non | Non | Inventaire source seulement |

## 10. Priorités de la suite

P0 — captures authentifiées en lecture seule des pages OWNER/IA, sans déclencher d’action d’écriture.
P1 — captures à plusieurs viewports : 390 × 844, 375 × 667, 320 × 568, tablette et desktop ; vérifier safe areas, scroll, tableaux, modales et navigation.
P1 — cartographier les composants partagés : boutons, champs, cartes, badges, tables, tabs, panneaux, états vides/erreur/chargement.
P2 — comparer les valeurs calculées et les collisions de cascade CSS ; proposer un token source unique sans modifier les feuilles.
P2 — audit accessibilité : contraste mesuré, focus visible, cible tactile 44 px, VoiceOver, clavier, zoom et mouvement réduit.
P3 — seulement après validation OWNER et levée/exception formelle du gel #268 : proposer une migration progressive, écran par écran.

## 11. État de réalisation

- Inspection navigateur publique desktop : effectuée.
- Capture image exportable séparément : non fournie par le navigateur ; session de capture liée ci-dessus.
- Inventaire des routes et composants source : effectué sur les fichiers cités.
- Audit visuel authentifié OWNER : non effectué.
- iPhone SE / iPhone 13 / Telegram iOS : non testés.
- Modifications JSX/CSS : aucune.
- Modifications production / base / Blomp : aucune.
- Merge / publication : aucun.
