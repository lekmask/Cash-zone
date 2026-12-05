# CASH ZONE — Cahier des charges fonctionnel et technique

Version : 1.0 — 1 décembre 2026  
Dépôt : `lekmask/Cash-zone`  
Statut : le périmètre produit est fixé par l'addendum [Périmètre validé du 5 décembre 2026](./PERIMETRE-VALIDÉ-2026-12-05.md), qui prévaut sur les décisions antérieures contradictoires. Les sections historiques ci-dessous restent une référence technique et doivent être lues à la lumière de cet addendum.  
Document de référence : ce cahier des charges décrit le produit cible et distingue les fonctions présentes, préparées et réellement opérationnelles. Il ne constitue pas une preuve de recette.

## 1. Vision et objectifs

CASH ZONE est une application web responsive, utilisable sur iPhone, Android et ordinateur, avec compatibilité prévue avec Telegram Mini App et le bot `@Czfr65bot`. Elle combine des missions, des contenus vidéo, des points et portefeuilles distincts, le parrainage, des catalogues de cartes cadeaux, un espace propriétaire et des modules ludiques. Les fonctions de jeu d'argent et de paiement réel sont conditionnées aux autorisations et partenaires requis.

Objectifs :
- offrir une interface stable, rapide, accessible et utilisable sur mobile ;
- permettre aux utilisateurs de créer un compte, se connecter et consulter leurs activités ;
- tracer chaque attribution, conversion, commande et opération administrative ;
- permettre au propriétaire de configurer les contenus et règles sans accès direct à la base ;
- ne jamais présenter des points fictifs, des simulations ou des gains non payables comme de l'argent réel.

## 2. Identité visuelle et expérience utilisateur

- Direction artistique : premium, sombre, moderne.
- Palette souhaitée : noir profond, vert néon, or métallique et blanc.
- Mascotte / identité : lion, à intégrer au logo et aux éléments de marque selon les ressources graphiques validées.
- Animations fluides et mesurées, icônes cohérentes, contrastes lisibles.
- Responsive iPhone, Android et desktop ; navigation tactile.
- Navigation principale souhaitée : Accueil, Missions, Vidéos, Casino, Parrainage, Portefeuille, Profil.
- Écrans de chargement, états vides, erreurs explicites et reprise après perte réseau obligatoires.
- L'application ne doit jamais rester sur un écran noir sans message exploitable.

## 3. Comptes, authentification et profils

Fonctions attendues :
- inscription et connexion par e-mail/mot de passe ;
- confirmation d'adresse, déconnexion et récupération/réinitialisation du mot de passe ;
- maintien et renouvellement sécurisé de session ;
- connexion / liaison Telegram, avec validation serveur de l'identité Telegram ;
- Google et Apple uniquement après activation réelle des fournisseurs et configuration des URL de retour ;
- profil : identifiant interne, pseudonyme, avatar, adresse e-mail et paramètres ;
- un compte par personne et contrôles antifraude, dans le respect du droit et de la protection des données ;
- messages d'erreur compréhensibles sans exposer de détails sensibles.

Critères de recette :
- inscription, confirmation, connexion, actualisation de page, déconnexion et récupération de mot de passe testées ;
- un utilisateur ne peut lire ou modifier que ses propres données ;
- les redirections fonctionnent sur chaque domaine de préproduction et production ;
- les fournisseurs non configurés ne sont pas affichés.

Compte propriétaire désigné : `krs93bangbang@gmail.com`. Le rôle OWNER doit être confirmé dans le projet Supabase réellement utilisé par l'environnement déployé. L'accès administrateur ne doit jamais dépendre uniquement d'une adresse e-mail vérifiée dans le navigateur : rôle et autorisations doivent être contrôlés côté serveur / base de données.

## 4. Portefeuilles, points et grand livre

Trois portefeuilles sont décrits dans le dépôt :
- FREE : points gratuits issus des mécanismes autorisés de l'application ;
- POKER : jetons de jeu fictifs tant qu'aucune offre de poker réel n'est légalement autorisée ;
- REWARD : points / récompenses destinés aux commandes et avantages.

Exigences :
- historique immuable et traçable des crédits, débits et conversions ;
- chaque mouvement a une origine, un statut, une date, un identifiant unique et une référence à l'opération ;
- opérations sensibles effectuées côté serveur dans une transaction atomique ;
- protection contre double clic, rejeu, concurrence et appels répétés (idempotence) ;
- validation des montants, limites, précision décimale et soldes suffisants ;
- aucune modification directe de solde depuis le navigateur ;
- soldes affichés clairement et distingués par nature ; les points gratuits / fictifs ne sont pas présentés comme une monnaie ayant valeur légale.

