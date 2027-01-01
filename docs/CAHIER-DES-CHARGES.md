# CASH ZONE — Cahier des charges fonctionnel et technique consolidé

**Version : 1.1 — 7 décembre 2026**  
**Dépôt :** `lekmask/Cash-zone`  
**Branche de référence :** `main`  
**Branche de proposition documentaire :** `docs/final-cahier-des-charges-2026-12-07`  
**Statut :** cahier des charges consolidé, soumis à revue. Il ne vaut ni recette technique, ni autorisation réglementaire, ni ordre de déploiement.

## 0. Hiérarchie des décisions et périmètre faisant foi

Ce document consolide le cahier des charges initial avec les décisions approuvées le 5 décembre 2026. En cas de contradiction, appliquer dans cet ordre :
1. `docs/DECISIONS-PERIMETRE-2026-12-05.md` — source de vérité fonctionnelle ;
2. `docs/PERIMETRE-VALIDÉ-2026-12-05.md` — audit de dépendances et préservation des données ;
3. le présent cahier des charges ;
4. les anciens documents et feuilles de route, à corriger lorsqu'ils contredisent les décisions ci-dessus.

Une fonction « présente dans le code », « migrée », « déployée » ou « active » n'est pas considérée comme opérationnelle sans preuve d'un parcours complet réussi. Les statuts doivent distinguer : **documenté**, **présent dans le dépôt**, **CI validée**, **configuré**, **déployé**, **testé de bout en bout**, **validé en production**.

## 1. Vision et objectifs

CASH ZONE est une plateforme de récompenses et de jeux gratuits dont l'interface principale est une **Telegram Mini App** accessible via le bot cible `@Czfr65bot`. L'interface web React/Vite reste nécessaire à la Mini App et doit être responsive sur iPhone, Android et ordinateur. Une application web autonome indépendante de Telegram est gelée et ne fait pas partie de la livraison actuelle.

Objectifs :
- protéger les comptes, identités, soldes, transactions, paramètres, historiques et secrets existants ;
- offrir une expérience mobile stable, rapide, accessible et sans écran noir silencieux ;
- permettre les missions, vidéos autorisées, roue, parrainage et portefeuilles de points ;
- donner au propriétaire un panel OWNER et une organisation d'agents IA gouvernés ;
- assurer des opérations atomiques, idempotentes, auditées et réconciliables ;
- ne jamais présenter une simulation, un point fictif, une intégration de démonstration ou un paiement en attente comme un paiement réel ;
- respecter les quotas gratuits et le budget autorisé.

**Budget :** aucun coût supplémentaire n'est autorisé par le périmètre du 5 décembre 2026 (budget additionnel cible : **0 €**). Tout service payant, essai payant, facturation à l'usage, dépassement de quota ou engagement fournisseur exige une décision OWNER explicite préalable et un coût exact communiqué.

## 2. Périmètre produit

### 2.1 À conserver et développer

1. Telegram Mini App et bot `@Czfr65bot`.
2. Profils utilisateurs et authentification sécurisée.
3. Missions rémunérées, avec preuve/validation vérifiable et crédit serveur.
4. Vidéos et publicités ; récompense uniquement après confirmation fiable d'un partenaire autorisé.
5. Portefeuilles distincts FREE, POKER et REWARD, avec grand livre traçable.
6. Roue de la fortune, tirage et crédit côté serveur, configuration OWNER.
7. Parrainage et commissions sur événements de revenus éligibles vérifiés.
8. Bonus OWNER de 30 % sur les revenus bruts éligibles réellement encaissés et rapprochés.
9. Retraits, avec statuts réels, contrôles et preuve de paiement ; aucune simulation.
10. Poker gratuit multijoueur, avec jetons fictifs séparés et non retirables.
11. Poker en argent réel comme objectif conditionnel, désactivé tant que toutes les validations légales, territoriales, fournisseur, KYC/AML, jeu responsable et paiement ne sont pas établies.
12. Autres jeux de casino comme objectif conditionnel, chacun soumis à sa propre validation juridique et fournisseur.
13. Panel OWNER complet, permissions côté serveur et journal d'audit.
14. Contremaître et agents IA privés OWNER, avec permissions, quotas, tâches, verrous, journaux et validation humaine pour les actions sensibles.
15. Blomp multi-comptes pour stockage de fichiers uniquement, après validation technique, sécurité, quotas, coût nul et restauration.
16. Partenaires publicitaires et revenus PPC après approbation, contrat, postback signé, anti-fraude et rapprochement.
17. Liaison indépendante avec CENTRAL BLUMP par API/Edge Function explicitement autorisée ; séparation des identités, dépôts, rôles, secrets et données.

