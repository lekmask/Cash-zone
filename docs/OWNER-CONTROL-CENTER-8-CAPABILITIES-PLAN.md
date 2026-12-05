# CASH ZONE — Plan d’intégration du centre de pilotage OWNER (8 capacités)

Date : 5 décembre 2026  
Branche de référence auditée : `main`  
Commit de référence : `a375121d88452473b57199125d339d0fde10154f`  
Périmètre : audit du code existant et préparation d’intégration, sans changement applicatif ni migration.

## 1. Règle de conservation

Cette proposition est documentaire uniquement. Elle ne modifie aucun composant applicatif, schéma Supabase, compte, rôle, portefeuille, solde, transaction, objet Blomp, secret ou déploiement. Elle ne supprime et ne renomme aucun fichier existant. Les archives ZIP et branches historiques doivent rester intactes tant qu’un inventaire et une comparaison explicites n’ont pas été réalisés.

La source de vérité reste le dépôt `lekmask/Cash-zone`, branche `main`. Les composants existants doivent être réutilisés ; ne pas créer un deuxième AI Command Center, une deuxième console OWNER, un deuxième gestionnaire mémoire ou une deuxième source de vérité.

## 2. État de l’existant observé dans le code

| Capacité / composant | Présence observée | Limite à conserver visible |
|---|---|---|
| `src/AICommandCenter.jsx` | Centre IA, navigation, profils locaux, réglages, workflows, journaux, registre serveur et MFA | Bots, réglages et workflows locaux sauvegardés dans `localStorage`; ils ne prouvent pas l’exécution d’un agent |
| `src/OwnerStudio.jsx` | Console OWNER, file `owner_agent_tasks`, chat du contremaître, équipes et raccourcis | La création et l’exécution des tâches dépendent des contrôles serveur et du runtime réellement déployé |
| `src/InfrastructureLiveEditor.jsx` | Inventaire éditable, brouillon local, chargement/sauvegarde via `owner-architecture-config`, détection de conflit de révision | Le brouillon local et la version cloud doivent rester comparables et ne jamais s’écraser automatiquement |
| `src/MemoryCloud.jsx` | Gestionnaire Blomp multi-comptes, espaces, routes, upload, lecture, désactivation et vérification aller-retour | Les écritures et restaurations doivent rester bloquées tant que les comptes et tests de stockage ne sont pas prouvés |
| `src/AIOperations.jsx` | Diagnostic technique consultatif | L’état affiché doit être daté et relié à une source réelle |
| `scripts/ux-smoke-check.mjs` | Contrôles statiques des routes, garde-fous UX et contrats de composants | Ces tests ne remplacent pas une recette manuelle iPhone ou une vérification backend de bout en bout |
| `docs/OWNER_MANAGER_UI.md` | Spécification de la console et du hub OWNER | Les profils consultatifs et les workers exécutables sont explicitement distingués |

L’interface OWNER et le centre IA sont déjà accessibles par des routes distinctes et des vues profondes. L’intégration doit être un hub de navigation et de synthèse, pas une fusion destructive des composants ni de leurs permissions.

## 3. Les huit capacités et leur intégration prévue

### 1 — Reprise intelligente de la dernière tâche
- Source prioritaire : file serveur `owner_agent_tasks` (statut, `updated_at`, résultat et propriétaire).
- Afficher la dernière tâche non terminée et proposer « Reprendre » uniquement si son statut et ses droits le permettent.
- Ne pas réexécuter automatiquement une tâche en échec, annulée ou sensible.
- Conserver les identifiants de tâche et l’idempotence ; ne pas créer de doublon à chaque clic.

### 2 — Tableau de progression consolidé
- Agréger des états sourcés : GitHub PR/CI, file OWNER, inventaire de services, état Blomp et recette des appareils.
- Pour chaque état : source, horodatage, commit ou identifiant de tâche et niveau de preuve.
- Séparer strictement « dans le code », « configuré », « déployé », « testé », « validé sur iPhone SE », « validé sur iPhone 13 » et « publié ».
- Ne jamais transformer un statut local ou déclaratif en réussite opérationnelle.

### 3 — Audit de sécurité
- Réutiliser `owner-architecture-inspector`, les rapports CI et les contrôles de politiques déjà présents.
- Afficher les constats avec gravité, périmètre, date, preuve et action recommandée.
- Garder l’audit en lecture seule par défaut ; aucune révocation globale, modification de rôle, secret, RLS ou migration automatique.
- Les remédiations sensibles restent soumises à une revue ciblée et à une approbation OWNER/AAL2.

### 4 — Tests multi-appareils
- Réutiliser le protocole non destructif suivi par la PR #271.
- Conserver deux fiches indépendantes : iPhone SE et iPhone 13.
- Chaque contrôle n’avance qu’après confirmation de l’utilisateur ou preuve automatisée appropriée.
- Les tests physiques, sessions Telegram, authentification réelle et navigation mobile ne sont jamais déduits d’un build CI.
- Ne pas créer de données de test financières ni toucher aux portefeuilles réels.

### 5 — Gestion des agents IA
- Le manifeste `owner-agent-domains.json` et le registre Supabase restent les sources de profils et permissions.
- Afficher séparément profil, permission accordée, statut runtime, dernière exécution et preuve.
- Réutiliser la synchronisation `ai-permission-control` avec OWNER/AAL2.
- Les profils consultatifs ne sont pas des agents autonomes ; un worker n’est déclaré actif qu’avec déploiement, déclencheur, journaux et exécution vérifiés.
- Aucun outil de paiement, secrets, déploiement production ou attribution de rôle n’est accordé implicitement.

