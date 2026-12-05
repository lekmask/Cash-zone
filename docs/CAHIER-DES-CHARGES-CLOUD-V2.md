# CASH ZONE CLOUD — Cahier des charges V2

Version : 2.0 — 5 décembre 2026  
Statut : **spécification cible à valider par étapes**  
Référence : dépôt `lekmask/Cash-zone`, projet Supabase existant, bot Telegram `@Czfr65bot`.

## 1. Vision produit

CASH ZONE CLOUD est une plateforme centrale de récompenses, de contenus, de services et d'administration, pilotée par un espace OWNER et une organisation d'agents IA spécialisés. Tous les clients partagent une seule identité, un seul backend, un seul ledger et des règles métier cohérentes.

Priorité de livraison : expérience iPhone et Telegram Mini App. Le navigateur indépendant sert de point d'accès et de secours lorsque le déploiement est validé. Les applications natives iOS/Android sont une évolution ultérieure, après stabilisation du socle.

Objectifs :
- application fiable, premium, rapide et accessible ;
- comptes utilisateurs et OWNER protégés ;
- données persistantes, sauvegardées et restaurables ;
- automatisations IA gouvernées, traçables et contrôlées ;
- fonctionnalités de récompenses vérifiables ;
- aucune promesse de gain, paiement ou intégration non réellement disponible ;
- budget supplémentaire autorisé : **0 €**, sauf décision explicite nouvelle de l'OWNER.

## 2. Architecture cible

### 2.1 Sources canoniques
- GitHub : code, documentation non sensible, tests et historique.
- Supabase existant : Auth, PostgreSQL, fonctions métier, permissions, ledger, index et état opérationnel.
- Cloudflare Worker/Assets : hébergement à confirmer selon le rôle réel et les bindings.
- Telegram : canal Mini App et bot officiel `@Czfr65bot`.
- Blomp : stockage objet/fichiers uniquement, après validation du protocole, des quotas, du chiffrement, de la restauration et de l'absence de coût.
- Vercel et GitHub Pages : environnements de publication/secours à clarifier ; un seul domaine canonique en production.

Aucun nouveau projet Supabase, dépôt, service payant ou migration destructive pour contourner un problème.

### 2.2 Principes techniques
- React + Vite pour le client.
- API et mutations sensibles côté serveur.
- Supabase Auth + PostgreSQL comme source de vérité.
- ledger append-only pour tous les mouvements de points et opérations financières ;
- idempotence, transactions atomiques, anti-rejeu et limites de débit ;
- secrets uniquement dans les coffres serveur ;
- séparation stricte développement, préproduction et production ;
- feature flags pour ouvrir progressivement les modules ;
- logs structurés sans secrets ni données personnelles superflues.

## 3. Identité, comptes et accès

- Inscription/connexion e-mail, confirmation, récupération, renouvellement et déconnexion.
- Liaison Telegram vérifiée côté serveur par validation cryptographique d'initData, date, hash, expiration et anti-rejeu.
- OAuth Google/Apple uniquement si fournisseurs et redirections sont réellement configurés.
- Passkeys comme confort de connexion, sans remplacer le MFA requis pour les opérations OWNER sensibles.
- Profil : identifiant, pseudonyme, avatar, préférences et historique autorisé.
- Contrôles antifraude et multi-comptes proportionnés, avec procédure de recours.
- Un seul compte OWNER canonique, relié aux moyens d'accès autorisés.
- Autorisation répétée côté serveur ; jamais fondée sur une simple valeur fournie par le navigateur.

## 4. Interface et navigation

Direction visuelle : noir profond, vert néon, or métallique, blanc, identité lion, animations mesurées, icônes cohérentes, contrastes accessibles et design VIP.

Navigation utilisateur :
1. Accueil
2. Missions
3. Vidéos
4. Casino / Jeux
5. Parrainage
6. Portefeuille
7. Profil

Éléments transversaux :
- tableau de bord OWNER séparé et unifié, avec vues par métier ;
- centre de notifications ;
- aide et support ;
- états de chargement, erreur, vide, hors ligne et reprise ;
- aucune page noire silencieuse ;
- interface tactile optimisée iPhone, puis Android/desktop ;
- paramètres d'accessibilité, taille de texte et réduction des animations.

## 5. Portefeuilles et comptabilité des points