### 2.2 Exclus du produit cible

- Applications natives iOS/Android, binaires et publications App Store/Google Play.
- Deux catalogues de cartes cadeaux, commandes cadeaux et parcours de délivrance.

La compatibilité mobile de la Mini App reste obligatoire. Les composants et données cadeaux historiques ne doivent pas être supprimés automatiquement : les tables, migrations, fonctions, références et historiques restent préservés jusqu'à audit complet des dépendances et autorisation distincte.

### 2.3 En attente / gelé — ne pas exposer aux utilisateurs

- Application Web autonome indépendante de Telegram.
- Pronostics IA côté utilisateur.
- Assistant IA destiné aux comptes USER.

Les artefacts et fonctions existants peuvent être conservés en mode dormant. Ce gel ne désactive pas le Contremaître, les agents spécialisés ni les outils IA privés strictement réservés à OWNER.

## 3. Identité visuelle et expérience utilisateur

- Direction artistique premium : noir profond, vert néon, or métallique et blanc ; identité lion.
- Animations fluides et mesurées, icônes cohérentes, contrastes accessibles.
- Navigation principale : Accueil, Missions, Vidéos, Casino/Jeux, Parrainage, Portefeuille, Profil.
- Espace OWNER distinct, avec vues métier, centre de contrôle, alertes et audit.
- Interface tactile optimisée iPhone, puis Android et desktop via le rendu web de la Mini App.
- États obligatoires : chargement, vide, erreur explicite, hors ligne et reprise réseau.
- Aucun écran noir silencieux ; erreur exploitable et mécanisme de reprise.
- Les fonctionnalités gelées ou non configurées doivent être masquées ou indiquées clairement comme indisponibles.

## 4. Comptes, authentification et autorisations

- Inscription/connexion e-mail, confirmation, récupération, renouvellement de session et déconnexion.
- Liaison Telegram vérifiée côté serveur : signature cryptographique d'`initData`, date, expiration, anti-rejeu et association explicite.
- Google/Apple uniquement si fournisseurs et URL de retour sont réellement configurés.
- Profil : identifiant interne, pseudonyme, avatar, e-mail et paramètres autorisés.
- Contrôles antifraude et multi-comptes proportionnés, avec procédure de recours.
- Compte OWNER canonique désigné : `krs93bangbang@gmail.com`. Le rôle doit être vérifié dans le projet Supabase réellement relié à l'environnement testé.
- Rôle OWNER, MFA/AAL2 et autorisations contrôlés côté serveur ; jamais sur une simple adresse ou variable du navigateur.
- Les comptes ordinaires ne peuvent ni s'attribuer un rôle privilégié ni consulter les données d'un autre utilisateur.

**Recette :** inscription, confirmation, connexion, actualisation, session persistante, déconnexion, récupération, liaison Telegram, séparation de deux utilisateurs et refus des accès non autorisés.

## 5. Portefeuilles, points et comptabilité

Trois portefeuilles distincts :
- **FREE** : points gratuits attribués par les mécanismes autorisés.
- **POKER** : jetons fictifs du mode gratuit tant que le mode réel n'est pas autorisé.
- **REWARD** : points de récompense internes, selon les règles activées.

Décision enregistrée : facteur FREE/POKER = **2:1**. Le sens exact, les unités, les limites et les frais éventuels doivent être définis dans les paramètres OWNER avant activation. Cette règle ne constitue jamais une conversion automatique en argent.

Exigences :
- grand livre append-only ; corrections par écritures compensatoires motivées ;
- identifiant unique, origine, type, montant, date, statut, référence et auteur système sur chaque mouvement ;
- transactions atomiques et idempotentes, protection contre double clic, rejeu et concurrence ;
- contrôles de solde, limites, précision et validation côté serveur ;
- aucun solde modifiable directement depuis le navigateur ;
- séparation absolue entre points gratuits, jetons fictifs et argent réel ;
- rapprochement régulier des soldes et du ledger.

