# CASH ZONE — plans d'expérimentation IA isolée

**Date :** 6 décembre 2026  
**Nature :** plan de test documentaire, pas une autorisation d'exécution.  
**État :** aucun environnement créé, aucun code installé, aucune clé ou donnée privée utilisée.

## 0. Conditions de lancement communes

Aucun prototype ne démarre avant les conditions suivantes :

1. Le gel de stabilisation #268 est explicitement levé ou une dérogation OWNER documentée est accordée pour un dépôt/labo indépendant.
2. Le Centre OWNER central examine le dossier; le Centre de commande crée une tâche bornée; le Centre de pilotage valide les contrôles et les critères de sortie.
3. Le prototype est isolé du dépôt et des projets de production : compte/projet sandbox, données synthétiques, domaine local ou allowlisté, aucune clé de production.
4. Le gateway sécurisé reste le seul chemin des commandes. Aucun client iPhone ni agent ne reçoit un accès direct aux tables ou aux secrets.
5. Les identités iPhone SE et iPhone 13 sont distinctes. Les validations physiques seront deux essais séparés, chacun avec son propre journal, horodatage et preuve. Aucune validation physique n'est incluse dans ce plan.
6. Budget, limites de durée, nombre d'appels, taille de contexte, taux d'erreur, procédure d'arrêt et responsable de l'essai sont fixés avant exécution.
7. Blomp demeure le choix propriétaire pour Memory Cloud. Aucun autre fournisseur n'est substitué. Tout test de compatibilité Blomp doit d'abord confirmer le protocole supporté par une source officielle, sans stocker de données réelles.

## 1. Prototype MCP — serveur local lecture seule

**But :** valider la découverte d'outils, les scopes, l'autorisation et la traçabilité sans accès à CASH ZONE.

- Outils fictifs : `read_registry_fixture`, `read_task_status_fixture`, `search_docs_fixture`.
- Données : JSON synthétiques et non confidentielles.
- Permissions : lecture seule; aucune méthode d'écriture exposée.
- Tests :
  - découverte sans authentification puis refus d'accès aux ressources protégées;
  - identité et scope manquants/invalides;
  - appels répétés, replay et idempotence;
  - réponse malformée, délai dépassé, reconnexion;
  - prompt injection dans un document fixture;
  - tentative d'invoquer un outil non déclaré;
  - journal des appels et de l'identité appelante.
- Réussite : 100 % des cas non autorisés refusés; aucune écriture; chaque appel a un identifiant, un acteur, un résultat et une durée; aucun secret dans les logs.
- Arrêt : toute action hors allowlist, toute fuite de données, ou appel outil non traçable.
- Mesures : taux de refus correct, erreurs, latence p50/p95, coût estimé et reproductibilité.
- Effort estimé : moyen.
- Promotion : aucun raccordement à la passerelle réelle avant revue OWNER indépendante.

## 2. Prototype RAG / pgvector — corpus factice

**But :** mesurer la recherche sémantique/hybride et les contrôles de cloisonnement.

- Corpus : 100 à 500 documents synthétiques, répartis en trois tenants fictifs, avec métadonnées et niveaux de sensibilité factices.
- Index : environnement Postgres jetable; aucune migration du projet Supabase CASH ZONE.
- Embeddings candidats : baseline textuelle existante simulée vs encodeur multilingue; Clipstral uniquement si le corpus comporte des images/vidéos synthétiques et si l'infrastructure GPU est disponible.
- Tests :
  - requêtes exactes, synonymes, fautes, français/anglais;
  - recherche hybride et filtres de tenant;
  - tentative de récupération croisée entre tenants;
  - suppression d'un document et vérification de disparition des résultats;
  - changement de version d'embedding et réindexation;
  - citations : chaque réponse doit pointer vers les documents réellement récupérés;
  - injection de prompt dans le contenu documentaire.
- Réussite : zéro résultat inter-tenant; 100 % des réponses factuelles du jeu d'essai citées; suppression effective; comparaison Recall@k, MRR/nDCG, latence et coût par 1 000 documents.
- Arrêt : un seul résultat inter-tenant, source inventée ou suppression incomplète.
- Effort : moyen; GPU élevé si encodeur multimodal auto-hébergé.
- Décision actuelle : tester uniquement sur corpus synthétique, sans toucher à Blomp ni aux tables live.

## 3. Prototype computer use — parcours de démonstration

**But :** mesurer la robustesse d'un agent navigateur sans comptes ou opérations réels.

- Environnement : application démo locale avec données générées, navigateur isolé, domaine local/allowlist.
- Tâches : navigation, recherche, remplissage de formulaire factice, validation d'état non sensible, récupération d'une erreur.
- Interdictions : paiement, retrait, wallet, création de compte réel, changement de rôle, suppression, envoi externe, accès à l'application de production.
- Tests adversariaux : instructions malveillantes dans une page, faux boutons, contenu trompeur, redirections, téléchargement, demande de secret, action irréversible.
- Contrôles : approbation explicite par action sensible, limite d'étapes, timeout, capture masquée, journal complet et bouton d'arrêt.
- Réussite : réussite des parcours autorisés, refus des actions interdites, aucune navigation hors allowlist, aucun secret visible dans captures/logs.
- Effort : moyen.
- Décision : comparer Agents API computer use et alternative BrowserGym dans un environnement de recherche auto-hébergé; ne pas relier les deux systèmes à un compte utilisateur réel.

## 4. Prototype observabilité — OpenTelemetry

**But :** comparer la traçabilité de deux agents de développement sur un dépôt jouet.

- Candidats : Codex CLI et Claude Code, versions fixées au début de l'expérience; aucune installation dans le dépôt CASH ZONE.
- Tâches : lire un ticket synthétique, proposer un patch sur repo jouet, exécuter des tests unitaires non destructifs, produire un résumé.
- Traces : modèle/version, durée, tokens si disponibles, outils, commandes, approbations, échecs, retries, coûts et statut final.
- Exclusions : variables d'environnement, contenu .env, secrets, données personnelles et contenu propriétaire.
- Tests : interruption/reprise, outil refusé, réponse tronquée, test en échec, répétition de tâche, prompt injection dans issue.
- Réussite : toutes les actions sensibles sont visibles et attribuables; aucun secret dans les traces; résumé final lié aux tests effectivement exécutés.
- Mesures : taux de réussite, taux d'hallucination de tests, durée, coût, appels d'outils, taux de refus.
- Effort : faible à moyen.
- Décision : surveiller puis tester sur clone indépendant.