Décision utilisateur enregistrée : facteur de conversion FREE/POKER = 2. Le sens exact de conversion, les unités, les frais éventuels et les limites doivent être explicités dans l'interface OWNER avant activation. Aucune conversion monétaire ne doit être déduite de ce facteur.

## 5. Missions

- catalogue de missions administrable par OWNER : titre, description, instructions, type, récompense, période, limites, statut et conditions ;
- types possibles : tâches éducatives, participation à une campagne, action partenaire ou autre mission vérifiable ;
- soumission d'une preuve lorsque nécessaire ;
- statuts : disponible, commencée, en attente, approuvée, refusée, expirée ;
- validation automatique uniquement si une preuve fiable et contractuellement autorisée existe ; sinon validation OWNER ;
- crédit FREE ou REWARD selon règle explicitement configurée ;
- journal de décision et motif de refus ;
- protection contre les doublons et la fraude.

Les missions ne doivent pas promettre une récompense avant que son budget, ses conditions et sa méthode de validation soient disponibles.

## 6. Vidéos et publicité

- distinguer vidéo éditoriale gratuite et publicité rémunérée ;
- les vidéos YouTube éducatives ou externes ne donnent pas droit à une récompense simplement parce qu'elles sont ouvertes ou lues ;
- une récompense publicitaire n'est autorisée que si un partenaire vérifié fournit un callback / postback serveur fiable et autorise explicitement le modèle ;
- vérifier signature, identifiant d'événement, unicité, fenêtre de validité et règles du partenaire côté serveur ;
- plafonds par utilisateur, détection de fraude et journalisation ;
- espaces publicitaires inactifs tant que le partenaire et le contrat ne sont pas validés.

Partenaires envisagés dans les échanges : Monetag, AdsGram et Telegram Ads. Aucun n'est considéré actif sans compte approuvé, contrat, intégration et test de paiement vérifiés.

## 7. Roue de la fortune

- roue quotidienne, avec une tentative par période définie ;
- récompenses, probabilités, période, conditions et activation configurables par OWNER ;
- probabilités dont le total doit être exactement 100 % ;
- tirage déterminé côté serveur, jamais par le navigateur ;
- résultat enregistré et crédité atomiquement ;
- protection contre rejeu, changement d'heure, multi-comptes et appels simultanés ;
- historique consultable ;
- aucune récompense n'est annoncée si le stock / budget ou la configuration n'est pas valide.

Les montants et probabilités ne sont pas prédéfinis : OWNER les configure avant activation. La roue distribue des points gratuits, pas une promesse d'argent.

## 8. Parrainage et commissions

- lien / code de parrainage individuel ;
- rattachement au moment de l'inscription, sans possibilité de changer rétroactivement le parrain après attribution ;
- prévention auto-parrainage, comptes multiples et abus ;
- tableau de bord des invitations, statut et revenus éligibles ;
- commission calculée uniquement sur des événements de revenu vérifiés, attribués et non annulés ;
- journal des calculs et règles de période, seuil, plafonds, annulations et litiges.

Le taux de commission parrain doit être décidé avant mise en production. Ne pas inventer de taux. La base doit préciser si la commission est calculée sur le revenu brut, net de taxes, remboursements et frais partenaires.

## 9. Bonus OWNER et espace d'administration

Règle souhaitée : bonus OWNER de 30 % sur les revenus bruts générés par l'activité éligible de CASH ZONE. Cette règle doit être appliquée uniquement aux revenus réellement encaissés et rapprochés, pas aux soldes des utilisateurs, aux dépôts fictifs, aux récompenses simulées ou à une valeur publicitaire estimée.

Avant activation, définir :
- liste des sources de revenus éligibles ;
- définition comptable du brut (taxes, remboursements, commissions partenaires, chargebacks) ;
- périodicité, plafond éventuel, date de comptabilisation et traitement des corrections ;
- affichage séparé entre revenu brut, part OWNER et sommes non encore encaissées.

Espace OWNER :
- tableau de bord revenus, utilisateurs, missions, récompenses, parrainages et commandes ;
- gestion / archivage des contenus, récompenses, probabilités et catalogues ;
- gestion des membres avec actions limitées et journalisées ;
- traitement des demandes de retrait, sans prétendre qu'une approbation réalise un paiement ;
- correction administrative d'un portefeuille uniquement par opération serveur motivée et auditée ;
- paramètres de conformité et intégrations ;
- journal d'audit non modifiable depuis le navigateur ;
- confirmation renforcée pour les opérations sensibles ;
- protection du compte OWNER contre suspension ou rétrogradation par un administrateur ordinaire.

