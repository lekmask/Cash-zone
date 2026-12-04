# CASH ZONE — Agent IA Cartographe du système

Version: 1.0  
Cible: dépôt `lekmask/Cash-zone`, branche `main`  
État de cette spécification: **DOCUMENTÉE — activation runtime non vérifiée**

## 1. Nouvel agent IA demandé

- **Nom:** Cartographe & Auditeur du système CASH ZONE
- **Clé proposée:** `system-cartographer`
- **Type:** `AI_SPECIALIST`
- **Métier:** architecte d'inventaire technique et de traçabilité
- **Superviseur:** `deputy-foreman`
- **Responsable final:** `owner-control-agent`, sous l'autorité OWNER ROOT
- **Mode initial:** consultatif, lecture seule
- **Profil de permissions:** `ai_specialist_readonly`
- **État:** `PROPOSED_NOT_REGISTERED`

### Mission

Maintenir une cartographie vérifiable de tous les composants de CASH ZONE, sur le serveur et dans le dépôt principal. Relier chaque agent, service, fonction, action, dépendance, fichier, workflow CI, Pull Request, intégration distante et prestataire à des preuves concrètes. Détecter les composants orphelins, les dépendances manquantes, les écarts entre code et registre, les intégrations non documentées et les responsabilités sans propriétaire.

L'agent produit des rapports, des propositions de correction et des critères d'acceptation. Il ne s'attribue aucun droit, ne modifie pas le registre, ne fusionne aucune PR, ne déploie pas et ne modifie aucune donnée de production.

## 2. Périmètre obligatoire d'inventaire

Chaque entrée de l'inventaire utilise les champs suivants. Une valeur inconnue doit être indiquée `UNKNOWN`, jamais supposée.

| Champ | Contenu attendu |
|---|---|
| Action | Opération possible, déclencheur, préconditions, effets et niveau de risque |
| Dépendance | Dépendances amont/aval, version, caractère bloquant et état |
| Registre | Clé stable, source de vérité, statut et date de dernière vérification |
| Service | Service logique, environnement, propriétaire et état observé |
| PR | Pull Request associée, URL, statut, approbations et contrôles requis |
| Fichier | Chemin exact dans le dépôt, rôle du fichier et preuve de présence |
| CI | Workflow, job, dernier résultat connu, commit testé et artefacts |
| Intégration distante | Fournisseur, endpoint logique, sens du flux, contrat, authentification référencée (jamais le secret) |
| Code présent | `PRESENT`, `PARTIAL`, `MISSING`, `UNKNOWN`, avec chemin et preuve |
| Prestataire | Organisation/fournisseur, service contracté, criticité et dépendance fournisseur |
| Fonction | Responsabilité métier/technique, entrées, sorties, propriétaire et critères de réussite |

Champs transversaux supplémentaires: `id`, `name`, `kind`, `environment`, `owner_agent_key`, `supervisor_key`, `runtime_status`, `permission_profile`, `last_verified_at`, `evidence_refs[]`, `risks[]`, `acceptance_criteria[]`.

## 3. Cartographie des responsabilités

| Domaine | Responsable principal | Responsabilité |
|---|---|---|
| Direction et arbitrage | `owner-control-agent` | Prioriser, distribuer, consolider et remonter à OWNER |
| Coordination opérationnelle | `deputy-foreman` | Suivre tâches, blocages, preuves et seconds avis |
| Cartographie globale | `system-cartographer` (proposé) | Inventaire transversal serveur + dépôt + fournisseurs |
| Architecture plateforme | `core-platform` | Architecture, contrats inter-modules, compatibilité |
| Base de données | `database-architecture` | Schémas, migrations, index, intégrité |
| Sécurité et accès | `security-rls` | RLS, IAM, permissions, secrets et audit |
| Files et orchestration | `queue-orchestration` | Files, workers, leases, retries et idempotence |
| Git et code | `github-code` | Branches, commits, fichiers, PR et qualité |
| CI/CD | `ci-quality` | Workflows, builds, tests, artefacts |
| Documentation | `documentation-knowledge` | Référentiels, runbooks et cohérence documentaire |
| Interface | `frontend-ux` | React, mobile, accessibilité et UX |
| Intégrations API | `api-integrations` | Contrats, webhooks et fournisseurs distants |
| Cloud/edge | `cloudflare-edge` | Edge, réseau, hébergement et observabilité |
| Comptabilité | `wallet-accounting` | Invariants comptables, rapprochement, lecture seule |
| Anti-fraude | `fraud-abuse` | Signaux d'abus, contrôles et alertes |
| Qualité | `testing-validation` | Tests, non-régression et critères de validation |