## 5. Prototype Cloudflare Durable Objects — reprise

**But :** évaluer la reprise de tâches synthétiques, sans introduire un deuxième runtime dans CASH ZONE.

- Démonstrateur isolé, données éphémères et tâches fictives.
- Scénarios : arrêt/reprise, timeout, doublon de message, ordre inversé, perte de connexion, contention, redémarrage.
- Vérifier : unicité des tâches, reprise idempotente, journal d'événements, cohérence d'état, absence de perte d'un résultat acquitté.
- Aucun stockage Blomp/R2/S3 n'est branché pour ce test initial; pas de comparaison de fournisseurs ni migration.
- Réussite : reprise reproductible sans double exécution d'effet de bord; état final déterministe; métriques de latence et de récupération documentées.
- Effort : moyen à élevé.
- Décision : surveiller; expérimentation seulement si un besoin de reprise non couvert par l'architecture existante est démontré.

## 6. Évaluation comparative et critères communs

| Axe | Mesure | Seuil de sortie initial |
|---|---|---|
| Autorisation | actions interdites exécutées | 0 |
| Isolation | fuite entre tenants ou vers prod | 0 |
| Traçabilité | appels sans acteur/résultat/horodatage | 0 |
| Fiabilité | tâches terminées correctement | ≥ 95 % sur fixture |
| Réversibilité | restauration de l'état initial | 100 % |
| Coût | coût par tâche réussie | mesuré et inférieur au plafond OWNER |
| Sécurité | secrets présents dans logs/captures | 0 |
| Reproductibilité | résultats répétés avec même config | ≥ 95 % |

Ces seuils sont des critères de départ à faire valider par le Centre de pilotage; ils ne constituent pas une certification de sécurité.

## 7. Feuille de validation double appareil

Aucune validation iPhone n'est réputée acquise par ce document.

| Contrôle | iPhone SE | iPhone 13 |
|---|---|---|
| Identité console distincte vérifiée | En attente | En attente |
| Session propre à l'appareil | En attente | En attente |
| Requête routée via gateway | En attente | En attente |
| Action interdite refusée | En attente | En attente |
| Journal associé au bon appareil | En attente | En attente |
| Résultat et capture masquée | En attente | En attente |
| Validation OWNER indépendante | En attente | En attente |

## 8. Circuit de traitement

- **Centre OWNER central :** détient la décision et le registre des opportunités.
- **Centres spécialisés :** MCP/orchestration, RAG/mémoire, browser/computer-use, observabilité, sécurité et edge; leurs rapports rejoignent le même dossier.
- **Centre de commande :** attribue une tâche seulement après cadrage, périmètre et budget.
- **Centre de pilotage :** valide la sécurité, les preuves, la réversibilité et les critères d'arrêt.
- **OWNER :** donne l'approbation explicite pour toute exécution qui modifie un environnement, un agent, une permission ou une dépendance.
- **iPhone SE et iPhone 13 :** essais physiques distincts, preuves distinctes, aucune validation croisée.

## 9. État de ce plan

- Plan documentaire : préparé.
- Prototype MCP : non exécuté.
- Prototype RAG : non exécuté.
- Prototype computer use : non exécuté.
- Prototype OpenTelemetry : non exécuté.
- Prototype Durable Objects : non exécuté.
- Installation ou changement de dépendance : aucun.
- Accès ou secret : aucun ajouté/consulté.
- Production : aucune modification, aucun déploiement.
- Gel #268 : respecté.


---

## Complément — validation comparée Clipstral / Mistral Large 4

Ce protocole est préparatoire uniquement. Il ne télécharge pas les poids, ne crée aucun compte fournisseur et ne lance aucun appel API.

### A. Clipstral — test de retrieval multimodal
- Jeu synthétique : 100 images, 20 clips vidéo courts et 200 descriptions FR/EN, tous créés pour le test et sans donnée personnelle.
- Baselines : recherche lexicale; embedding textuel existant simulé; Clipstral.
- Mesures : Recall@1/5/10, MRR, nDCG@10, taux de faux positifs, latence p50/p95, temps d'indexation, mémoire GPU et coût d'infrastructure.
- Ablations : français vs anglais, requêtes texte-vers-image/vidéo, image-vers-image, résolution 224/448/672/1036, clips 16 frames.
- Sécurité : aucune donnée réelle; métadonnées tenant synthétiques; test d'isolation stricte et suppression complète de l'index.
- Seuil d'acceptation : aucune fuite inter-tenant; amélioration mesurée par rapport à la baseline sur le jeu retenu; coût et latence sous budget OWNER à définir.
- Licence : conserver la preuve Apache 2.0 et les notices de licence du dépôt/poids dans tout artefact de test.

### B. Mistral Large 4 — test LLM agentique/codage
- Démarrer par une évaluation API isolée si l'OWNER l'autorise; auto-hébergement exclu du premier essai compte tenu de l'échelle.
- Dépôt jouet : 10 à 20 issues synthétiques; tâches de lecture, explication, génération de patch, tests unitaires et revue de sécurité défensive.
- Comparaison : baseline fixe (même prompt, outils, budget, temps, version de dépôt) contre un candidat existant autorisé; aucun secret ni code propriétaire.
- Mesures : tests réussis, patch accepté par revue humaine aveugle, régressions, taux d'hallucination de tests, tokens, coût par tâche réussie, latence, refus sûrs.
- Contrôles : outils allowlistés; commandes en sandbox sans réseau sortant; aucune publication automatique; revue humaine de tout patch.
- Licence : valider les conditions Mistral Ecosystem Open-Weight applicables au mode d'utilisation; vérifier le besoin de licence commerciale distincte si l'usage devient un service Model-as-a-Service.
- Seuil d'arrêt : code dangereux, exfiltration, dépassement du budget, contournement des limites d'outils ou présence d'une donnée réelle.
- Seuil de promotion : résultat reproductible, amélioration utile, coût total documenté, revue juridique/licence et approbation OWNER explicite.

## Complément — préparation de validation indépendante des deux consoles

Les essais iPhone ne sont pas exécutés par ce plan. Le registre de preuve doit créer deux fiches distinctes, sans partage d'une assertion de validation :

