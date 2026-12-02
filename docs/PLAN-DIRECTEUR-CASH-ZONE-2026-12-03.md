# CASH ZONE — Plan directeur consolidé

Date de référence : 2026-12-03
Dépôt : https://github.com/lekmask/Cash-zone
Branche de référence : main
État de départ : PR #83 et #85 fusionnées ; CI qualité et GitHub Pages ont réussi sur les commits vérifiés.

## 1. Décision de pilotage

Les sept issues #75 à #81 sont les chantiers canoniques. Ce document fixe leur ordre, dépendances, spécialistes et règles de déduplication. Un seul propriétaire par fichier et périmètre ; une branche par livraison indépendante ; revue indépendante et preuves de tests.

## 2. Dépendances

| Issue | Chantier | Responsable | Dépend de |
|---|---|---|---|
| #75 CZ-00 | Orchestration, arbitrage, état global | Orchestrateur + Reviewer | Aucun |
| #76 CZ-01 | Architecture, racine, contrats, simplification | Architecte | #75 |
| #78 CZ-03 | Sécurité, Auth, IAM, secrets, anti-fraude | AppSec + IAM | #75, inventaire #76 |
| #77 CZ-02 | Supabase, migrations, RLS, RPC, restauration | DBA + sécurité DB | #76, décisions #78 |
| #79 CZ-04 | Backend, intégrations, agents IA, Telegram API | Backend + Agent IA | #76, contrats #78 ; #77 pour RPC |
| #80 CZ-05 | Frontend, produit, UX, tests fonctionnels | React + UX + QA | #76 ; contrats #79 pour flux connectés |
| #81 CZ-06 | Déploiement, monitoring, coûts, conformité | DevOps + Compliance | #77, #78, #79, #80 |

```text
#75 Orchestrateur
  └─ #76 Architecture / inventaire
       ├─ #78 Sécurité ──┐
       │                 ├─ #77 Supabase / données ──┐
       ├─ #79 Backend / IA / intégrations <──────────┘
       └─ #80 Frontend / QA <── contrats #79
                    │
#77 + #78 + #79 + #80 ─────────> #81 Déploiement / conformité / GO-NO-GO
```

Les audits documentaires, tests locaux, analyses de code et runbooks peuvent avancer en parallèle s'ils ne modifient pas les mêmes fichiers ou contrats.

## 3. Affectation des spécialistes et livrables

### #75 — CZ-00 Orchestration
- Orchestrateur : tableau de bord, dépendances, décisions et risques.
- Reviewer indépendant : diff, preuves, tests et critères d'acceptation.
- Livrable : état consolidé, arbitrages, blocages et GO/NO-GO.

### #76 — CZ-01 Architecture
- Architecte : points d'entrée, flux web/Telegram/backend, contrats et dépendances.
- Ingénieur qualité : scripts, versions, CI et dette technique.
- Livrable : carte A→Z, graphe de dépendances, simplifications à faible risque ; pas de suppression/renommage massif.

### #78 — CZ-03 Sécurité
- AppSec : Auth/JWT/HMAC, CORS, validation, anti-fraude, tests 401/403.
- IAM/secrets : inventaire des permissions et noms de secrets uniquement.
- Livrable : matrice rôle/outil/environnement, revue individuelle des 27 fonctions SECURITY DEFINER, preuve d'inaccessibilité client des six tables RLS sans policy et corrections ciblées.
- Ne pas révoquer en bloc, modifier OWNER ou exposer des secrets.

### #77 — CZ-02 Supabase
- DBA : migrations, schéma, index FK et performances.
- Sécurité DB : RLS, grants, RPC et tests cross-user.
- QA données : replay local, pgTAP et restauration isolée.
- Livrable : réconciliation des 29 migrations locales vs 26 distantes, tests locaux, restauration sur base jetable et rollback. Production en lecture seule jusqu'au GO explicite.

### #79 — CZ-04 Backend et IA
- Backend : Edge Functions, contrats API, idempotence, quotas et intégrations.
- Architecte agents : registre, orchestrateur, leases, retries, verrous, adaptateurs et audit.
- Telegram : initData, deep links, bot et Mini App.
- Livrable : tests Deno/contrats, comparaison fonctions locales/distantes et prototype sandbox. Aucun shell/cloud/SQL général pour les agents.

### #80 — CZ-05 Frontend / Produit / QA
- React : App, OwnerStudio, navigation et responsive.
- UX : iPhone, Android, desktop et Telegram.
- QA produit : missions, vidéos, roue, cadeaux, portefeuille, parrainage et profil.
- Livrable : parcours avec comptes synthétiques, bundle sans secrets, rapport de défauts et PR ciblée. Ne pas modifier les données réelles.

### #81 — CZ-06 DevOps / conformité
- DevOps : environnements, workflows, observabilité, alertes, coûts et rollback.
- Cloud/IAM : Terraform plan et inventaire lecture seule, WIF minimal.
- Compliance : RGPD, âge, KYC/AML, géolocalisation et partenaire autorisé.
- Livrable : runbook par environnement, preuve de restauration reçue de #77, checklist de release et GO/NO-GO. Pas de ressource payante ni déploiement sans consentement.