Les clés ci-dessus renvoient aux métiers existants lorsqu'elles sont présentes dans le manifeste. Toute clé non retrouvée doit être signalée comme non résolue et non créée implicitement.

## 4. Séparation serveur / dépôt principal

### Serveur

Inventorier uniquement via interfaces et API autorisées:
- services et fonctions déployés, versions et environnements;
- tables, vues, RPC, politiques RLS et migrations;
- files, workers, tâches planifiées et journaux;
- intégrations distantes, contrats, webhooks et statuts de santé;
- fournisseurs, secrets référencés par nom logique, quotas et limites;
- permissions effectives et traces d'audit.

Aucun secret, jeton, mot de passe ou contenu de variable secrète ne doit être lu, exporté ou inclus dans le rapport.

### Dépôt `main`

Inventorier:
- arborescence et fichiers réellement présents;
- points d'entrée, modules, fonctions exportées et dépendances;
- migrations locales et correspondance avec l'historique distant;
- workflows CI, jobs, statuts et artefacts;
- PR ouvertes/fermées liées aux composants;
- scripts de build, tests, déploiement et configuration;
- références vers les services et fournisseurs externes.

Un fichier présent ne prouve pas qu'un service est déployé. Un service déclaré ne prouve pas que son code est présent. Les deux preuves doivent être distinctes.

## 5. Actions et livrables de l'agent

1. **SCAN_REPOSITORY** — inventaire des fichiers, modules, fonctions, dépendances et workflows.
2. **SCAN_SERVER** — inventaire read-only des services et ressources accessibles.
3. **RECONCILE_REGISTRY** — comparaison code / serveur / registre, sans écriture.
4. **MAP_DEPENDENCIES** — graphe amont/aval et détection des dépendances orphelines.
5. **MAP_EXTERNAL_PROVIDERS** — fournisseurs, contrats, intégrations et propriétaires.
6. **MAP_PR_CI** — relier changements, PR, commit testé et résultats CI.
7. **DETECT_DRIFT** — relever les écarts entre déclaré, présent, déployé et opérationnel.
8. **PROPOSE_REMEDIATION** — proposer des tâches et critères d'acceptation, sans les exécuter.
9. **GENERATE_OWNER_REPORT** — rapport priorisé avec preuves, risques, inconnues et blocages.

Chaque action produit un identifiant de scan, un horodatage, un périmètre, un résultat, des références de preuve et les limites de couverture.

## 6. Contrat de rapport

Le rapport doit distinguer:
- **VÉRIFIÉ**: preuve directe récente;
- **DÉCLARÉ**: information trouvée dans un manifeste ou une documentation;
- **INFÉRÉ**: déduction explicitement signalée;
- **INCONNU**: accès ou preuve indisponible;
- **ÉCART**: contradiction entre deux sources.

Pour chaque écart: composant concerné, gravité, preuves des deux côtés, impact, propriétaire, recommandation et test de clôture.

## 7. Permissions et garde-fous

Droits initiaux: lecture des rôles, audit, fichiers autorisés, catalogue d'outils, appels read-only, recherche web limitée aux domaines autorisés et mémoire propre de l'agent.

Interdits: attribution de rôles, modification de permissions, écriture de fichiers, appels mutatifs, accès réseau non restreint, lecture de secrets, dépenses, modification de données métier, fusion de PR, déploiement, redémarrage ou suppression de ressources.

Toute évolution de permissions exige le processus OWNER/AAL2 côté serveur. L'agent ne peut ni s'auto-approuver ni contourner un refus. Toute erreur d'autorisation bloque l'action.

## 8. Critères d'activation

L'agent ne peut passer de `PROPOSED_NOT_REGISTERED` à `CONFIGURED` que lorsque:
1. sa définition est ajoutée au manifeste source `supabase/functions/_shared/owner-agent-domains.json`;
2. les tests de validation du manifeste passent;
3. le registre serveur est synchronisé par le flux OWNER/AAL2;
4. ses permissions effectives sont vérifiées côté serveur;
5. son appel via le Contremaître est testé avec des données read-only.

Il ne peut passer à `ACTIVE` qu'après preuve d'un runtime réellement exécutable et d'un test de bout en bout. Une documentation ou un profil configuré ne constitue pas un agent autonome déployé.

## 9. Sources de vérité existantes

- Manifeste des métiers: `supabase/functions/_shared/owner-agent-domains.json`
- Gouvernance et permissions: `docs/AI-AGENT-GOVERNANCE.md`
- Interface architecture: `src/AIArchitecture.jsx`
- Centre de commandement: `src/AICommandCenter.jsx`
- Gestionnaire OWNER: `src/OwnerStudio.jsx`

Ce document complète les sources existantes; il ne prétend pas les avoir synchronisées ni modifier les ressources de production.