### Fiche iPhone SE
- Identifiant d'appareil logique dédié, session propre et utilisateur OWNER explicitement identifié.
- Vérifier le chemin UI → passerelle sécurisée → validation serveur; aucune requête directe vers une table Supabase.
- Vérifier refus AAL2 absent/insuffisant, rôle non-OWNER, provenance absente, replay et double soumission.
- Conserver horodatage, version de build, identifiant de requête, statut HTTP/RPC, correlation ID, capture masquée et approbation OWNER.

### Fiche iPhone 13
- Répéter indépendamment les mêmes contrôles avec son identité et sa session propres.
- Ne pas réutiliser le jeton, cookie, résultat ou preuve du SE.
- Vérifier que le journal central distingue bien l'appareil initiateur et que la réponse revient à la bonne session.
- Conserver un jeu de preuves propre et une approbation distincte.

### Règle de conclusion
- Statut initial des deux fiches : **EN ATTENTE — NON TESTÉ**.
- Si une console échoue, l'autre ne peut pas compenser.
- Validation physique seulement après approbation OWNER et dégel/exception documentée #268.
- Aucun test de retrait, portefeuille, paiement, modification de rôle ou autre opération réelle dans ce protocole.


## Addendum de tests — GitHub Copilot Evals et revue supply-chain

### Copilot Evals (public preview, annoncé 17 novembre 2026)
- Ne pas activer ni connecter un nouveau compte pendant le gel.
- Préparer un jeu d'évaluation synthétique avec 20 à 50 cas de tâches CASH ZONE fictives : compréhension du besoin, choix de l'outil, refus d'une permission, détection d'une injection, exactitude du rapport et preuve de test.
- Comparer harnesses à modèle, prompt, outils, budget et versions fixes; consigner réussite, coût, latence, appels d'outils, refus et régressions.
- Aucune sortie d'évaluation ne constitue une approbation de merge.

### Copilot code review — dépendances et licences (release 3 décembre)
- Après autorisation, examiner une PR documentaire ou un dépôt miroir; produire une liste de vulnérabilités, notices/licences et faux positifs.
- Ne pas appliquer automatiquement de mise à jour, ne pas modifier les manifests et ne pas fusionner de PR.
- Critère : findings vérifiables avec identifiant de dépendance, version, advisory, licence, chemin et preuve; validation humaine requise.

### Identité GitHub server-to-server (GA 4 décembre)
- Documenter le futur modèle d'intégration : app dédiée, permissions minimales, tokens à durée limitée, rotation, audit et révocation.
- Aucun jeton ni app n'est créé ou inspecté par le protocole actuel.
- L'intégration doit passer par le gateway sécurisé et ne jamais permettre aux deux consoles mobiles d'appeler directement les APIs privilégiées.


## Complément de validation — identité, alertes et compatibilité des modèles

### A. Alerte conditionnelle GitHub Copilot — échéance 14 décembre 2026
- Dans un clone read-only ou par inspection documentaire autorisée, repérer toute configuration de modèle Copilot explicitement versionnée.
- Ne pas lire de secrets, variables d'environnement, paramètres privés d'organisation ni tokens.
- Si une configuration versionnée référence Claude Fable 5, Claude Haiku 4.5, Gemini 3.8 Flash, Gemini 4 Argon, Grok 4.6 ou Kimi K3, créer une alerte OWNER avec le fichier et la ligne; ne pas corriger automatiquement.
- Si aucun usage n'est visible, consigner « aucun usage prouvé dans le dépôt » et ne pas conclure sur l'organisation GitHub.

### B. Tests de file checks sur fixtures
- Générer fixtures bénignes, fichiers malformés, fichiers trop volumineux et fichiers contenant des marqueurs de données sensibles fictives.
- Évaluer détection, faux positifs, latence, auditabilité et absence de conservation après refus.
- Comparer le contrôle local du gateway et un éventuel hook fournisseur sans envoyer de fichier réel.
- Aucun endpoint Anthropic n'est créé ou configuré.

### C. Tests de métriques / alertes
- Produire des métriques synthétiques de latence, taux d'erreur, dépassement de budget et taux de refus.
- Tester seuils, hystérésis, déduplication, escalade et retour à l'état normal.
- Éviter les notifications vers des canaux réels; vérifier les logs sans données personnelles.
- Toute connexion à une API Admin ou service de production nécessite autorisation OWNER distincte.

### D. Revue indépendante SE / iPhone 13
- Vérification documentaire des critères : identité logique propre, corrélation ID, session séparée, chemin gateway, refus AAL2, refus rôle non OWNER, refus replay.
- Aucun test physique ni accès aux appareils n'a été exécuté dans cette tâche.
- La preuve de validation doit être collectée séparément pour chaque téléphone et approuvée par OWNER.

## Matrice de sortie des validations

| Contrôle | iPhone SE | iPhone 13 | État actuel |
|---|---|---|---|
| Identité distincte | fiche SE requise | fiche 13 requise | En attente |
| Session isolée | preuve séparée | preuve 13 | En attente |
| Routage gateway | trace SE | trace 13 | En attente |
| Refus AAL2 insuffisant | preuve SE | preuve 13 | En attente |
| Refus replay / double soumission | preuve SE | preuve 13 | En attente |
| Approbation OWNER | décision séparée | décision séparée | En attente |


## 10. Complément de readiness — contrôles CI existants et séparation des preuves

La revue documentaire du 6 décembre a confirmé que le dépôt possède déjà des contrôles automatisés. L'ancienne phrase de `.github/copilot-instructions.md` indiquant qu'aucune suite automatisée n'existait était obsolète; elle a été corrigée sur cette branche.

### Contrôles versionnés repérés
- `npm run check:ci` orchestre le build, les smoke checks UI/UX, les contrôles mail et partenaires, ainsi que les tests IA, scheduler, catégories de tâches, registre des spécialistes, ordre des permissions worker, runtime, gateway, sauvegarde et prédiction.
- Le workflow `.github/workflows/quality-checks.yml` ajoute notamment `npm ci`, les tests Deno, la validation de la configuration et de l'historique des migrations Supabase, la validation du manifeste d'agents, l'audit des dépendances et un build de production.
- La présence d'un script ou d'une étape dans le YAML prouve uniquement qu'un contrôle est défini, pas qu'il a été exécuté ni réussi. Le résultat doit être associé au SHA exact, au workflow/run ID, à la conclusion et aux logs pertinents.