## 4. Ordre d'exécution

| Vague | Priorité | Travaux | Sortie attendue |
|---|---|---|---|
| 0 | P0 | #75 gouvernance, #76 cartographie, triage PR historiques, garde-fous CI | Inventaire fiable et propriétaires uniques |
| 1 | P0 | #78 sécurité statique, #77 replay local + tests RLS/RPC, #79 contrats Edge | Tests locaux verts, aucun secret exposé |
| 2 | P1 | #79 runtime IA sandbox, #80 tests UI/Telegram, #77 restauration jetable | Preuves sécurité et parcours fonctionnels |
| 3 | P1 | #81 monitoring, coûts, staging isolé, conformité et rollback | Staging testé, budget approuvé, restore prouvé |
| 4 | P2 | corrections intégrées et non-régression | Critères de recette satisfaits |
| 5 | GO conditionnel | déploiement progressif | Approbation OWNER par environnement |

## 5. Déduplication des PR historiques

| PR | Périmètre | Décision de triage |
|---|---|---|
| #85 | Cahier des charges IA | Fusionnée ; exigences reprises ici |
| #83 | Replay migrations locales + pgTAP | Fusionnée ; conserver la preuve locale |
| #73 | Worker swarm stateless | Sous-lot #79 ; dépend runtime et leases validés |
| #71 | Inspecteur architecture et métiers dynamiques | Sous-lot #79 ; rebaser/retarget car empilée sur #67/#66 |
| #70 | Fondation OWNER consolidée | Candidat #79/#80 ; non mergeable au dernier relevé, comparer à #11/#60/#71/#73 |
| #60 et #59 | Control plane / documentation OWNER | Chevauchement #70/#85 ; extraire exigences uniques, pas de fusion parallèle |
| #11 | Agent OWNER général | Socle historique #79 ; comparer au runtime actuel |
| #31 et #30 | Administration intégrations et clés | #31 implémentation, #30 documentation ; rapprocher #78/#79 et du déploiement existant |
| #28 | Coffre de secrets / hardening | Sous-lot #78 ; migrations déjà présentes dans main à comparer |
| #35 et #32 | Consolidation development / préproduction | Branches divergentes ; comparer intégralement à main et #83 avant toute fusion |
| #39 et #8 | Préproduction Cloudflare | #39 piste Workers, #8 ancien fallback Pages ; choisir une stratégie sans déployer |
| #38 | Garde-fous opérations distantes / pronostics | Candidat #78/#79 ; comparer aux protections déjà dans main |
| #22 | Offerwall / récompenses et chargebacks | Sous-lot #79/#80 ; dépend ledger/idempotence et approbation fournisseur |
| #17 | Navigation Telegram / parrainage deep-link | Sous-lot #79/#80 ; dépend tests Telegram et contrat auth |
| #16 | Audit fournisseurs | Documentation d'appui #80/#81, pas une intégration runtime |

Aucune PR historique n'est fermée automatiquement dans cette vague. Examiner diff, commits, contenu déjà intégré et éléments uniques avant fermeture. Fermer uniquement après migration des éléments utiles et validation du propriétaire.

## 5 bis. Triage vérifié des branches historiques (lecture GitHub)

Les références et fichiers ont été relus le 2026-12-03. Les décisions ci-dessous complètent le triage initial ; elles ne ferment aucune PR et ne fusionnent aucune branche.

| PR | Base observée | État observé | Décision opérationnelle |
|---|---|---|---|
| #73 | `feat/owner-governance-inspector-stack-2026-12-02` (branche de #71) | Ouverte, mergeable vers sa base actuelle | PR empilée : ne pas fusionner séparément ; réconcilier avec #71 et les leases |
| #71 | `feat/owner-agent-atomic-task-leases-2026-12-02` | Ouverte, mergeable vers sa base actuelle | Fondation multi-agents/inspecteur, mais dépend de la migration leases ; rebase vers main seulement après extraction des commits utiles et tests |
| #70 | `main` | Ouverte, non mergeable | Agrégat OWNER concurrent ; comparer à #71/#73 et extraire uniquement les différences uniques |
| #60 | `main` | Ouverte, mergeable | Documentation control-plane + contrôle statique ; comparer le script et workflow à main avant extraction |
| #59 | `main` | Ouverte, mergeable | Documentation d'orchestration qui chevauche le cahier des charges #85 ; ne pas fusionner en doublon |
| #11 | `fix/stability-and-ci` | Ouverte, mergeable vers sa base actuelle | Ancien agent OWNER empilé ; ne pas fusionner avant comparaison avec le runtime actuel et #71 |
| #31 | `main` | Ouverte, non mergeable | Gestionnaire d'intégrations avec migration historique `20261202060000`; main contient déjà la migration active `20261202073354` et la fonction active v9 ; ne pas réintroduire l'ancienne migration |
| #30 | `main` | Draft, non mergeable | Documentation liée à #31 ; récupérer les exigences uniques seulement |
| #28 | `main` | Ouverte, mergeable | Contient un workflow Gitleaks et une politique de secrets utiles, mais aussi deux migrations de profil/RLS qui recouvrent l'historique déjà intégré ; extraire le scan et la documentation après revue/pinning des actions |
| #35 | `main` | Ouverte, non mergeable | Lot de préproduction ancien avec `config.toml`, migration initiale complète et ancienne migration d'intégration ; ne pas fusionner |
| #32 | `main` | Ouverte, non mergeable | Branche `development` divergente reprenant le lot historique de #35 ; ne pas fusionner en bloc |
| #39 | `preproduction/local-validation-2026-12-02` | Ouverte, mergeable vers sa base actuelle | Piste Worker staging isolé, mais empilée ; revoir actions non épinglées, cible et secret d'environnement avant retarget |
| #8 | `main` | Ouverte, mergeable | Ancienne piste Cloudflare Pages staging ; ne pas cumuler avec #39 sans décision d'hébergement |
| #38 | `feat/owner-idea-lab` | Draft, mergeable vers sa base actuelle | Garde-fous opérations distantes/pronostics ; comparer aux scripts et protections déjà présents dans main avant extraction |
| #22 | `main` | Ouverte, non mergeable | Offre Offerwall.GG distincte ; intégration non activée, callback/migration et idempotence à revoir avant toute adoption |
| #17 | `main` | Ouverte, non mergeable | Navigation Telegram/parrainage ; valider le flux complet avec initData signé côté serveur avant extraction |
| #16 | `main` | Ouverte, mergeable | Rapport fournisseur daté avec baseline ancienne (19 migrations) ; documentation de référence obsolète, ne pas fusionner telle quelle |