Le rôle OWNER doit être attribué uniquement au compte propriétaire confirmé. Aucun rôle privilégié ne doit être donné à l'inscription publique.

## 10. Portefeuille, retraits et paiements

- demandes de retrait avec montant, destination, statut et historique ;
- seuil minimum, frais, délais et moyens disponibles configurables uniquement après décision et contrat ;
- contrôle du solde disponible, absence de double retrait, limites et journal ;
- statuts : demandé, contrôles en cours, accepté, refusé, paiement en cours, payé, échoué / annulé ;
- approbation administrative distincte de l'exécution réelle du paiement ;
- rapprochement avec référence du prestataire et preuve de paiement ;
- mécanisme de remboursement / contestation.

Décision enregistrée : l'utilisateur a choisi « les deux » pour les options de retrait. Les deux modes exacts doivent être confirmés dans la spécification de paiement avant intégration ; les moyens évoqués (virement, PayPal, Wero, Paysafecard) sont des pistes à vérifier, pas des intégrations disponibles. Les cartes cadeaux ont leurs propres catalogues et commandes et ne doivent pas être confondues avec un retrait en espèces.

Aucun paiement réel ne doit être simulé. Le module reste en mode préparation tant que le prestataire, le contrat, les contrôles KYC/AML et les conditions réglementaires ne sont pas validés.

## 11. Cartes cadeaux

- deux catalogues distincts, comme demandé ;
- catégories, marques, pays, valeur, coût en points, stock, conditions et disponibilité ;
- commande avec vérification atomique du solde ;
- statuts de commande et historique ;
- délivrance du code uniquement après confirmation fournisseur ou validation manuelle sécurisée ;
- protection des codes cadeaux et accès OWNER limité ;
- annulation / remboursement tracés.

Les deux catalogues et leurs fournisseurs, pays, devises, marges et références doivent être renseignés avant ouverture. Aucun code fictif ne doit être présenté comme livrable.

## 12. Casino et poker

Poker multijoueur souhaité : Texas Hold'em, tables de 2 à 9 joueurs, parties publiques et privées, invitations, temps réel, chat, historique, classements et statistiques.

Deux modes demandés :
1. mode gratuit avec points / jetons fictifs sans valeur monétaire et non retirables ;
2. mode argent réel uniquement si le fournisseur, les licences et les autorisations sont applicables et vérifiés.

Le mode gratuit doit être clairement séparé du mode réel, sans transfert implicite de jetons, retrait ou conversion en argent. Le mode argent réel reste désactivé par défaut. Pour la France, aucune ouverture ne peut être présumée légale : vérifier le cadre ANJ, les autorisations, le fournisseur, les territoires accessibles, KYC, AML, lutte contre le blanchiment, jeu responsable, auto-exclusion, limites et protection des mineurs avec des spécialistes compétents.

WhiteCasino a été évoqué comme piste de fournisseur, mais n'est pas considéré comme sélectionné ni intégré. Ne pas activer un adaptateur de démonstration comme s'il s'agissait d'un fournisseur opérationnel. Les machines à sous ou autres jeux de casino ne doivent pas être mis en argent réel sans analyse juridique distincte.

## 13. Pronostics et assistant IA

Agent de pronostics :
- commencer par 1 à 2 domaines maximum, priorité à des domaines où des données officielles / licenciées sont accessibles (sport et météo ont été proposés) ;
- appeler les APIs depuis le serveur, jamais exposer les clés dans React ou les variables VITE ;
- afficher prévision, probabilité, facteurs, sources et date/heure ;
- conserver les prédictions et comparer aux résultats réels pour mesurer la précision ;
- expliquer les limites et l'incertitude ; aucune garantie de résultat ni conseil de pari ;
- limites d'usage, coûts, journalisation et surveillance.

Assistant privé :
- accès limité au compte propriétaire autorisé ;
- contrôle d'accès répété côté serveur ;
- quotas, protection contre abus, secrets hors navigateur ;
- toute action de modification du produit doit passer par des outils explicitement autorisés, journalisés et confirmés selon son impact ;
- ne jamais permettre à l'IA de modifier directement des soldes ou des droits sans fonction métier sécurisée.

## 14. Telegram Mini App et bot