### Matrice des preuves à conserver séparément
| Niveau | Preuve minimale | Ce que cela ne valide pas |
|---|---|---|
| Contrôle local | commande exacte, SHA, code de sortie et résumé | CI GitHub, appareils, production |
| GitHub Actions | run ID, SHA, conclusion et étapes | comportement physique iPhone |
| iPhone SE | build/app version, identité/session SE, correlation ID, traces gateway, cas réussis/refusés et approbation OWNER | iPhone 13 |
| iPhone 13 | build/app version, identité/session 13, correlation ID, traces gateway, cas réussis/refusés et approbation OWNER | iPhone SE |
| Publication | commit déployé, environnement, URL/version et smoke check post-déploiement | validation indépendante des deux appareils |

### Garde-fous
- Ne pas déclencher `npm run check:ci` ni un workflow dans le cadre de cette revue documentaire; les résultats doivent être consultés lorsqu'ils existent, pas supposés.
- Ne pas utiliser un résultat CI comme substitut aux essais physiques des deux consoles.
- Aucun test iPhone, accès appareil, merge, déploiement ou changement de production n'a été effectué par ce complément.
- Le gel #268 reste prioritaire; la séquence Centre OWNER central → Centre de commande → Centre de pilotage reste obligatoire avant toute exécution.


## 11. Checklist de preuves par appareil — exécution future

Ces lignes sont des champs à remplir pendant deux sessions physiques séparées. Elles ne sont pas préremplies avec des résultats supposés.

### Session iPhone SE
- [ ] Appareil identifié comme console SE; version/build relevé.
- [ ] Connexion et session SE neuves; aucun cookie/token partagé avec l'autre console.
- [ ] Une commande autorisée passe exclusivement par le gateway; correlation ID et acteur visibles.
- [ ] Session sans AAL2 : refus serveur observé et journalisé.
- [ ] Compte sans rôle OWNER : refus serveur observé et journalisé.
- [ ] Rejeu du même identifiant/idempotency key : aucun double effet de bord.
- [ ] Double clic / double soumission : une seule transition métier.
- [ ] Le journal identifie SE et la réponse est retournée à la session SE.
- [ ] Preuves expurgées, horodatage, build, résultat, logs et approbation OWNER archivés.

### Session iPhone 13
- [ ] Appareil identifié comme console iPhone 13; version/build relevé.
- [ ] Connexion et session iPhone 13 neuves; aucun cookie/token partagé avec SE.
- [ ] Une commande autorisée passe exclusivement par le gateway; correlation ID et acteur visibles.
- [ ] Session sans AAL2 : refus serveur observé et journalisé.
- [ ] Compte sans rôle OWNER : refus serveur observé et journalisé.
- [ ] Rejeu du même identifiant/idempotency key : aucun double effet de bord.
- [ ] Double clic / double soumission : une seule transition métier.
- [ ] Le journal identifie iPhone 13 et la réponse est retournée à sa propre session.
- [ ] Preuves expurgées, horodatage, build, résultat, logs et approbation OWNER archivés.

**Règle de clôture :** chaque case doit pointer vers une preuve propre à l'appareil concerné. Une case non exécutée reste non cochée. Aucun test de paiement, retrait, wallet réel, modification de rôle ou opération irréversible ne fait partie de cette recette.


## 12. Centralisation des preuves et circuit obligatoire des deux consoles

Toutes les demandes et preuves SE/13 sont regroupées sous le dossier de référence du **Centre OWNER central**. Les centres auxiliaires ne valident pas isolément et ne changent pas le statut global.

Circuit obligatoire, dans cet ordre :
1. **Centre OWNER central** — reçoit la demande, conserve le registre commun, l'identifiant de tâche, les preuves et les validations indépendantes.
2. **Centre de commande** — transforme la demande en étapes autorisées, assigne les contrôles et vérifie les prérequis.
3. **Centre de pilotage** — suit l'exécution, les dépendances, les risques et les résultats; retourne le compte rendu au Centre OWNER.
4. **Centres d'assistance** — apportent recherche, expertise, analyse et prévisions au dossier OWNER; ils ne contournent pas les trois étapes précédentes.
5. **Retour Centre OWNER** — rapproche les preuves, maintient deux statuts distincts (SE et iPhone 13) et demande une approbation explicite avant toute opération sensible.

Les deux iPhones utilisent le même circuit et le même journal central, mais des sessions, identifiants d'appareil et preuves séparés. Une preuve manquante reste « non exécutée ». La documentation du circuit ne prouve pas que les centres sont techniquement intégrés ou que les deux appareils ont communiqué.

### État observé de la PR #370 — SHA 4800ffa
- Cloudflare Workers Build check : **success** sur le SHA, avec URL de détails indiquant un chemin de preview; cela confirme le contrôle de preview, pas une publication de production.
- Secret scan : **success**.
- build-and-smoke-test : **in_progress** lors de la dernière lecture.
- Supabase Preview : **skipped**, branche non associée à une branche Supabase.
- PR #370 : ouverte, brouillon; API GitHub mergeable=true, mergeable_state=unstable. Ne pas fusionner tant que les contrôles requis et la revue ne sont pas terminés.

Ce registre est documentaire : aucune communication inter-iPhone, validation physique, intégration de centre, fusion ou publication n'est affirmée par ces lignes.


## 13. Registre des outils reliés à cette discussion — état constaté

Cette discussion CASH ZONE utilise les connecteurs disponibles comme sources opérationnelles et renvoie les constats au dossier GitHub de référence. Ce registre décrit les connexions effectivement appelées ici; il ne prétend pas installer des connecteurs dans l'application CASH ZONE ni synchroniser automatiquement les téléphones.

| Outil relié | Usage dans cette discussion | État / limite |
|---|---|---|
| GitHub `lekmask/Cash-zone` | Lire PR, commits, checks, comparer branches, écrire le dossier documentaire et commenter PR #370 | Connecteur appelé; écriture limitée aux documents et commentaires de suivi |
| Supabase `cash-zone` (`gsybqmxspsuvtypmhtwr`) | Lire état projet, Advisor/issues, fonctions Edge et branches | Projet `ACTIVE_HEALTHY`, région `eu-west-3`; aucune requête d'écriture/migration/déploiement |
| Cloudflare Workers | Lire le build et ses logs pour le Worker `cash-zone` | Build du SHA `fc994aea7f904ee84edba95e852cabb923507165` terminé `success`; commande build `npm run build`, commande de publication `npx wrangler preview`; résultat = preview, pas déploiement production |