Trois comptes distincts :
- **FREE** : points gratuits attribués par les mécanismes autorisés.
- **POKER** : jetons fictifs de jeu gratuit tant que le mode réel n'est pas légalement et contractuellement disponible.
- **REWARD** : points destinés aux récompenses et catalogues.

Règle enregistrée : conversion FREE/POKER = **2:1**, sous réserve de confirmer le sens exact et l'unité dans l'interface OWNER avant activation.

Exigences :
- chaque mouvement a un identifiant unique, origine, type, montant, date, statut, référence et auteur système ;
- ledger immuable ; les corrections se font par contre-écriture ;
- soldes calculés à partir du ledger ou contrôlés par rapprochement ;
- transactions atomiques et idempotentes ;
- aucune mutation directe depuis le client ;
- séparation entre points gratuits, jetons de démonstration et argent réel ;
- historique exportable et audit des opérations OWNER.

## 6. Missions, vidéos et publicité

### Missions
- catalogue OWNER : titre, description, instructions, type, période, quota, récompense et statut ;
- preuve ou callback vérifiable ;
- statuts disponible, en cours, en attente, approuvée, refusée, expirée ;
- validation côté serveur et journal du motif ;
- crédit unique et antifraude.

### Vidéos
- distinguer contenu gratuit, contenu partenaire et publicité rémunérée ;
- aucune récompense basée sur le simple lancement d'une vidéo ;
- postback serveur signé, unique, horodaté et conforme au contrat partenaire ;
- plafonds, détection de fraude et rapprochement des revenus.

### Publicités
- emplacements discrets et identifiés ;
- partenaires activés uniquement après approbation, contrat, intégration et test de paiement ;
- aucun affichage d'une campagne fictive comme active.

## 7. Roue de la fortune

- Roue visible à l'entrée ou accessible depuis l'accueil selon le paramétrage OWNER.
- Déclencheur et cadence configurables ; limites quotidiennes et règles anti-abus.
- Récompenses et probabilités modifiables par OWNER avec journal de version.
- Total des probabilités strictement égal à 100 %.
- Tirage cryptographiquement sûr côté serveur, résultat non manipulable par le client.
- Attribution FREE atomique, historique et protection anti-rejeu.
- Mode test sans valeur monétaire.
- Aucun gain en argent réel implicite.

## 8. Parrainage et commissions

- code/lien unique, rattachement non rétroactif ;
- prévention auto-parrainage, fraude et comptes liés ;
- suivi des filleuls, événements éligibles et commissions ;
- commission fondée sur les revenus réellement générés par l'utilisateur parrainé, vérifiés et non annulés ;
- taux, base comptable, taxes, remboursements, frais, plafonds et périodes configurables après décision OWNER ;
- chaque calcul est traçable et idempotent.

Le taux exact de commission parrain reste à définir : ne pas inventer.

## 9. Bonus OWNER et panel de gestion

Règle métier enregistrée : **Bonus OWNER = 30 % des revenus bruts générés**, uniquement sur les revenus éligibles réellement encaissés et rapprochés. Définir comptablement le brut, les sources éligibles, taxes, remboursements, frais partenaires, chargebacks, périodicité et corrections avant activation.

Panel OWNER :
- synthèse revenus, activité, utilisateurs, missions, vidéos, parrainages, wallets et commandes ;
- gestion des règles, campagnes, catalogues, roue et paramètres ;
- gestion des comptes avec droits limités ;
- demandes de retrait et état du paiement réel ;
- intégrations, secrets via parcours sécurisé, quotas et statut des fournisseurs ;
- contrôle des agents, assistants, permissions, mémoire, tâches, verrous et journaux ;
- centre d'audit, alertes, sauvegardes et restauration ;
- prévisualisation des changements avant publication ;
- confirmation renforcée et journal non modifiable pour toute action sensible.

## 10. Cartes cadeaux et retraits

### Cartes cadeaux
- deux catalogues distincts ;
- pays, marque, valeur, coût en points, stock, conditions, fournisseur et disponibilité ;
- commande atomique, livraison vérifiée, historique, annulation et remboursement ;
- codes secrets protégés et visibles uniquement par le bénéficiaire autorisé.