## 6. Missions, vidéos et publicité

### Missions
- Catalogue OWNER : titre, description, instructions, type, récompense, période, limites, conditions et statut.
- Soumission de preuve lorsque nécessaire.
- États : disponible, commencée, en attente, approuvée, refusée, expirée.
- Validation serveur automatique uniquement si une preuve fiable existe ; sinon validation OWNER.
- Crédit unique, motif de décision, historique et protections antifraude.
- Aucune mission rémunérée avant validation de son budget, ses conditions et sa méthode de preuve.

### Vidéos et publicité
- Distinguer contenu éditorial gratuit, vidéo partenaire et publicité rémunérée.
- Le simple lancement ou visionnage d'une vidéo ne déclenche pas de récompense sans mécanisme partenaire autorisé.
- Postback serveur signé, horodaté, unique, idempotent et rapproché.
- Plafonds, détection de fraude, journalisation et blocage en cas d'événement invalide.
- Régies envisagées antérieurement non considérées actives sans compte approuvé, contrat et test complet.

## 7. Roue de la fortune

- Roue configurable par OWNER ; cadence et conditions définies par configuration.
- Probabilités totalisant exactement 100 %, versionnées et journalisées.
- Tirage sécurisé exclusivement côté serveur.
- Crédit FREE atomique, historique consultable, anti-rejeu et protection contre appels simultanés / changement d'heure.
- Aucun résultat ni récompense annoncés si configuration ou budget invalide.
- Aucun gain monétaire implicite.

## 8. Parrainage et commissions

- Code/lien unique ; attribution au moment de l'inscription, non rétroactive.
- Prévention auto-parrainage, comptes multiples et abus.
- Commission fondée uniquement sur des revenus réellement générés par le filleul, vérifiés, attribués, encaissés et non annulés.
- Taux, base comptable, taxes, remboursements, frais, plafonds, périodes et litiges à définir avant activation.
- Calcul idempotent et journal consultable.

Le taux exact de commission de parrainage reste à décider : aucun taux ne doit être inventé.

## 9. Bonus OWNER et panel de contrôle

Règle enregistrée : **30 % des revenus bruts éligibles**, calculés uniquement sur les revenus réellement encaissés et rapprochés. Avant activation, OWNER doit approuver la définition comptable du brut, les sources éligibles, le traitement des taxes, remboursements, frais partenaires, chargebacks, périodicité et corrections.

Panel OWNER :
- synthèse des revenus encaissés, utilisateurs, missions, vidéos, parrainages, portefeuilles et retraits ;
- configuration des campagnes, récompenses, probabilités, limites et paramètres ;
- gestion des utilisateurs avec permissions minimales et actions auditées ;
- revue des demandes de retrait, distincte du paiement effectif ;
- gestion des agents, assistants, tâches, permissions, quotas, mémoire et journaux ;
- gestion des intégrations, santé, coûts et quotas ;
- sauvegardes, restauration, alertes, audit et prévisualisation des changements ;
- confirmation renforcée pour les opérations sensibles ;
- protection contre rétrogradation ou suspension OWNER par un administrateur ordinaire.

Aucune modification de solde ou de rôle ne doit être effectuée directement par l'IA : utiliser des fonctions métier serveur contrôlées et auditées.

## 10. Retraits et paiements

- Demande de retrait, montant, destination, statut et historique.
- Statuts : demandé, contrôles, accepté, refusé, paiement en cours, payé, échoué/annulé.
- Contrôle du solde disponible, limites, anti-double demande et conformité.
- Approbation OWNER distincte de l'exécution effective du paiement.
- Référence prestataire et preuve de transfert nécessaires pour le statut payé.
- Rapprochement, litige et correction traçables.

La décision antérieure « les deux » pour les modes de retrait est conservée, mais les deux moyens précis, seuils, frais et délais ne sont pas encore verrouillés. Aucun paiement réel ne doit être simulé. Activation conditionnée au prestataire, contrat, conformité, KYC/AML si applicable et tests.

## 11. Jeux et poker