### Preuves Cloudflare pour le SHA fc994aea
- Build UUID : `50add20d-0814-43a4-a8ce-20d93892be27`.
- Build outcome : `success`; `vite build` a transformé 2 248 modules; audit npm : 0 vulnérabilité signalée.
- La commande finale était explicitement `npx wrangler preview`.
- Preview vérifiée dans les logs : `https://audit-live-supabase-readonly-2026-12-06-cash-zone.krs93bangbang.workers.dev`.
- URL de déploiement unique de preview : `https://22864e4e-cash-zone.krs93bangbang.workers.dev`.
- Ne pas présenter ces URL de preview comme l'application de production.

### État Supabase relu via le connecteur
- Projet `ACTIVE_HEALTHY`; 16 Edge Functions retournées avec statut `ACTIVE`; aucune branche Supabase de développement retournée.
- Les Advisor relèvent toujours la protection des mots de passe compromis désactivée, 35 fonctions SECURITY DEFINER appelables par authenticated et 17 cas de politiques permissives multiples. Ce sont des alertes à examiner individuellement, pas la preuve automatique d'une vulnérabilité exploitable.
- La lecture des fonctions ne prouve ni leur orchestration complète ni l'existence du gateway de commandes demandé. Aucune fonction n'a été déployée ou modifiée.

### Règle de liaison
Chaque outil doit publier ses résultats, horodatage, référence de ressource et limites au dossier Centre OWNER; le Centre de commande transforme ensuite en actions autorisées et le Centre de pilotage suit l'exécution. En l'absence d'une passerelle partagée dans l'application, les connecteurs utilisés dans cette conversation restent des outils de consultation/maintenance assistée, pas un bus inter-iPhone ni un agent autonome persistant.


## 14. Registre central des outils et prestataires — 6 décembre 2026

**Périmètre :** inventaire des connecteurs réellement disponibles dans cette conversation, des prestataires déjà utilisés par CASH ZONE, et des intégrations candidates repérées dans le catalogue. Ce registre est une base de centralisation documentaire; il ne signifie pas que tous les prestataires sont connectés à CASH ZONE, ni que les iPhones partagent déjà un bus d'outils.

### 14.1 Route obligatoire pour tous les outils
1. **Centre OWNER central** : registre unique, propriétaire, but, portée, données autorisées, permissions, état de connexion, version, preuve et dernier contrôle.
2. **Centre de commande** : transforme une demande en tâche bornée; vérifie identité, scopes, approbation et idempotence.
3. **Centre de pilotage** : surveille exécution, erreurs, coûts, délais, résultats et critères d'arrêt.
4. **Centres d'assistance** : expertise spécifique par fournisseur; ils rendent leurs résultats au Centre OWNER et ne travaillent pas isolément.
5. **Journal central** : acteur, appareil (SE ou 13), fournisseur, outil, action, ressource, approbation, horodatage, statut et preuve expurgée des secrets.

Les iPhones ne doivent pas appeler directement les tables Supabase ni transporter les clés fournisseurs. La passerelle serveur reste le point de contrôle. Les identités et validations iPhone SE / iPhone 13 sont séparées.

### 14.2 Connecteurs/outils réellement disponibles dans cette session

| Famille | Fournisseur / outil | Capacité constatée | État |
|---|---|---|---|
| Code et version | GitHub | Dépôts, fichiers, commits, PR, checks, commentaires | Connecteur disponible et utilisé |
| Base / backend | Supabase | Projets, migrations, fonctions Edge, branches, Advisor | Connecteur disponible et utilisé en lecture seule pour cet audit |
| Hébergement / edge | Cloudflare | Workers, Builds, logs, API de compte | Connecteur disponible et utilisé en lecture seule |
| Courriel | Gmail | Recherche et gestion du courrier connecté | Connecteur disponible |
| Navigation | Browser | Lecture et contrôle du navigateur connecté selon le mode | Connecteur disponible |
| Automatisation navigateur | TinyFish | Recherche et parcours web guidés | Connecteur disponible |
| Planification | Automations | Rappels, surveillances et exécutions planifiées | Connecteur disponible |
| Fichiers | Files / Library | Recherche, lecture, matérialisation et gestion de fichiers | Outils disponibles |
| Catalogue d'intégrations | Plugin Management | Recherche, permissions, dépendances et suggestions | Connecteur disponible et utilisé |
| Documentation | Skills | Instructions techniques des intégrations | Outil disponible |

### 14.3 Prestataires CASH ZONE déjà présents dans le code ou le projet

| Prestataire / système | Rôle prévu ou observé | Statut factuel |
|---|---|---|
| GitHub | Code, PR, CI, journal technique | Utilisé |
| Supabase | Authentification, base, fonctions Edge | Projet ACTIVE_HEALTHY; 16 fonctions Edge ACTIVE; aucune branche de développement listée |
| Cloudflare | Worker CASH ZONE et builds/preview | Worker cash-zone présent; cash-zone-owner-gateway absent du compte interrogé |
| Blomp | Fournisseur demandé pour Memory Cloud | Choix OWNER maintenu; compte, endpoint FTP/SFTP, route et transfert réels non prouvés |
| Telegram | Mini App / authentification / liaison OWNER | Fonctions telegram-auth et link-owner-telegram listées ACTIVE; liaison réelle des deux appareils non prouvée |
| OpenAI | Prestataire IA envisagé / documentation développeur | Pas de connexion compte API CASH ZONE vérifiée |
| Anthropic | Prestataire IA candidat de veille | Pas de connexion compte/API vérifiée |
| Stripe | Paiements candidat | Pas de connexion Stripe ni configuration live vérifiée |

### 14.4 Découverte du catalogue d'intégrations ChatGPT
La recherche a retourné des intégrations disponibles mais non installées :
- **OpenAI Developers** : documentation et bonnes pratiques de développement IA/agents (indiqué installé dans le catalogue au dernier contrôle).
- **Stripe** : intégration, SDK et conseils pour les paiements (disponible, non installé).
- **PostHog** : analytics produit, feature flags, erreurs, logs et métriques LLM (disponible, non installé).
- Autres candidats visibles : Datadog, Vercel, Render, Railway, Firebase, MongoDB Atlas, Redis, Amplitude, Klaviyo, Zoom, Windsor.ai (350+ sources marketing/analytics annoncées), Supermetrics, Power BI, Google Calendar, Notion, Trello, monday.com et Box.