### Retraits
- l'intention enregistrée est de proposer les deux modes retenus dans les décisions antérieures ; leurs moyens précis, seuils et prestataires restent à confirmer.
- statuts demandé, vérification, accepté, refusé, paiement en cours, payé, échoué/annulé ;
- approbation OWNER distincte du transfert effectif ;
- contrôle du solde, KYC/AML si applicable, limites, références fournisseur et rapprochement ;
- aucune simulation ne doit être affichée comme un paiement réel.

## 11. Jeux et poker

Deux modes fonctionnels demandés :
1. poker gratuit multijoueur, points fictifs sans valeur monétaire ;
2. poker avec argent réel uniquement si autorisations, opérateur et prestataires sont validés pour chaque territoire.

Mode gratuit :
- tables multijoueurs, parties publiques/privées, invitations, historique, classement, statistiques ;
- jetons fictifs séparés de FREE et REWARD ;
- aucune conversion ni retrait.

Mode réel :
- désactivé par défaut ;
- étude juridique spécifique, opérateur autorisé, KYC/AML, géoblocage, protection des mineurs, jeu responsable, auto-exclusion et prestataires de paiement habilités ;
- pas de contournement de licence ou de géorestriction ;
- ne pas confondre poker avec machines à sous ou autres jeux réglementés.

## 12. Organisation multi-agents IA

### Hiérarchie
- ChatGPT : coordinateur stratégique externe, aide à la conception et à la revue.
- Copilote IA CASH ZONE / Contremaître : directeur opérationnel de l'écosystème IA.
- Agents spécialistes : responsables de domaines techniques ou métier.
- Chaque spécialiste dispose de son assistant/sous-agent lorsque ce lien est effectivement déployé.
- Les agents peuvent communiquer, partager des constats autorisés, effectuer des audits croisés et confronter leurs résultats.

### Gouvernance
- chaque agent possède identité, mission, périmètre, outils, permissions, quotas, mémoire et journal ;
- les assistants héritent d'un sous-ensemble explicite des permissions ;
- le Contremaître distribue les tâches, gère les priorités, verrous, échéances et reprises ;
- audits croisés et détection de régression ;
- propositions d'amélioration continues, mais pas de modification de production autonome ;
- aucune action sur comptes, rôles, soldes, retraits, secrets ou production sans contrôle et approbation adaptés ;
- aucune prétention à un fonctionnement en arrière-plan si le worker et son ordonnanceur ne sont pas réellement actifs.

## 13. Mémoire IA persistante et stockage

### Espaces logiques
1. **IA_MEMORY** : mémoire individuelle de chaque agent, mémoire commune non sensible, décisions et contexte utile.
2. **BACKUP** : sauvegardes chiffrées, versions, manifestes, restauration et preuves de test.
3. **DEVELOPMENT** : snapshots source, prototypes, documentation et artefacts.
4. **AGENTS_IA** : identités, rôles, assistants, prompts, compétences, journaux et messages inter-agents.
5. **OWNER** : paramètres, accès, décisions, rapports d'audit et historique de configuration.
6. **DATA_ARCHIVES** : archives et exports autorisés.

Ces espaces sont des compartiments logiques et peuvent être répartis sur plusieurs comptes/fournisseurs.

### Blomp et comptes multiples
- Blomp est un stockage de fichiers, jamais le moteur d'exécution IA ni la base de transactions.
- Gestionnaire central permettant d'ajouter autant de comptes de stockage que nécessaire, sans plafond logiciel arbitraire.
- Authentification et clés par compte conservées côté serveur ; aucun secret dans le navigateur.
- inventaire des comptes, capacité, quotas, santé, droits, coûts, région et état de synchronisation ;
- placement automatique avec choix manuel OWNER, versioning, chiffrement, contrôle d'intégrité et restauration ;
- limites réelles du fournisseur, conditions d'utilisation et quotas toujours respectés.
- tant que le protocole S3, les clés, quotas gratuits et la restauration ne sont pas validés, Blomp reste désactivé.

### Séparation des mémoires
- mémoire projet publique : documentation non sensible versionnée ;
- mémoire OWNER privée : accès réservé et chiffré ;
- mémoire agent privée : cloisonnée par agent et assistant ;
- mémoire de conversation / tâches : rétention et suppression définies ;
- index de recherche : métadonnées et références, pas copie incontrôlée des secrets.

## 14. Agent de pronostics IA