### 6 — Contrôle Blomp + Supabase
- Réutiliser `MemoryCloud.jsx`, `memory-cloud`, `blomp-account-manager` et les métadonnées Supabase.
- Blomp reste le stockage choisi par le propriétaire ; Supabase reste la base des comptes, index, permissions et métadonnées.
- Les identifiants et clés de chiffrement restent côté serveur/Vault, jamais dans le navigateur, les exports ou le dépôt.
- Le code existant utilise des appels de stockage compatibles S3 sur l’endpoint Blomp. Si le besoin impose le protocole FTP strict, vérifier la compatibilité réelle avant d’afficher « FTP validé ».
- Exiger un test chiffré aller-retour et une restauration vérifiée avant d’activer les écritures mémoire. Désactiver un compte ne doit pas supprimer ses objets.

### 7 — Préparation de publication
- Réutiliser les workflows GitHub Actions existants, les builds, tests smoke, contrôles de migrations et vérification des assets publiés.
- Construire une porte de publication qui bloque si un contrôle requis échoue ou manque.
- Les migrations Supabase restent hors du flux de publication frontend et nécessitent sauvegarde restaurable, revue SQL, dry-run et approbation explicite.
- La publication GitHub Pages ne prouve ni le fonctionnement Telegram, ni le backend, ni la validation physique des deux iPhone.

### 8 — Suggestions intelligentes
- Générer des propositions à partir des tâches bloquées, échecs CI, constats de sécurité, écarts de configuration et contrôles manquants.
- Chaque suggestion indique sa source, son impact, son risque, son coût éventuel et son action de lancement.
- Les suggestions sont consultatives ; aucun changement de code, donnée, secret ou environnement n’est déclenché sans autorisation.
- Prioriser les actions sûres et réversibles avant les actions qui exigent un accès physique ou une approbation OWNER.

## 4. Architecture d’intégration proposée

1. Un hub OWNER unique réutilise les routes et composants déjà présents.
2. Une couche de lecture/normalisation collecte les états des modules sans recopier leurs données métier.
3. Chaque statut porte une provenance : `source`, `observed_at`, `evidence_url`, `commit_sha` ou `task_id`.
4. Les brouillons locaux restent des brouillons ; les versions cloud conservent leurs contrôles de révision et de conflit.
5. Les actions sont séparées des indicateurs : lecture par défaut, confirmation explicite pour les mutations.
6. Aucun schéma de base n’est ajouté dans la première étape d’intégration. Si une persistance centrale devient nécessaire, elle fera l’objet d’une migration isolée, d’un test de restauration et d’une PR séparée.

## 5. Ordre de réalisation

- **Étape A — Audit terminé** : inventaire des composants, routes, sources de données, permissions et tests existants.
- **Étape B — Contrat de statut** : définir les états et les preuves, sans migration.
- **Étape C — Hub UI** : ajouter la synthèse et les liens vers les composants existants, en conservant les routes et les contrôles OWNER.
- **Étape D — Adaptateurs lecture seule** : connecter GitHub/CI, tâches OWNER, inventaire architecture et état mémoire.
- **Étape E — Recette** : tests unitaires/smoke, accès OWNER/USER, conflit local/cloud, responsive et tests physiques séparés SE/13.
- **Étape F — Release** : uniquement après succès des contrôles et validation explicite ; aucune migration backend automatique.

## 6. Critères d’acceptation

- Aucune perte, duplication ou suppression de données ou de fichiers.
- Aucune modification de solde, transaction, portefeuille, rôle, secret ou objet Blomp pendant l’intégration UI.
- Les composants et permissions existants restent la source de vérité.
- Chaque statut est accompagné d’une preuve et d’un horodatage.
- Les données locales ne sont jamais écrasées silencieusement par le cloud, ni l’inverse.
- Les agents consultatifs et workers réellement exécutables sont clairement différenciés.
- Les tests iPhone SE et iPhone 13 sont enregistrés séparément et ne sont jamais présumés réussis.
- Build, tests smoke et revue du diff réussis avant toute fusion ; publication uniquement après les portes de release.

## 7. Preuves de l’audit de départ

- Dépôt : https://github.com/lekmask/Cash-zone
- Carte projet : https://github.com/lekmask/Cash-zone/blob/main/docs/PROJECT-MAP.md
- Console OWNER : https://github.com/lekmask/Cash-zone/blob/main/docs/OWNER_MANAGER_UI.md
- Centre IA : https://github.com/lekmask/Cash-zone/blob/main/docs/AI-COMMAND-CENTER.md
- Protocole appareils : https://github.com/lekmask/Cash-zone/pull/271
- CI qualité du commit de référence : https://github.com/lekmask/Cash-zone/actions/runs/47549548437
- Publication Pages du commit de référence : https://github.com/lekmask/Cash-zone/actions/runs/47549548517

État de départ observé : le workflow qualité et le workflow de publication GitHub Pages du commit de référence ont terminé avec succès. Cela valide le build et les contrôles automatisés inclus dans ces workflows, pas les parcours réels sur les deux iPhone, les transferts Blomp, ni l’autonomie des agents.


## Addendum — état de référence actualisé (6 décembre 2026)

- Référence documentaire actualisée depuis `main` au commit `a375121d88452473b57199125d339d0fde10154f`.
- Le centre de commande du Contremaître a été ajouté au dépôt via PR #321, avec interface masquée par défaut et soumission/consultation via la passerelle Edge OWNER+AAL2. Son activation reste conditionnée au déploiement contrôlé de la fonction et à la vérification des permissions côté serveur.
- Le protocole iPhone SE / iPhone 13 est intégré à `main` via PR #271 ; les essais physiques sur les deux appareils restent à effectuer et ne sont pas déclarés réussis.
- Les huit capacités de ce document restent un plan d'intégration, pas une preuve d'exécution ou de disponibilité des fournisseurs.