### Poker gratuit
- Texas Hold'em multijoueur, tables publiques/privées, invitations, temps réel, historique, classements et statistiques.
- Jetons fictifs dédiés, sans valeur monétaire, non convertibles et non retirables.
- Contrôles serveur contre collusion, triche, rejeu et incohérences d'état.

### Poker réel et autres jeux de casino
- Désactivés par défaut.
- Aucun lancement sans avis juridique spécialisé, opérateur/fournisseur autorisé, validation par territoire, géoblocage, KYC/AML, protection des mineurs, jeu responsable, auto-exclusion, limites et paiements conformes.
- Le poker et les autres jeux de casino font l'objet de validations distinctes ; ne pas assimiler une démo ou un adaptateur à un fournisseur agréé.

## 12. Contremaître, agents IA et mémoire

- Le Contremaître répartit et supervise les tâches entre agents spécialistes selon leurs compétences et permissions.
- Chaque agent possède identité, mission, périmètre, outils, permissions, quotas, mémoire et journal.
- Les assistants héritent uniquement des permissions explicitement accordées.
- Coordination, audits croisés, détection de régression, priorités, verrous, reprises et rapports.
- Propositions automatiques possibles ; aucune modification sensible de production autonome.
- Toute action sur comptes, rôles, soldes, retraits, secrets, données ou déploiement exige le contrôle et l'approbation adaptés.
- Ne pas prétendre qu'un agent travaille en arrière-plan si son worker et son ordonnanceur ne sont pas prouvés actifs.
- Mémoire privée OWNER et mémoire agent cloisonnées ; conservation, export et suppression documentés.
- Blomp est un stockage de fichiers, jamais le moteur IA ni la base transactionnelle.
- Multi-comptes Blomp uniquement après validation S3, chiffrement, quotas, droits, coûts nuls et restauration ; aucun secret dans le navigateur.

## 13. Liaison CENTRAL BLUMP

- CASH ZONE et CENTRAL BLUMP restent deux projets indépendants avec dépôts, backends, identités, rôles, secrets et données séparés.
- Liaison uniquement via interfaces/API Supabase explicitement autorisées.
- Authentification, autorisation minimale, validation des données, journalisation et révocation obligatoires.
- Aucun accès direct aux tables internes de l'autre projet, aucun partage de clé privilégiée, session ou compte implicite.
- Tests contractuels et d'isolation avant toute activation.

## 14. Architecture, données et sécurité

- Frontend React + Vite pour la Telegram Mini App.
- GitHub `lekmask/Cash-zone` : code, migrations, documentation et tests.
- Supabase existant : Auth, PostgreSQL, fonctions métier, RLS, ledger, permissions et Edge Functions.
- Cloudflare Worker/Assets : rôle d'hébergement à confirmer avant toute bascule ; préserver l'existant.
- GitHub Pages/Vercel : environnements ou secours à clarifier ; un seul domaine canonique de production.
- Blomp : stockage objet uniquement, après recette.

Exigences de sécurité :
- RLS sur toutes les tables exposées ; tests multi-utilisateurs.
- Audit individuel de chaque fonction `SECURITY DEFINER`, `search_path`, grants et droits d'exécution.
- Secrets uniquement côté serveur/coffre sécurisé ; aucun secret dans Git, logs, bundle client ou variables `VITE_*`.
- validation serveur, limitation de débit, idempotence, anti-rejeu et journal d'audit.
- migrations ordonnées, réconciliées entre dépôt et historique distant ; aucune migration destructive sans plan de restauration.
- sauvegarde chiffrée et restauration effectivement testée.
- minimisation, rétention, export et suppression des données selon RGPD ; politique de confidentialité et conditions d'utilisation.
- aucune donnée personnelle ou financière superflue dans les journaux.

## 15. Déploiement, coûts et exploitation

- Pull requests et prévisualisations avant fusion.
- Vérifier le commit exact réellement déployé.
- Tests obligatoires avant production ; environnements et variables séparés.
- URLs de redirection Auth explicitement autorisées pour chaque environnement.
- Production protégée, rollback documenté et vérifié.
- Aucun déploiement automatique non testé.
- Quotas et coûts suivis ; arrêt sûr à l'approche des limites gratuites.
- Aucun nouveau projet Supabase, service payant ou abonnement pour contourner un problème sans accord OWNER explicite.
- Ne pas confondre HTTP 200, build réussi ou statut READY avec recette fonctionnelle.