- démarrer avec 1 à 2 domaines maximum, par exemple météo et sport ;
- données provenant d'APIs officielles/licenciées ;
- appels côté serveur et clés non exposées ;
- affichage de la prévision, probabilité, facteurs, sources, date et heure ;
- stockage des prédictions et comparaison aux résultats réels ;
- mesure de précision et calibration dans le temps ;
- incertitude explicitée ; aucune garantie de résultat ni promesse de pari gagnant ;
- quotas, coûts plafonnés à zéro de dépassement et désactivation automatique en cas de quota atteint.

## 15. Notifications et communication

- notifications internes, centre de messages et alertes OWNER ;
- bot Telegram pour les notifications/actions explicitement autorisées ;
- journal des messages et statuts ;
- préférences de fréquence et canaux ;
- pas de contenu privé dans les notifications non sécurisées ;
- e-mail transactionnel seulement après configuration SMTP gratuite et vérifiée.

## 16. Sécurité, vie privée et conformité

- RLS sur toutes les tables exposées, politiques testées avec plusieurs comptes ;
- audit de chaque SECURITY DEFINER et de ses grants ;
- aucun secret dans Git, logs, variables VITE ou mémoire publique ;
- sessions, MFA/AAL2 OWNER, contrôle de rôles serveur et révocation ;
- chiffrement en transit et au repos selon les capacités réelles des fournisseurs ;
- journalisation minimale, rétention, export et suppression RGPD ;
- sauvegarde et restauration testées ;
- limites de débit, idempotence, anti-rejeu, anti-fraude ;
- politique de confidentialité, conditions d'utilisation, cookies/consentement selon obligations ;
- modules financiers et jeux soumis à une revue réglementaire spécifique.

## 17. Exploitation et coûts

- budget supplémentaire : 0 € ;
- aucune ressource payante, essai payant, facturation à l'usage ou dépassement automatique ;
- quotas et limites d'usage explicites pour stockage, fonctions, IA et trafic ;
- arrêt sûr si un quota gratuit est atteint ;
- monitoring natif gratuit, alertes et journaux sans données sensibles ;
- sauvegardes chiffrées et plan de reprise ;
- procédure de rollback sur chaque déploiement ;
- distinction claire entre code, déployé, connecté, testé et validé en production.

## 18. Roadmap et critères d'acceptation

### P0 — Préserver et sécuriser
- rapprochement des wallets et transactions ;
- restauration testée ;
- audit RLS, grants et SECURITY DEFINER ;
- identité OWNER et MFA ;
- migrations locales/distantes réconciliées.

### P1 — Réactiver le socle
- domaine et commit de production confirmés ;
- build, tests et smoke tests réussis ;
- connexion OWNER et USER testée ;
- Telegram Mini App authentifiée et testée ;
- navigation iPhone validée ;
- aucun secret exposé.

### P2 — Modules gratuits
- missions, roue, contenus, portefeuille de points ;
- parrainage avec commission vérifiable ;
- poker gratuit ;
- deux catalogues cadeaux en mode test puis fournisseur validé ;
- notifications.

### P3 — IA et stockage
- Contremaître et spécialistes testés ;
- assistants liés ;
- mémoire privée persistante ;
- gestionnaire multi-comptes de stockage ;
- sauvegarde/restauration automatisées ;
- pronostics mesurés.

### P4 — Revenus et modules réglementés
- publicité rémunérée après contrat et postback ;
- retraits après prestataire et conformité ;
- poker réel après avis juridique et opérateur autorisé ;
- déploiement progressif, contrôle des coûts et audit continu.

### GO final
CASH ZONE n'est déclaré réactivé que lorsque l'OWNER peut se connecter, que les utilisateurs peuvent suivre les parcours autorisés, que les données sont cohérentes, que les tests iPhone/Telegram/production passent et que les modules indisponibles sont clairement désactivés. Un déploiement READY ou une page qui répond HTTP 200 ne suffit pas.

## 19. Décisions restant à préciser
- sens exact de conversion FREE vers POKER à 2:1 ;
- taux de commission de parrainage ;
- définition comptable du revenu brut éligible au bonus OWNER ;
- deux moyens exacts de retrait, seuils, frais et délais ;
- mode d'affichage/activation de la roue et fréquence ;
- fournisseur et conditions de cartes cadeaux ;
- politique de conservation et de suppression des mémoires IA ;
- nombre de comptes Blomp n'est pas limité par l'application ; les limites de capacité sont celles des fournisseurs.