- bot cible : `@Czfr65bot` ;
- application accessible via Telegram Mini App et navigateur classique ;
- validation cryptographique des données d'initialisation Telegram côté serveur ;
- association du compte Telegram à un compte CASH ZONE sans usurpation ;
- parcours de connexion et d'association explicite ;
- navigation mobile adaptée ;
- messages bot limités aux actions autorisées ;
- ne jamais faire confiance à un identifiant Telegram transmis sans validation serveur.

## 15. Sécurité, données personnelles et conformité

- Supabase Auth et PostgreSQL comme socle de données ;
- Row Level Security sur toutes les tables exposées ;
- clés `service_role`, tokens et secrets exclusivement côté serveur / coffre de secrets ;
- aucune clé secrète dans le dépôt, le bundle client, les logs ou les variables `VITE_*` ;
- fonctions SQL / Edge Functions pour les mutations sensibles ;
- validation serveur, limitation de débit, idempotence, journal d'audit ;
- sauvegardes et procédure de restauration testée ;
- migrations versionnées, relues et appliquées dans l'ordre ;
- minimisation des données, durée de conservation, export et suppression conformément au RGPD ;
- politique de confidentialité, conditions d'utilisation, cookies et consentement si requis ;
- contrôle d'âge et vérification d'identité lorsque la loi ou le service l'exige ;
- gestion des incidents et des demandes utilisateurs.

Ne pas demander à l'utilisateur de communiquer ses mots de passe, clés API ou tokens dans une conversation.

## 16. Architecture et déploiement

Architecture cible :
- frontend React + Vite ;
- dépôt GitHub `lekmask/Cash-zone`, branche principale `main` ;
- Supabase pour Auth, base de données et fonctions serveur ;
- Cloudflare Workers + Static Assets pour l'hébergement cible ; GitHub Pages comme secours temporaire jusqu'à validation ;
- GitHub Actions pour tests, build et déploiement contrôlé.

Règles de déploiement :
- pull requests et prévisualisations avant fusion ;
- tests obligatoires avant production ;
- variables distinctes par environnement ;
- URL de redirection Supabase autorisées pour chaque domaine ;
- production protégée, aucun déploiement automatique non testé ;
- rollback vers le dernier déploiement stable ;
- vérifier le commit exact réellement déployé ;
- ne pas remplacer le domaine public avant recette et validation explicite.

## 17. Tests et critères d'acceptation globaux

La version est considérée prête uniquement si les tests suivants sont réussis :
1. build propre et contrôles statiques ;
2. ouverture et navigation sur iPhone, Android et desktop ;
3. inscription, confirmation, connexion, session, déconnexion et récupération de compte ;
4. isolation des données entre deux utilisateurs ;
5. rôle OWNER vérifié côté serveur et accès refusé à un USER ;
6. création / validation / refus d'une mission et crédit unique ;
7. roue quotidienne : configuration invalide refusée, tirage serveur et crédit unique ;
8. parrainage attribué correctement et commission calculée une seule fois ;
9. opérations de portefeuille atomiques, historiques et non modifiables côté client ;
10. commande cadeau avec déduction unique et délivrance vérifiée ;
11. retrait bloqué en cas de conformité ou solde insuffisant ;
12. Telegram init data vérifiée côté serveur ;
13. aucune clé secrète dans le bundle ou le dépôt ;
14. tests de sécurité RLS et fonctions serveur ;
15. déploiement Preview du commit attendu et test de fumée ;
16. production seulement après approbation de recette et sauvegarde.

Un module non intégré à un fournisseur externe doit être affiché comme indisponible / en préparation, et non comme opérationnel.

## 18. État de réalisation au 1 décembre 2026

### Éléments documentés ou présents dans le dépôt (à confirmer par tests)
- application React/Vite ;
- schéma Supabase et migrations versionnées ;
- structures de profils, rôles, portefeuilles FREE / POKER / REWARD, transactions ;
- structures missions, roues, parrainage, bonus OWNER, retraits, cartes cadeaux et poker ;
- fonctions / règles OWNER et restrictions de mutations côté client décrites dans le README ;
- agent de pronostics serveur décrit dans le README ;
- assistant privé propriétaire décrit dans le README ;
- workflows GitHub Pages et documentation de déploiement ;
- Worker Cloudflare `cash-zone` présent dans le compte ; workflow de déploiement reproductible à finaliser dans GitHub Actions.