## 16. Tests et critères d'acceptation

La réactivation générale exige des preuves datées pour :
1. installation reproductible, build propre et contrôles statiques ;
2. tests unitaires, intégration et non-régression ;
3. Telegram Mini App réellement lancée depuis le bot ;
4. inscription, confirmation, connexion, session, récupération et déconnexion ;
5. connexion OWNER, MFA/AAL2 et refus d'accès USER ;
6. isolation de deux comptes et tests RLS ;
7. missions : soumission, décision, crédit unique ;
8. vidéos : callback partenaire vérifié ou module clairement désactivé ;
9. roue : configuration, tirage serveur et crédit unique ;
10. parrainage : attribution et commission calculées une seule fois ;
11. wallets : opérations atomiques, ledger et rapprochement ;
12. retraits : contrôles, statuts et preuve de paiement, sans paiement simulé ;
13. poker gratuit : cohérence multijoueur et séparation des jetons ;
14. poker réel / jeux : verrouillés tant que les validations ne sont pas obtenues ;
15. agents OWNER : permissions, MFA, worker, scheduler, tâches, journal et confirmations ;
16. Blomp : stockage aller-retour, intégrité, quotas, suppression récupérable et restauration ;
17. liaison CENTRAL BLUMP : authentification, autorisation et isolation ;
18. absence de secrets dans le dépôt et le bundle ;
19. tests iPhone et Android réels dans Telegram ;
20. sauvegarde restaurée en environnement isolé ;
21. Preview du commit attendu et tests de fumée ;
22. production seulement après approbation de recette OWNER.

## 17. État de réalisation et registre des tâches — relevé documentaire du 7 décembre 2026

Les statuts ci-dessous sont basés sur les documents et PR consultés ; ils ne remplacent pas une nouvelle lecture des environnements au moment de la livraison.

### Socle et documentation
- Cahier des charges initial et addendum de périmètre : documentés ; le présent document consolide les contradictions.
- Carte projet et audit technique : présents dans le dépôt.
- Registre de 100 tâches P0 à P3 : proposé dans la PR #360, encore en brouillon au relevé consulté.
- Contrat du centre de commande : PR documentaire #362 à utiliser comme référence ; PR #361 a été fermée comme doublon.
- Roue et documentation antérieure : annoncées fusionnées dans les relevés précédents ; refaire la vérification du commit de production avant de conclure à la livraison.

### Sécurité et données
- PR #358 : idempotence retraits/achats et durcissement de validations ; CI rapportée réussie (16 fichiers pgTAP, 184 assertions) sur le HEAD décrit dans la PR ; PR encore ouverte/brouillon au dernier relevé.
- PR #359 : garde UI contre doubles soumissions, dépend de #358 ; ouverte/brouillon.
- PR #346 : rapprochement migrations locales/distantes ; documente 62 versions dans l'historique Supabase, 59 dans le snapshot et 3 versions distantes absentes du snapshot ; 11 migrations locales non appariées à analyser. PR ouverte/brouillon.
- PR #331 : gel de la structure canonique d'orchestration et vérifications de permissions ; dossier en brouillon. Les migrations de production qu'elle décrit sont indiquées comme déjà appliquées ; ne pas les rejouer.
- PR #342 : contrôles scheduler et identifiants de rejeu ; dépendances et ledger scheduler distant encore bloquants ; ouverte/brouillon.
- 16 tables RLS sans politiques et 32 fonctions `SECURITY DEFINER` ont été signalées dans un audit antérieur comme nécessitant une revue individuelle ; ne pas considérer ce chantier clos sans rapport de contrôle à jour.

### Mobile, Telegram et publication
- PR #363 : tests automatisés MOB-003/004/005 et workflow CI ; Run 47612783085 rapporté SUCCESS.
- Tests physiques iPhone SE et iPhone 13 : non vérifiés au relevé de la PR #363.
- Auth staging : aucun environnement isolé créé ; plan Free Supabase et quotas empêchent de présumer qu'un staging hébergé est disponible gratuitement.
- Bot, URL BotFather, initData et lancement réel Telegram : à valider de bout en bout.
- Domaine canonique, commit de production, déploiement Cloudflare/Vercel et rollback : à confirmer par preuve de déploiement et test réel.