### Règles de consolidation

- Les statuts « mergeable » décrivent uniquement la possibilité de fusionner vers la base actuelle de la PR ; ils ne signifient pas que la PR est sûre ou prête pour `main`.
- Les PR empilées (#71/#73, #39, #38, #11) doivent être rebasées sur main dans un ordre explicite avant toute revue finale.
- Les migrations historiques qui ont un autre numéro mais le même objectif ne doivent jamais être réintroduites pour contourner l'historique distant.
- Pour #28, préserver éventuellement le workflow Gitleaks et les règles de secrets dans une PR autonome, avec actions épinglées et contrôles sur forks.
- Pour #31/#30, #70/#71/#73, #32/#35 et #8/#39, conserver un seul propriétaire par livrable et fermer les doublons seulement après extraction/validation des éléments uniques.
- Aucune fermeture automatique ni fusion de ces PR n'est autorisée par le présent triage.

## 6. Prévention des conflits

- Un responsable par domaine ; un seul éditeur actif par fichier.
- Réserver les zones partagées (migrations, workflows, manifestes, config Supabase) via issue/PR dédiée.
- Travaux parallèles d'abord sur dossiers distincts : docs, tests, frontend, Edge Functions, CI.
- Figurer les contrats API et dépendances migration avant de coder leurs consommateurs.
- Chaque PR déclare issue canonique, fichiers, dépendances, risques, tests exécutés et rollback.
- CZ-00 arbitre les conflits ; pas de cherry-pick ou fusion silencieuse.
- Les tâches sans secret, compte de test, budget ou décision requise restent BLOQUÉES.

## 7. Garde-fous production

- Supabase production : 26 migrations visibles ; dépôt : 29 fichiers SQL. Trois migrations supplémentaires restent non appliquées.
- Ne pas définir CASH_ZONE_MIGRATIONS_RECONCILED=true avant réconciliation, sauvegarde/restauration et dry-run approuvés.
- Pas de db push, apply_migration, setup/repair SQL ou déploiement Edge Functions sur production sans approbation distincte.
- Aucun changement de compte, rôle OWNER, portefeuille, solde, transaction, récompense, retrait, KYC ou donnée personnelle.
- Worker Cloudflare cash-zone : version 26, 100 % trafic au dernier relevé ; aucun déploiement dans ce plan.
- Poker argent réel et paiements restent désactivés tant que validation réglementaire française et partenaire autorisé ne sont pas établis.
- Pas de ressources cloud payantes, services facturables ou budgets augmentés sans consentement explicite.

## 8. État de départ et critères de terminé

Déjà validé : PR #82 stabilisation documentaire/CI ; PR #83 replay des 29 migrations et pgTAP en base locale jetable ; PR #85 cahier des charges IA fusionné. Supabase production était ACTIVE_HEALTHY avec 26 migrations au dernier relevé. Aucun changement de schéma distant n'a été appliqué par ces livraisons.

Encore à prouver : CI du main après PR #85 ; tests cross-user avec deux comptes jetables ; revue des 27 SECURITY DEFINER et des six tables RLS sans policy ; restauration isolée ; comparaison Edge Functions locales/distantes et secrets requis sans lire leurs valeurs ; parcours Web/iPhone/Android/Telegram ; staging et rollback ; conformité et budget fournisseur.

Le programme n'est terminé que si chaque issue canonique est clôturée avec PR fusionnée, contrôles verts, tests réellement exécutés, preuves et risques résiduels. Le GO production reste une décision distincte et explicite.