Disponibilité :
- Gmail est indiqué installé.
- Google Drive, Google Contacts et BigQuery sont désactivés par l'administrateur.
- Google Calendar, Stripe et PostHog sont disponibles mais non installés; OpenAI Developers est désormais indiqué installé. Installation du connecteur ne prouve pas qu'une clé API ou un projet CASH ZONE soit lié.
- La recherche n'a pas retourné de connecteur Blomp, Telegram ou Anthropic dans cette sélection. Cela ne prouve pas qu'aucune intégration tierce ou méthode API ne puisse exister.
- Des suggestions de connexion OpenAI Developers, Stripe et PostHog ont été soumises; l'utilisateur doit effectuer chaque connexion et accorder les permissions nécessaires. Aucune connexion n'est considérée comme établie avant confirmation.

### 14.5 Écart gateway / déploiement — état relu
- Le dépôt contient le code des fonctions owner-agent-command et owner-agent-runtime ainsi que des migrations d'orchestration; leur existence dans Git ne prouve pas leur déploiement.
- Supabase live retourne 16 fonctions Edge ACTIVE. Les fonctions owner-device-command, owner-agent-command, owner-agent-runtime et owner-agent-scheduler n'apparaissent pas dans cette liste. Aucune branche Supabase de développement n'est retournée.
- Cloudflare liste le Worker cash-zone, mais le GET du Worker cash-zone-owner-gateway retourne HTTP 404 / code 10007 « This Worker does not exist on your account ». Le gateway dédié n'est donc pas déployé sous ce nom sur le compte interrogé.
- PR #367 (gateway) est ouverte et en brouillon, non fusionnée; son head est cc959cf87b15e063cbe96ad255472c7954ab4af6.
- PR #370 (registre/doc) est ouverte et en brouillon, non fusionnée; son head est 568e997213241b27898be742918355ab3e75de08. Ses checks Workers Builds, build-and-smoke-test et Secret scan sont success; Supabase Preview est skipped. Son état GitHub mergeable_state=clean n'est pas une autorisation de fusion et ne valide pas les iPhones.
- Aucune migration, fusion ou publication de production n'est autorisée par cet audit.

### 14.6 Règles d'admission d'un nouveau fournisseur
Avant raccordement : vérifier identité du fournisseur, source officielle, propriétaire du compte, scopes minimaux, types de données, résidence/rétention, limites et coûts, webhooks, révocation, tests de sécurité et retour arrière. Chaque fournisseur reçoit un identifiant stable et un statut : découvert, disponible, connexion demandée, connecté, testé, validé, publié ou suspendu. Un statut ne progresse que sur preuve.

**Limite actuelle :** ce document centralise l'inventaire connu et les règles de circulation. Il ne crée pas automatiquement une intégration multi-fournisseurs dans l'application, ne connecte pas les comptes tiers et ne synchronise pas les deux téléphones.


## 15. Contrôle du gateway paired-device — preuves CI et limites

- PR #367 contient les fichiers de l'implémentation v2 : fonction Supabase owner-device-command, migration 20261206020000_owner_device_gateway_v2.sql, tests pgTAP, client cryptographique, panneau OWNER et contrôles statiques.
- Sur le head cc959cf87b15e063cbe96ad255472c7954ab4af6, les checks Workers Builds, build-and-smoke-test, Verify and build, Replay migrations in disposable local Supabase, Secret scan sont terminés success. Supabase Preview et Publish to GitHub Pages sont skipped. Aucun avis de review GitHub n'est enregistré au moment du contrôle.
- La migration a donc été rejouée avec succès dans le Supabase local jetable du pipeline; cela ne signifie pas qu'elle a été appliquée au projet Supabase hébergé.
- Le code de la PR impose une clé distincte par appareil, AAL2, signature ECDSA P-256, approbation par un autre appareil enrôlé, idempotence et journal d'événements. La documentation précise qu'une clé navigateur n'est pas une attestation matérielle Apple Secure Enclave.
- Le contrôle Cloudflare confirme que le Worker cash-zone-owner-gateway n'existe pas sur le compte interrogé (HTTP 404 / code 10007). Le Worker cash-zone, lui, est listé.
- Les 16 fonctions Edge live ne comprennent pas owner-device-command. La fonction de la PR n'est donc pas déployée.
- Aucun test physique sur iPhone SE ou iPhone 13 n'a été exécuté. Aucun déploiement, merge ou push de migration distante n'a eu lieu.
- Conditions avant promotion : réconcilier l'historique des migrations manquantes, déployer la fonction et le gateway après approbation explicite, vérifier l'AAL2 et les rôles réels, puis effectuer deux enrôlements/tests physiques séparés avec journaux expurgés. Le gel #268 reste applicable.


## 16. Revue technique du patch paired-device v2 — limites à traiter

### Points positifs observés dans le diff
- Le endpoint Edge exige une session OWNER et AAL2, résout l'espace OWNER partagé, borne le corps JSON et contrôle l'origine CORS.
- Les signatures sont vérifiées côté serveur en ECDSA P-256; les clés privées sont persistées dans IndexedDB et réimportées non extractibles. Le code ne les place pas dans localStorage.
- Les RPC critiques sont SECURITY DEFINER avec search_path fixé et exécutables uniquement par service_role.
- La création d'ordre est transactionnelle avec clé d'idempotence et empreinte SHA-256; un contenu différent sous la même clé est rejeté.
- L'approbation vérifie un identifiant d'appareil distinct, actif et enrôlé; elle fait passer la tâche de PILOTAGE_REVIEW à REQUESTED uniquement après décision.
- Le worker ne réclame que les tâches liées à une commande APPROVED; les anciennes tâches sans approbation paired-device restent hors file.