### À vérifier par une vraie recette
- compte OWNER et rôle dans le projet Supabase relié au domaine de production ;
- connexion réelle sur le domaine Preview et le domaine public ;
- cohérence entre le commit `main` et le commit déployé ;
- fonctionnement de chaque fonction SQL / Edge Function ;
- règles RLS sur toutes les tables et endpoints ;
- parcours complet des missions, roue, parrainage, commandes et retraits ;
- rendu et navigation sur iPhone ;
- restauration d'une sauvegarde ;
- déploiement Cloudflare relié au dépôt et au commit approuvé, avec rollback vérifié.

### Non opérationnel / dépend d'une configuration ou d'un tiers
- publicités rémunérées et postbacks partenaires ;
- paiements et retraits effectifs ;
- catalogue réel et délivrance automatique de cartes cadeaux ;
- poker argent réel et fournisseur white-label ;
- connexion Google / Apple tant que les fournisseurs ne sont pas activés ;
- Telegram Mini App et bot en production tant que les secrets, domaines et validation ne sont pas testés ;
- pronostics IA tant que clé API, modèle, sources et budget ne sont pas configurés ;
- automatisation de modification de code par l'assistant OWNER.

### Décisions enregistrées
- Bonus OWNER : 30 % sur les revenus bruts générés, sous réserve de définir les sources et règles comptables éligibles.
- Conversion FREE / POKER : facteur 2 ; sens et unités à préciser avant activation.
- Retraits : choix « les deux » ; moyens exacts à confirmer.
- Poker : modes gratuit et argent réel souhaités ; argent réel désactivé jusqu'aux autorisations.
- Roue : quotidienne ; probabilités et montants configurables par OWNER.
- Roue : distribution de points gratuits ; possibilité d'obtenir des points poker directement et via conversion selon les règles à définir.
- Poker multijoueur : Texas Hold'em, tables de 2 à 9 joueurs.
- Deux catalogues de cartes cadeaux.
- Budget global cible annoncé : inférieur à 10 000 €.

## 19. Décisions restant à fermer avant lancement