### Blomp et agents
- PR #354 : leases distribués et tombstones Blomp ; CI/concurrence multi-transaction et opérations S3 réelles encore à valider ; PR ouverte/brouillon et dépendante de #353.
- Le stockage Blomp ne doit pas être déclaré connecté tant qu'un test réel PUT/GET/DELETE/restauration autorisé n'a pas été effectué.
- Le registre IA contient des entrées et permissions, mais leur nombre ne prouve pas que tous les agents sont actifs.
- Le scheduler doit rester bloqué tant que ses dépendances et validations ne sont pas établies.

### Modules commerciaux et réglementés
- Missions, roue, wallets et parrainage : structures et code présents selon les audits ; recette de bout en bout à fournir.
- Vidéos rémunérées/PPC : partenaire, contrat, postback et rapprochement à confirmer ; sinon désactivés.
- Retraits : module à tester ; aucun paiement réel à annoncer sans prestataire et preuve.
- Poker gratuit : à recetter ; mode argent réel verrouillé.
- Cartes cadeaux : hors périmètre utilisateur ; préserver les tables, fonctions, migrations et historiques pendant le retrait réversible des interfaces.
- Pronostics IA et assistant USER : gelés, non exposés.
- Poker réel et autres jeux : non activés.

## 18. Décisions restant à verrouiller avant activation métier

1. Sens exact et unités du ratio FREE/POKER 2:1.
2. Taux de parrainage et base de calcul.
3. Définition comptable détaillée des revenus bruts éligibles au bonus OWNER 30 %.
4. Les deux moyens de retrait retenus, seuils, frais, délais et prestataire.
5. Cadence et règles d'affichage de la roue.
6. Contrat et partenaire vidéo/publicité.
7. Cadre juridique, opérateur et territoires du poker réel et de chaque autre jeu.
8. Politique de rétention, export et suppression de la mémoire IA.
9. Rôle exact de chaque environnement de publication et domaine canonique.
10. Budget : toute dépense supplémentaire doit faire l'objet d'une autorisation explicite préalable ; cible actuelle 0 €.

## 19. Règles de changement et définition du « terminé »

- Toute modification commence par un audit des dépendances et un diff relu.
- Préserver comptes, profils, soldes, wallets, transactions, rôles, permissions, paramètres, tâches, journaux, fichiers et historiques.
- Aucun `DROP`, `TRUNCATE`, purge, reset, changement de rôle, ajustement de solde, création de compte fournisseur ou migration de production sans autorisation explicite distincte.
- Toute suppression d'interface doit être réversible et ne pas supprimer les données ou migrations historiques.
- Toute opération sensible doit être atomique, idempotente, journalisée et réconciliable.
- Les tâches sont réparties et supervisées par le Contremaître ; les spécialistes rendent leurs preuves et le Contremaître consolide.
- Une tâche n'est « terminée » que si le résultat est vérifiable : commit/PR fusionnée si nécessaire, CI réussie, configuration prouvée, test de bout en bout réussi et, pour la production, preuve du commit déployé et recette OWNER.
- Aucun déploiement, merge, paiement, migration ou suppression n'est implicitement autorisé par ce document.

**Définition de livraison :** CASH ZONE est déclaré prêt uniquement lorsque l'OWNER peut se connecter, que Telegram Mini App fonctionne sur appareil réel, que les parcours autorisés passent les tests, que les données et permissions sont cohérentes, que les sauvegardes sont restaurables et que les modules indisponibles restent verrouillés et clairement signalés.

---

**Documents de référence :**
- [Décisions de périmètre du 5 décembre 2026](./DECISIONS-PERIMETRE-2026-12-05.md)
- [Périmètre validé et audit préalable des retraits](./PERIMETRE-VALIDÉ-2026-12-05.md)
- [Carte du projet](./PROJECT-MAP.md)
- [Cahier des charges CLOUD V2 — référence technique historique à aligner](./CAHIER-DES-CHARGES-CLOUD-V2.md)