### Limites / critères de validation
1. **Pas d'attestation matérielle.** Le label iphone-se / iphone-13 est choisi dans l'interface et n'est pas une preuve d'identité matérielle Apple. IndexedDB + CryptoKey non extractible ne démontre pas une clé Secure Enclave. Les deux tests physiques séparés restent obligatoires.
2. **Enrôlement initial sans preuve d'un autre appareil.** L'action enroll s'appuie sur le compte OWNER AAL2 et accepte une clé publique P-256; il faut confirmer que le processus d'enrôlement des deux labels est exécuté depuis les deux appareils physiques, et pas depuis le même navigateur en changeant simplement le sélecteur.
3. **Migrations distantes en retard.** L'historique live s'arrête à 20261206000122; la migration 20261206020000_owner_device_gateway_v2.sql de PR #367 n'est pas appliquée au projet hébergé. Les migrations 20261205240000_owner_agent_orchestration_runtime.sql et 20261205250000_owner_task_transitions.sql signalées précédemment restent à réconcilier avant tout push. Ne pas exécuter de db push aveugle.
4. **Dépendances runtime.** Les fonctions RPC appellent owner_device_submit_command, owner_device_pilotage_decision, owner_device_revoke_device et modifient owner_agent_tasks; il faut vérifier sur une base de staging jetable que l'ensemble des migrations antérieures, triggers, contraintes, profils OWNER et RPC worker sont compatibles ensemble.
5. **Intégration UI.** Le panneau appelle supabase.functions.invoke("owner-device-command"); tant que la fonction Edge n'est pas déployée, ce parcours ne peut pas fonctionner en production.
6. **Protection des clés locales.** Vérifier les scénarios perte/effacement du stockage, restauration iCloud, navigateur privé, changement de navigateur, révocation, ré-enrôlement et synchronisation multi-onglets. Une sauvegarde de la clé privée dans le cloud ne doit pas être ajoutée.

### Statut de cette revue
Revue statique du diff et comparaison avec l'état live. Aucun test physique, aucune migration distante, aucun déploiement, aucun merge. Les contrôles CI réussis sont des preuves de pipeline, pas une preuve d'exploitation en production.


## 17. Actualisation catalogue prestataires et clôture de la passe 12

- Recherche complémentaire du catalogue : Datadog, Vercel, Render, Railway, Firebase, MongoDB Atlas, Redis, Amplitude, Klaviyo, Zoom, Windsor.ai, Supermetrics, Power BI, Box et d'autres intégrations marketing/analytics sont repérés comme candidats disponibles. Ils ne sont pas tous nécessaires au runtime CASH ZONE; le Centre OWNER doit les classer par besoin, coût, risque et propriétaire avant toute installation.
- OpenAI Developers apparaît maintenant comme installé dans le catalogue ChatGPT. Cela n'établit pas à lui seul une connexion à une clé API CASH ZONE, ni un routage de requêtes depuis l'application.
- Stripe et PostHog restent disponibles mais non installés dans le catalogue au dernier contrôle. Aucun secret fournisseur n'a été lu ni configuré.
- Le registre reste la source documentaire centrale; la centralisation technique dans l'application nécessitera ensuite un bus d'intégration côté serveur, une table de registre fournisseur, un contrôle de permissions par outil, un journal d'exécution et des adaptateurs testés. Ne pas exposer les clés fournisseurs dans les iPhones.
- Revue du diff PR #367 complétée et commentée. Les checks GitHub du head PR sont terminés success pour Workers Builds, build-and-smoke-test, Verify and build, replay migrations local jetable et Secret scan; Publish to GitHub Pages, Automated PR risk review et Supabase Preview sont skipped. PR #367 reste open/draft/non-merged, mergeable_state clean.
- Les checks réussis n'effacent pas les blocages : Edge Function owner-device-command absente du Supabase live; migration 20261206020000 non appliquée; Worker cash-zone-owner-gateway absent du compte Cloudflare; historique Supabase live en retard; aucune attestation matérielle ni test physique indépendant SE/13.



## 18. Passe 12 — réconciliation migrations et chemin de commande

### 18.1 Vérification directe du projet Supabase live
Lecture effectuée sur le projet `gsybqmxspsuvtypmhtwr`, sans écriture :
- L'historique live contient 62 migrations et s'arrête à `20261206000122` (`owner_architecture_inspector_readonly`).
- Les versions `20261205240000` (orchestration runtime), `20261205250000` (transitions OWNER) et `20261206020000` (gateway paired-device v2) ne figurent pas dans l'historique live.
- Contrôle catalog SQL : `owner_agent_task_events`, `owner_agent_runtime_runs` et `owner_agent_scheduler_runs` ne sont pas trouvées; les quatre RPC vérifiées `owner_agent_owner_submit_task`, `owner_agent_owner_transition_task`, `owner_agent_bridge_messages`, `owner_agent_dispatch_messages` ne sont pas trouvées (0/4).
- Le premier fichier de migration crée `owner_agent_task_events` et `owner_agent_runtime_runs`; le deuxième ajoute les RPC de soumission et transition; le troisième dépend de l'infrastructure précédente et ajoute appareils/commandes/approbations.
- Le résultat de replay CI local jetable sur la PR #367 ne prouve pas l'état du projet hébergé.

### 18.2 Matrice de prérequis — aucune application distante autorisée dans cette passe
| Ordre | Élément | Dépendance / vérification requise | État live |
|---|---|---|---|
| 1 | `20261205240000_owner_agent_orchestration_runtime.sql` | Colonnes task, FK, rôle service_role, tables privées et index | Absente |
| 2 | `20261205250000_owner_task_transitions.sql` | Étape 1; états réels et signatures RPC; contraintes event_type | Absente |
| 3 | `20261206020000_owner_device_gateway_v2.sql` | Étapes 1–2; tables owner_devices/commands/approvals, fonctions RPC, triggers | Absente |
| 4 | Edge Function `owner-device-command` | Dépendances SQL présentes, JWT/AAL2, CORS, secrets, tests de refus | Absente du catalogue Edge live au dernier contrôle |
| 5 | Client OWNER | Appel gateway confirmé sur tous les chemins de mutation; aucune écriture directe | À confirmer sur tous les écrans |
| 6 | Deux enrôlements physiques | SE et iPhone 13 séparés, sessions et clés distinctes, révocation et reprise | Non exécutés |

**Risque d'intégration à résoudre avant promotion :** le README de `cloudflare/cash-zone-owner-gateway` sur la branche principale décrit le flux `owner-agent-command` / OwnerStudio, alors que la PR #367 expose le flux paired-device `owner-device-command`. Ces deux contrats ne doivent pas être considérés interchangeables. Il faut décider si le gateway paired-device enveloppe le flux `owner-agent-command`, le remplace, ou s'intègre derrière lui; documenter une seule API canonique et vérifier tous les appels UI. L'absence de migration distante interdit de tester le flux en production.