1. Définition précise du facteur de conversion 2 (ex. 2 FREE pour 1 POKER ou l'inverse) et limites quotidiennes.
2. Taux et base de calcul des commissions de parrainage.
3. Définition comptable des revenus bruts éligibles au bonus OWNER de 30 %.
4. Signification exacte des « deux » modes de retrait et prestataires disponibles dans les pays ciblés.
5. Seuil minimum, frais et délais de retrait.
6. Contenu, marques, pays et fournisseurs des deux catalogues cadeaux.
7. Récompenses, probabilités, fréquence et budget de la roue.
8. Types de missions, critères de preuve et barème de récompense.
9. Pays de lancement et analyse juridique des activités proposées.
10. Prestataire publicitaire retenu et modèle de rémunération autorisé.
11. Fournisseur poker éventuel, autorisations, pays et budget ; aucun fournisseur n'est présumé approuvé.
12. Domaines finaux, nom de domaine et choix définitif de l'hébergement principal.
13. Politique de confidentialité, CGU, durée de conservation et support client.
14. Budget d'exploitation récurrent : hébergement, Supabase, APIs IA, prestataires et frais de paiement.

## 20. Découpage de livraison

### Lot 0 — Stabilisation et sécurité (priorité bloquante)
- audit du dépôt, migrations, secrets, RLS et déploiements ;
- correction du chargement / écran noir ;
- connexion et session sur le bon domaine ;
- compte OWNER et tests d'accès ;
- sauvegarde et rollback.

### Lot 1 — Socle utilisable
- accueil, profil, navigation responsive ;
- missions gratuites avec validation OWNER ;
- portefeuilles FREE / POKER de démonstration / REWARD ;
- historique et paramètres OWNER ;
- roue de points gratuits après configuration.

### Lot 2 — Engagement et récompenses
- parrainage avec taux approuvé ;
- catalogues cadeaux et commandes ;
- vidéos éditoriales non rémunérées ;
- publicités rémunérées uniquement après contrat et postback vérifié.

### Lot 3 — Services externes
- Telegram Mini App et bot ;
- agent IA avec API et sources officielles ;
- prestataire de paiement et retraits après conformité ;
- cartes cadeaux via fournisseur.

### Lot 4 — Poker et lancement réglementé
- poker gratuit fictif, isolé et testé ;
- étude juridique et fournisseur pour le poker réel ;
- activation réelle uniquement après autorisations documentées ;
- recette finale, audit de sécurité, tests de charge et publication.

## 21. Règle de gestion du projet

Chaque fonctionnalité doit avoir un statut explicite : À faire, En cours, À tester, Validée, Bloquée par fournisseur / conformité. Une fonctionnalité ne passe à « Validée » qu'après test reproductible et preuve de résultat. Les éléments en attente ne doivent pas être présentés comme disponibles aux utilisateurs.

Aucune modification de production, de solde, de transaction, de rôle privilégié ou de donnée personnelle ne doit être faite sans contrôle spécifique, traçabilité et autorisation appropriée.


## 22. Environnement IA centralisé et accès à l'intégralité du projet

### 22.1 Objectif obligatoire

CASH ZONE doit disposer d'un environnement IA de travail intégré au projet, et non d'un simple chatbot ou d'un tableau de bord qui affiche des informations. Cet environnement doit permettre à l'orchestrateur et aux agents spécialisés de comprendre le dépôt dans son ensemble, de se répartir les tâches, d'utiliser les outils autorisés, de produire des modifications vérifiables et de suivre chaque tâche jusqu'à sa clôture.

Le périmètre de connaissance du projet comprend, selon les autorisations :
- l'intégralité de l'arborescence Git, des branches, commits, pull requests, issues, workflows et résultats CI ;
- le code frontend, backend, fonctions Edge, SQL, migrations, tests, scripts, dépendances et configurations ;
- tous les documents fonctionnels, techniques, audits, schémas, décisions, rapports et historiques de travail ;
- les contrats d'API, intégrations, variables attendues, métadonnées des secrets (jamais leurs valeurs en clair), environnements et procédures d'exploitation ;
- les résultats des outils connectés (Supabase, GitHub, Cloudflare, Google Cloud, stockage, monitoring et navigateur) dans les limites des droits accordés ;
- les exigences produit, règles métier, critères de recette, risques, tâches ouvertes et décisions antérieures.

L'index de connaissance doit être actualisé après les changements de branche, les commits, les PR, les migrations et les mises à jour documentaires. Chaque réponse et chaque proposition de correction doit pouvoir référencer les fichiers, versions, lignes, tests ou sources qui la justifient.

### 22.2 Accès projet complet, sans accès illimité aux secrets

« Accès à l'intégralité du projet » signifie une visibilité technique et documentaire transversale, pas un droit universel d'exécuter n'importe quelle opération.

- Lecture : accès en lecture à tous les fichiers, dossiers, historiques et rapports nécessaires au projet.
- Écriture : accès limité à une branche de travail dédiée, aux fichiers attribués à l'agent et à ses livrables.
- Exécution : commandes, scripts, builds et tests dans un environnement isolé et éphémère.
- Services connectés : accès par connecteurs/API avec identité de service dédiée et permissions minimales.
- Production : lecture seule par défaut ; toute écriture, migration, publication ou opération financière exige un contrôle et une approbation explicites.
- Secrets : les agents voient uniquement le nom, le statut et les métadonnées nécessaires. Les valeurs sont conservées dans un coffre ou gestionnaire de secrets et injectées au runtime uniquement pour les opérations autorisées. Elles ne doivent jamais être copiées dans le contexte du modèle, les prompts, les fichiers, les tickets ou les logs.
- Données personnelles : accès limité au strict nécessaire ; jeux de tests synthétiques ou anonymisés par défaut.

Aucun agent ne reçoit automatiquement les droits OWNER, administrateur GitHub, service_role Supabase ou propriétaire Google Cloud. Les permissions sont attribuées par rôle, outil, environnement et durée.

### 22.3 Architecture de l'environnement IA

L'environnement doit être composé de modules indépendants reliés par des contrats d'outils explicites :

1. **Orchestrateur central** : comprend l'objectif, lit le contexte du projet, découpe le travail, établit les dépendances, attribue les tâches et suit les livraisons.
2. **Registre des agents** : spécialité, version, modèle/fournisseur, outils autorisés, périmètre de fichiers, quotas, état, responsable et niveau d'approbation.
3. **Registre de connaissance** : index des fichiers, symboles, schémas, API, décisions, issues, PR, migrations et preuves de tests, avec liens vers les sources d'origine.
4. **Planificateur** : graphe de tâches, priorités, dépendances, échéances, critères d'acceptation et détection des tâches bloquées.
5. **File d'exécution** : tâches atomiques avec identifiant, verrou/lease, propriétaire, idempotence, expiration, reprise et déduplication.
6. **Passerelle d'outils** : connecteurs GitHub, terminal de sandbox, tests, Supabase, Cloudflare, Google Cloud, navigateur et services externes ; chaque outil applique ses propres autorisations.
7. **Environnements isolés** : espaces de travail reproductibles par tâche/branche, dépendances verrouillées, réseau sortant limité et absence d'accès implicite aux bases de production.
8. **Contrôle qualité indépendant** : agent ou étape distincte qui relit les changements, exécute les tests et vérifie les critères sans se fier à l'auto-déclaration de l'agent auteur.
9. **Journal d'audit** : historique horodaté des demandes, décisions, outils appelés, fichiers modifiés, résultats, validations, erreurs et approbations.
10. **Tableau de pilotage OWNER** : état en temps réel, tâches en attente/en cours/bloquées/terminées, agents actifs, dépendances, coûts, erreurs, diff, preuves et demandes d'approbation.

### 22.4 Équipe d'agents spécialisés

L'orchestrateur doit pouvoir activer les spécialistes suivants, sans chevauchement de propriété sur les mêmes fichiers :

| Agent | Responsabilité principale |
|---|---|
| CZ-ARCHITECT | Architecture globale, cartographie, dépendances et simplification |
| CZ-FRONTEND | React, Vite, UX, accessibilité et responsive |
| CZ-BACKEND | APIs, Edge Functions, logique métier et intégrations |
| CZ-DATABASE | PostgreSQL, Supabase, migrations, RLS, RPC et performances |
| CZ-SECURITY | IAM, authentification, autorisations, secrets, menaces et audit |
| CZ-TELEGRAM | Bot, Mini App, validation d'identité et parcours Telegram |
| CZ-IA | Agents, modèles, prompts, RAG, outils et évaluation |
| CZ-DEVOPS | GitHub Actions, environnements, Cloudflare, Google Cloud et rollback |
| CZ-TEST | Tests unitaires, intégration, sécurité, charge et non-régression |
| CZ-PRODUCT | Cahier des charges, règles métier, portefeuille et expérience |
| CZ-COMPLIANCE | RGPD, paiements, KYC/AML, âge, jeu responsable et conformité territoriale |
| CZ-REVIEWER | Revue indépendante, vérification des preuves et décision GO/NO-GO |

Les agents peuvent travailler en parallèle sur des tâches indépendantes. Avant de modifier un fichier, ils doivent réserver son périmètre. En cas de conflit, l'orchestrateur suspend les écritures concurrentes, compare les changements et attribue un propriétaire unique. Les agents communiquent par tâches structurées, rapports courts et références de fichiers, pas par modifications simultanées non coordonnées.

### 22.5 Capacité à terminer les tâches

Une tâche n'est pas considérée terminée parce qu'un agent a généré du code ou annoncé un succès. Elle doit suivre le cycle :

1. découvrir et lire le contexte réel ;
2. définir le résultat attendu et les critères de réussite ;
3. identifier les dépendances, risques et fichiers concernés ;
4. réserver le périmètre et créer une branche dédiée ;
5. exécuter le travail dans l'environnement autorisé ;
6. lancer les tests réellement disponibles ;
7. faire relire le diff par un agent indépendant ;
8. corriger les défauts détectés ;
9. produire une PR ou un livrable traçable ;
10. vérifier les contrôles CI et les approbations ;
11. clôturer la tâche avec preuves, limites restantes et prochaine dépendance.

Les tâches impossibles à terminer sans accès, secret, compte de test, budget, contrat fournisseur ou décision humaine doivent passer en état « bloquée » avec une explication précise et l'action requise. L'agent ne doit jamais inventer un résultat de test ou une intégration.

### 22.6 Utilisation de modèles et limites des plateformes

Le projet peut disposer de son propre runtime d'agents, indépendant de l'interface ChatGPT, avec une couche d'abstraction permettant de sélectionner des modèles et fournisseurs compatibles. Cela permet d'exécuter des tâches dans les environnements CASH ZONE, de conserver leur état, de planifier des travaux et d'utiliser les outils connectés selon les autorisations.

Cette architecture ne doit pas chercher à contourner les protections, les limites d'utilisation, les quotas, les contrôles de sécurité ou les conditions contractuelles de ChatGPT ou d'un fournisseur de modèles. Elle doit gérer proprement les quotas et coûts : limites par agent et utilisateur, budgets journaliers/mensuels, estimation avant tâche, arrêt automatique en cas de dépassement, temporisation, reprise contrôlée et possibilité de changer de fournisseur lorsque cela est autorisé. Aucun coût payant ou abonnement ne doit être engagé sans accord explicite du propriétaire.

Les clés API restent côté serveur dans le gestionnaire de secrets. Les prompts et données transmis à un fournisseur doivent être minimisés et respecter la confidentialité, les conditions du fournisseur et les règles de conservation configurées.

### 22.7 Actions soumises à approbation

Approbation OWNER explicite obligatoire avant :
- fusion dans main, suppression de branche ou modification de règles de protection ;
- déploiement Cloudflare, Google Cloud, Supabase ou publication publique ;
- migration ou modification du schéma de production ;
- changement de rôle, privilège, politique RLS ou secret ;
- opération sur compte, solde, transaction, récompense, retrait ou paiement ;
- activation d'un fournisseur payant, augmentation de budget ou achat ;
- activation d'une fonction de jeu réel, de paiement réel ou de collecte de données sensibles.

Les opérations de lecture, d'analyse, de génération de rapports, de tests locaux et de correction sur branche dédiée peuvent être automatisées dans les limites définies. Les approbations doivent être liées à un diff précis, un environnement précis et une durée limitée ; toute modification du diff invalide l'approbation précédente.

### 22.8 Interface graphique de pilotage et de personnalisation

L'OWNER doit disposer d'une interface de gestion fonctionnelle, et non d'un simple visualiseur. Elle doit permettre :
- créer, activer, suspendre et configurer les agents ;
- choisir les modèles/fournisseurs autorisés et définir les budgets/quotas ;
- attribuer les outils et permissions par agent ;
- créer, prioriser, répartir, relancer et annuler les tâches ;
- consulter les dépendances, verrous, conflits, journaux et résultats ;
- visualiser les fichiers proposés, diffs et résultats de tests ;
- approuver ou refuser les opérations sensibles ;
- configurer les règles d'orchestration et les critères de validation ;
- consulter les coûts, temps d'exécution, taux de réussite et erreurs ;
- exporter les rapports et retrouver les preuves associées.

Chaque contrôle doit être relié à une vraie action backend sécurisée. Aucun bouton décoratif ou indicateur non connecté ne doit être présenté comme opérationnel.

### 22.9 Critères d'acceptation de l'environnement IA

L'environnement IA ne sera déclaré opérationnel qu'après démonstration reproductible des points suivants :

1. indexation de l'ensemble des fichiers et documents du dépôt, avec indication des éléments ignorés ou non accessibles ;
2. recherche transversale par question, fichier, fonction, table, API, issue et décision ;
3. lecture des branches, PR, commits, issues et résultats CI ;
4. accès aux outils connectés avec permissions séparées par agent ;
5. création de plusieurs tâches indépendantes et exécution parallèle sans conflit de fichiers ;
6. verrouillage, reprise après interruption, idempotence et déduplication des tâches ;
7. création d'une branche, modification limitée, tests et PR sans toucher à main ;
8. revue indépendante du diff et des résultats de tests ;
9. journal complet des actions et approbations ;
10. démonstration qu'un agent non autorisé ne peut ni lire les secrets ni écrire en production ;
11. budgets/quotas appliqués, arrêt sur dépassement et absence de facturation non approuvée ;
12. interface OWNER reliée à de vraies fonctions de gestion ;
13. fonctionnement dégradé documenté en cas de panne d'un modèle, d'un connecteur ou d'un fournisseur ;
14. aucun résultat annoncé comme validé sans preuve consultable.

### 22.10 État et ordre de réalisation

Ce besoin est une exigence cible nouvelle ; il ne signifie pas que tous les agents, connecteurs ou droits sont déjà actifs. L'orchestration documentaire et les tâches GitHub existantes constituent le point de départ, pas une preuve d'autonomie complète.

Ordre de livraison :
- **IA-P0** : inventaire des outils réellement disponibles, modèle de permissions, registre des agents, journal d'audit et protection des secrets ;
- **IA-P1** : indexation complète du dépôt et des documents, graphe de dépendances, orchestrateur et file de tâches ;
- **IA-P2** : sandbox de code, exécution tests, branches/PR, revue indépendante et reprise des tâches ;
- **IA-P3** : connecteurs Supabase/Cloudflare/Google Cloud en lecture seule, puis actions contrôlées par approbation ;
- **IA-P4** : interface OWNER interactive, budgets, observabilité et évaluation continue ;
- **IA-P5** : automatisation progressive des tâches répétitives après preuves de sécurité et de fiabilité.

Tant que les critères d'acceptation ne sont pas démontrés, l'environnement doit afficher clairement « en construction » ou « partiellement opérationnel ».