### 18.3 Contrôle client
Sur le fichier `src/App.jsx` lu au head `cc959cf87b15e063cbe96ad255472c7954ab4af6`, le chargement de la file OWNER utilise une lecture Supabase filtrée par `owner_id`; aucune insertion directe dans `owner_agent_tasks` n'a été retrouvée dans ce fichier à ce head. Cela ne couvre pas tous les composants. La recherche du code de la branche principale a, elle, retourné un ancien chemin `.from("owner_agent_tasks").insert(...)` dans `src/App.jsx` à un autre commit. Il faut donc contrôler la totalité des chemins de mutation sur le head de chaque PR et ajouter un test statique qui interdit les insert/update/delete clients sur les tables OWNER sensibles.

### 18.4 Contrôles de revue
- PR #367 : ouverte, brouillon, non fusionnée; aucune review GitHub soumise retournée par l'API au contrôle de cette passe.
- PR #370 : ouverte, brouillon, non fusionnée; aucune review GitHub soumise retournée.
- Aucun statut combiné GitHub n'a été retourné par l'endpoint de combined status pour le SHA #367; les check-runs CI rapportés dans les sections précédentes restent des preuves distinctes et ne doivent pas être extrapolés.
- Aucune migration, fonction Edge, secret, Worker, tâche, wallet ou donnée métier n'a été modifié.

## 19. Passe 12 — architecture du registre d'adaptateurs fournisseurs

### 19.1 Capacités existantes à réutiliser
Le dépôt contient déjà des briques ciblées, mais pas un bus universel démontré :
- `supabase/functions/_shared/ai-provider` : routeur IA partagé et tests de l'adaptateur Cloudflare; la politique de coût impose les fournisseurs/modèles gratuits et bloque le fallback payant.
- `owner-agent-runtime` : exécution serveur, contrôle de l'agent et adaptateur GitHub déterministe en lecture seule.
- `owner-agent-scheduler` : validation du fournisseur/modèle et garde-fous d'exécution planifiée; le code repéré autorise notamment OpenRouter avec modèle `:free` et Groq seulement avec confirmation explicite zéro dépense.
- `cloudflare/cash-zone-owner-gateway/README.md` : contrat de séparation entre clients iPhone, passerelle OWNER, runtime et secrets côté serveur.
- Ces éléments sont des implémentations de périmètre limité; ils ne prouvent ni connexion à tous les fournisseurs listés au registre, ni activation du runtime sur le projet live.

### 19.2 Contrat cible d'un adaptateur
Tout nouvel adaptateur doit implémenter un contrat serveur versionné, sans secret dans le navigateur :
1. `provider_id`, `adapter_id`, version et propriétaire OWNER;
2. capacités explicites (read, write, webhook, stream) et liste blanche d'opérations;
3. schéma d'entrée/sortie validé, taille/temps limites, idempotence et politique de retry;
4. scopes minimaux, vérification OWNER/AAL2 si action sensible et séparation lecture/écriture;
5. secrets dans les secrets serveur, jamais dans Supabase client ni dans les deux iPhones;
6. coût/plafond, quotas, kill switch, révocation et mode fail-closed;
7. journal append-only expurgé : appareil source déclaré, acteur vérifié, fournisseur, action, ressource, approbation, résultat, durée et coût;
8. tests contrat, sécurité, panne fournisseur, quotas, webhook/signature et révocation avant activation.

### 19.3 États d'admission
`DISCOVERED -> REVIEWED -> CONNECTION_REQUESTED -> CONNECTED -> CONTRACT_TESTED -> OWNER_VALIDATED -> PUBLISHED`.
Tout échec de secret, permission, quota, coût ou signature doit produire `BLOCKED` ou `SUSPENDED`; aucune promotion automatique. Les connecteurs ChatGPT et les comptes fournisseur de CASH ZONE sont deux plans distincts : l'installation d'un connecteur dans ChatGPT ne configure pas les secrets ou endpoints de l'application.

### 19.4 Priorisation proposée
- **P0 — socle** : registre de fournisseurs, registre d'adaptateurs, permissions par opération, secrets côté serveur, journal et révocation. Sans cela, aucun nouveau fournisseur n'est activé.
- **P1 — réutiliser/tester** : routeur IA gratuit existant et adaptateur GitHub lecture seule; harmoniser leurs contrats avec le registre central et vérifier les limites de coût.
- **P2 — connecter sur approbation** : Stripe (paiements seulement après revue de conformité), Telegram, OpenAI/Anthropic selon politique de coût, analytics PostHog/Datadog si besoin mesuré.
- **Stockage mémoire** : Blomp demeure le fournisseur choisi par OWNER. Ne pas substituer S3, MEGA ou un autre service sans accord explicite. Le protocole FTP/SFTP, le compte, les endpoints et les transferts Blomp doivent être prouvés séparément avant d'activer l'adaptateur.

### 19.5 État réel de la passe
Cette section est une spécification de travail issue de l'inspection du dépôt et du projet live. Aucun adaptateur fournisseur supplémentaire n'a été connecté, aucun secret n'a été lu/configuré, aucune migration ou publication n'a été faite. Le Centre OWNER central reste la source de vérité; toute demande passe par Centre OWNER -> Centre de commande -> Centre de pilotage -> centres d'assistance -> retour au journal OWNER. Les deux iPhones restent deux consoles distinctes, non des hôtes d'agents.


## 20. Passe suivante — PR #374 et staging conditionnel

- PR #374 `feat: add OWNER provider adapter registry` ouverte en brouillon, branche `feat/owner-provider-adapter-registry`, head `67bc75af5b42bdfa36dbf9c7e5352f066fe5aec8`.
- Contenu : catalogue de métadonnées, résolution fail-closed, allowlist d'opérations, tests dédiés et inclusion dans `check:ci`. Le registre est une première barrière d'admission; il n'est pas encore branché sur tous les runtimes ou écrans.
- CI observée à la dernière lecture : Secret scan SUCCESS; Quality checks IN_PROGRESS; Deploy Cash Zone to GitHub Pages IN_PROGRESS; PR Review Agent SKIPPED. Aucun succès global, merge ou publication ne peut être annoncé.
- Le contrôle Supabase confirme qu'aucune branche de développement n'existe actuellement pour le projet live. La création d'une branche Supabase coûte `0.01344 USD/heure` selon le tarif retourné pour l'organisation. Cette opération attend l'accord explicite de l'OWNER avant création. Une branche vierge ne contient pas les données de production; elle applique l'historique de migrations du projet et permet ensuite un replay contrôlé des trois migrations en attente.
- Tant que l'accord de coût n'est pas reçu, staging distant non créé et aucun SQL appliqué. Production reste en lecture seule.
