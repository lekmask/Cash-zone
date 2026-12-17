# CASH ZONE — registre de réconciliation technique
Date de contrôle : 8 décembre 2026
Branche de travail : audit/reconciliation-2026-12-08
Dépôt canonique : lekmask/Cash-zone
Projet Supabase : cash-zone (gsybqmxspsuvtypmhtwr), eu-west-3

> Nature du document : audit en lecture seule et plan de correction. Il ne constitue pas une autorisation de migration, de modification des données, de fusion ou de déploiement.

## 1. État observé

| Domaine | État observé | Conséquence |
|---|---|---|
| Migrations Supabase | 62 versions distantes | Source de vérité de l'état DB à la date du contrôle |
| Migrations Git | 70 fichiers SQL dans supabase/migrations | Inventaire local divergent ; ne pas pousser |
| Edge Functions | 16 fonctions actives | Le dépôt contient des fonctions non déployées |
| Registre agents | 57 enregistrements | 4 ACTIVE, 50 CONFIGURED, 3 PLANNED |
| Permissions agents | 618 entrées dans le registre des grants | Revue par agent, action, ressource et environnement requise |
| Tâches OWNER | 1 tâche REQUESTED | Le flux de tâches existe partiellement |
| Tables d'événements/runtime | owner_agent_task_events et owner_agent_runtime_runs absentes | Traçabilité runtime incomplète |
| CI / PR | PR #383 et #384 ouvertes en brouillon | Aucun merge automatique |

Détail du registre d'agents : 4 ACTIVE/enabled, 50 CONFIGURED/enabled, 1 PLANNED/disabled et 2 PLANNED/enabled. Les deux enregistrements PLANNED mais activés doivent être examinés avant tout déclenchement d'exécution. Un statut ACTIVE dans une table ne prouve pas une exécution réelle.

## 2. Migrations — blocage P0

Les 70 fichiers locaux et les 62 versions distantes ne doivent pas être comparés uniquement par le nombre ou le nom. Les historiques contiennent des versions renommées/aliasées et plusieurs fichiers locaux ajoutés après les snapshots de documentation.

Procédure obligatoire :
1. extraire les versions locales et distantes ;
2. établir une correspondance version ↔ nom ↔ fichier ;
3. comparer le SQL normalisé et les checksums disponibles ;
4. identifier chaque version locale déjà appliquée sous un autre nom ;
5. isoler les migrations locales absentes de la base ;
6. restaurer une sauvegarde dans un projet de test isolé ;
7. rejouer uniquement les migrations manquantes sur cet environnement isolé ;
8. obtenir une revue technique avant toute proposition de migration production.

Aucune migration, db push, reset ou écriture SQL de schéma n'a été exécutée.

## 3. Sécurité — constats Supabase Advisors

Constats de l'advisor de sécurité :
- 35 fonctions SECURITY DEFINER exécutables par authenticated ;
- 27 tables RLS activées sans politique ;
- protection des mots de passe compromis désactivée.

Ces avertissements ne sont pas tous des vulnérabilités confirmées. Les tables sans politique peuvent être volontairement fermées ; ne pas créer de politiques génériques. Les fonctions SECURITY DEFINER doivent être classées selon leur usage et leur contrôle réel (auth.uid, OWNER, AAL2, rôle serveur, search_path, grants effectifs).

Plan :
- extraire la définition complète et les grants des 35 fonctions ;
- identifier les fonctions administratives, financières, publiques et internes ;
- vérifier les contrôles d'identité dans le corps SQL ;
- vérifier les droits PUBLIC/anon/authenticated ;
- examiner séparément chaque politique RLS permissive ;
- préparer des corrections ciblées et tests négatifs ;
- activer la protection contre les mots de passe compromis après validation OWNER des paramètres Auth et du parcours utilisateur.

Aucune révocation de droits et aucun changement Auth n'ont été faits.

## 4. Runtime des agents

Constats :
- 57 agents inscrits ;
- 4 ACTIVE, 50 CONFIGURED, 3 PLANNED ;
- 618 entrées de permissions ;
- 1 tâche REQUESTED ;
- tables owner_agent_task_events et owner_agent_runtime_runs absentes ;
- les fonctions owner-agent-runtime, owner-agent-command et owner-agent-scheduler ne figurent pas dans les 16 Edge Functions actives ;
- owner-agent-worker existe, mais son activation dépend d'un coupe-circuit serveur dont la valeur n'a pas été lue.

Actions préparatoires :
1. établir le manifeste canonique des agents ;
2. comparer chaque agent aux permissions effectives et aux fonctions déployées ;
3. expliquer les 2 agents PLANNED/enabled=true ;
4. définir les transitions d'état, leases, retries, heartbeat et idempotence ;
5. concevoir les tables d'événements et de runs en migration additive ;
6. tester le flux en staging avec permissions minimales et kill-switch.

Ne pas activer automatiquement les profils CONFIGURED ou PLANNED.

## 5. Pull requests ouvertes

- PR #383 — dossier CERVEAU 2 : https://github.com/lekmask/Cash-zone/pull/383
- PR #384 — cahier des charges consolidé : https://github.com/lekmask/Cash-zone/pull/384

Les deux PR sont en brouillon. Le dossier #383 indique lui-même que le runtime n'est pas prêt à être activé et que la dérive des migrations bloque la mise en service. Une phrase d'autorisation figurant dans un document du dépôt n'est pas une autorisation OWNER actuelle.

## 6. Périmètre produit faisant foi

Appliquer les décisions du 5 décembre 2026 :
- Telegram Mini App comme interface principale ; bot documenté : @Czfr65bot (liaison BotFather/OWNER à confirmer).
- Missions, événements vidéo partenaires vérifiés, roue, parrainage, portefeuilles FREE/POKER/REWARD.
- Bonus OWNER de 30 % uniquement sur revenus bruts éligibles effectivement encaissés et rapprochés ; définition comptable détaillée encore requise.
- Poker gratuit conservé ; poker réel, retraits et jeux d'argent bloqués jusqu'aux validations réglementaires, opérateur, pays, KYC/AML, jeu responsable et paiements.
- Cartes cadeaux et applications natives hors périmètre.
- Web autonome, pronostics IA et assistant IA utilisateur gelés.
- Bases CASH ZONE et CENTRAL BLUMP indépendantes ; communication par interface serveur autorisée uniquement.

## 7. Ordre de correction

P0 — correspondance des migrations et sauvegarde restaurable.
P0 — revue des 35 SECURITY DEFINER et des grants effectifs.
P0 — analyse des 2 agents PLANNED mais enabled=true.
P1 — manifeste canonique et modèle de tâches/événements idempotent.
P1 — tests de sécurité RLS et Auth.
P1 — runtime Edge en staging, sans activation production.
P2 — passerelle inter-systèmes, tests anti-rejeu et accusés de réception.
P2 — recette, revue humaine, puis décision de publication.

## 8. Actions interdites sans approbation OWNER explicite

- migration, reset, db push, écriture sur la base de production ;
- modification de solde, portefeuille, identité, rôle, permission ou statut d'agent ;
- activation du scheduler/worker ou retrait du kill-switch ;
- fusion de PR, publication, déploiement ou configuration d'un secret ;
- suppression ou réécriture d'historique, table, fichier ou migration.

## 9. Preuves à conserver

À chaque nouvelle passe, enregistrer : date UTC, projet, branche/commit, versions de migration, nom de fonction, grants, résultat de tests, liens de PR et approbation OWNER associée. Ne jamais enregistrer de secret, jeton, clé privée ou contenu personnel.


## 10. Comparaison exacte des versions locales/distantes (8 décembre)

Comparaison effectuée par préfixe de version (14 chiffres), pas seulement par comptage :
- 70 fichiers SQL locaux ;
- 62 versions dans l'historique Supabase ;
- 20 fichiers locaux dont la version n'existe pas dans l'historique distant ;
- 12 versions distantes sans fichier local portant exactement le même préfixe.

### Fichiers locaux absents de l'historique distant par version
```
20261203080000_owner_research_worker.sql
20261203120000_offerwall_gg_rewards.sql
20261204170000_owner_rpc_require_aal2.sql
20261204193000_owner_agent_scheduler_run_ledger.sql
20261205010000_secure_wheel_randomness.sql
20261205020000_blomp_multi_account_manager.sql
20261205030000_user_assistant_quota.sql
20261205030100_prediction_runs_history.sql
20261205090000_022_complete_user_profiles.sql
20261205170000_owner_architecture_live_config.sql
20261205170100_assistant_cloud_history.sql
20261205180000_assistant_foreman_chat.sql
20261205190000_enable_rls_scoped_realtime_sync.sql
20261205200000_align_owner_task_categories.sql
20261205210000_harden_owner_agent_lease_nulls.sql
20261205240000_owner_agent_orchestration_runtime.sql
20261205250000_owner_task_transitions.sql
20261205270000_guard_missing_poker_wallet.sql
20261205280000_reconcile_agent_manifest_registry.sql
20261206010000_ayet_chargeback_idempotency.sql
```

### Versions distantes sans fichier local de même version
```
20261205003455 secure_wheel_randomness_20261205
20261205010637 blomp_multi_account_manager_20261205
20261205020928 user_assistant_quota_20261205
20261205020930 prediction_runs_history_20261205
20261205151628 complete_user_profiles_022
20261205160854 owner_architecture_live_config
20261205161642 assistant_cloud_history
20261205162536 assistant_foreman_chat
20261205165504 enable_rls_scoped_realtime_sync
20261205234948 freeze_ai_orchestration_structure
20261205235728 freeze_owner_specialist_roster
20261206000122 owner_architecture_inspector_readonly
```

Plusieurs noms suggèrent des correspondances fonctionnelles (par exemple secure_wheel_randomness, assistant_cloud_history et assistant_foreman_chat), mais elles ne sont PAS validées sans comparaison du SQL exact. Les deux migrations de gel et la migration inspector_readonly n'ont pas de fichier local identifié par version. Les migrations locales non présentes sur le distant ne doivent pas être appliquées automatiquement : certaines peuvent être déjà appliquées sous un autre numéro, d'autres peuvent être réellement en attente ou incompatibles.

**Prochaine action technique :** comparer le contenu de chaque fichier local à la migration distante correspondante à partir d'une source restaurable (backup/staging) et produire une table de correspondance version/nom/hash. L'historique Supabase ne fournit pas à lui seul le contenu SQL appliqué. Tant que cette preuve n'existe pas, aucune migration de production.


## 11. Revue ciblée des alertes SECURITY DEFINER et RLS

Requête directe sur les privilèges effectifs et les définitions de fonctions :
- 35 fonctions SECURITY DEFINER exécutables par authenticated ;
- 0 de ces 35 fonctions exécutables par anon ;
- les 35 ont un search_path défini ;
- 15 contiennent un contrôle is_owner(), 4 un contrôle is_owner_aal2() direct et 31 utilisent auth.uid() directement.

La fonction public.is_owner() vérifie l'identité via auth.uid(), l'appartenance OWNER et le claim AAL2. public.is_privileged() délègue à public.is_owner(). Ainsi, les fonctions OWNER qui appellent ces helpers héritent de ce contrôle, même si le texte is_owner_aal2() n'apparaît pas directement dans chaque fonction.

Échantillon des chemins métier contrôlés :
- portefeuilles/conversion FREE→POKER : auth.uid() et wallets filtrés sur l'utilisateur courant ; facteur de conversion codé à 2 ;
- retrait : auth.uid(), juridiction, état de conformité, vérifications d'âge/KYC si requises, solde REWARD ;
- roue : auth.uid(), configuration, limites quotidiennes et attribution serveur ;
- mission : auth.uid(), mission active et statut de soumission ;
- messagerie : expéditeur courant et destinataire identifié par handle ; lecture marquée uniquement par le destinataire ;
- juridiction : public.set_user_jurisdiction() appelle is_privileged(), qui appelle is_owner() et donc AAL2.

Sur les 27 tables publiques RLS sans politique signalées par l'advisor, la vérification des grants effectifs donne : 0 grant anon, 0 grant authenticated et 141 grants service_role cumulés. Elles ne sont donc pas exposées aux rôles clients via les privilèges SQL observés. L'absence de politiques paraît cohérente avec une fermeture volontaire, mais doit rester documentée et testée.

Conclusion limitée : aucun accès anon n'a été observé pour les 35 fonctions ou les 27 tables examinées. Cela ne remplace pas des tests négatifs sur les 35 corps de fonctions, les chemins d'erreur, les rôles applicatifs, les appels RPC et les politiques permissives multiples. Ne pas révoquer massivement EXECUTE et ne pas créer de politiques RLS par défaut.


## 12. Vérification des agents PLANNED activés et de leurs grants

Deux lignes ont `runtime_status=PLANNED` et `enabled=true` :
- `automation` — Chef d'orchestre des tâches, profil `workflow_orchestrator` ;
- `webhook-guardian` — Gardien des webhooks partenaires, profil `webhook_validation_readonly`.

Grants de `automation` : `audit.read`, `memory.read.own`, `memory.write.own`, `tools.catalog.read`, `tools.invoke.read`, `workflow.run`. Le catalogue classe `workflow.run` comme risque medium et n'exige pas actuellement une approbation OWNER.
Grants de `webhook-guardian` : `audit.read`, `tools.catalog.read`, `tools.invoke.read`.

Les 618 grants observés sont classés : 203 low / sans approbation et 415 medium / sans approbation. Aucun grant high ou critical n'a été observé dans cette agrégation.

**Risque opérationnel à traiter :** `automation` est marqué PLANNED mais activé et dispose de `workflow.run` ainsi que `memory.write.own`. Même si aucun runtime actif n'a été démontré, cette combinaison doit être explicitement revue par OWNER avant qu'un worker ou scheduler puisse consommer ce registre. Ne pas modifier le statut ou les grants dans cette passe, car le registre et le catalogue sont verrouillés et toute modification requiert une migration revue et approuvée.


## 13. Advisors performance/health (8 décembre)

CASH ZONE :
- 13 clés étrangères sans index couvrant ;
- 50 tables sans clé primaire signalées, toutes issues du schéma de sauvegarde `cashzone_backup_20261204_01` dans les exemples vérifiés ;
- 20 index signalés inutilisés ;
- 17 groupes de politiques permissives multiples ;
- aucun finding Health Advisor à cette date.

Les 50 tables de backup ne doivent pas recevoir de clés primaires ou être modifiées automatiquement : elles peuvent constituer une sauvegarde historique. Les index inutilisés ne doivent pas être supprimés sans période d'observation et plan de retour arrière. Les 17 groupes de politiques nécessitent une analyse de l'union réelle des prédicats avant toute modification.



## 14. Actualisation complémentaire — 9 décembre 2026

Contrôle en lecture seule effectué le 9 décembre 2026. La PR #385 a été relue : elle reste ouverte, en brouillon, non fusionnée, cible `main`, branche `audit/reconciliation-2026-12-08`, head `f14d31a339b5842e874f9b7f4610e153da2e089a`.

### 14.1 État exact du registre des agents

Requête directe sur `public.ai_agent_registry` :
| runtime_status | enabled | nombre |
|---|---:|---:|
| ACTIVE | true | 4 |
| CONFIGURED | true | 50 |
| PLANNED | false | 1 |
| PLANNED | true | 2 |

Total : 57 enregistrements. Les deux lignes `PLANNED/enabled=true` sont un écart de configuration à expliquer avant toute activation du runtime. Cela ne prouve pas qu'un worker est en cours d'exécution.

Le registre de réconciliation PR #385 rapporte également 618 entrées de grants (203 low sans approbation et 415 medium sans approbation), 1 tâche OWNER `REQUESTED`, et l'absence des tables `owner_agent_task_events` et `owner_agent_runtime_runs`. La valeur du coupe-circuit serveur de `owner-agent-worker` n'a pas été lue lors de ce contrôle complémentaire.

### 14.2 État de l'exécution IA et des prédictions

- Une tâche OWNER en statut `REQUESTED` est rapportée dans le registre.
- Aucune ligne de résultat dans `prediction_runs` n'a été observée lors de la requête de contrôle précédente.
- Les statuts d'un registre d'agents ne suffisent pas à démontrer qu'un agent a exécuté un travail réel.
- Ne pas déclencher `automation`, scheduler ou worker ; examiner d'abord les deux profils PLANNED activés et leurs permissions, notamment `workflow.run`.

### 14.3 Pull requests et documents de périmètre

Les PR #337, #362, #370, #377, #378, #379, #380, #381, #383, #384 et #385 ont été retrouvées ouvertes et en brouillon lors de l'inventaire. La PR #385 est le registre d'audit ; les PR #383/#384 définissent des propositions de runtime et de périmètre produit, non des fonctionnalités déjà publiées.

Le document de décision sur `main` du 5 décembre présente un périmètre qui diverge de plusieurs demandes antérieures :
- bot `@Czfr65bot` dans le document, alors que le bot précédemment demandé était `@Agent_cashbot` ;
- Telegram Mini App principale ;
- web autonome, cartes cadeaux, pronostics IA et assistant utilisateur indiqués comme gelés ou hors périmètre ;
- bonus OWNER de 30 % sur revenus bruts éligibles effectivement encaissés et rapprochés, alors que la formule initialement demandée reste à clarifier.

Ces écarts sont conservés comme décisions à arbitrer. Ils ne constituent pas une autorisation de supprimer des fonctionnalités ou des données existantes. Poker réel et retraits restent bloqués jusqu'aux validations réglementaires, opérateur, juridiction, KYC/AML, jeu responsable et paiements.

### 14.4 Sécurité — interprétation et actions

Les constats précédemment relevés restent à traiter : 35 fonctions SECURITY DEFINER exécutables par authenticated, 27 tables RLS sans policy, 50 tables sans clé primaire (exemples identifiés dans le schéma de sauvegarde), 13 clés étrangères sans index couvrant, 20 index signalés inutilisés, 17 groupes de policies permissives multiples et protection contre les mots de passe compromis désactivée.

La revue précédente des grants indiquait 0 grant anon et 0 grant authenticated sur les 27 tables publiques RLS sans policy, avec 141 grants service_role cumulés. Cela appuie l'hypothèse d'un schéma fermé côté clients, mais ne remplace pas les tests négatifs sur les RPC, les fonctions et les prédicats de policies.

Ne pas ajouter de policies génériques, ne pas révoquer massivement EXECUTE, ne pas modifier les tables de sauvegarde et ne pas activer la protection Auth sans revue de configuration et validation OWNER.

### 14.5 Décisions produit à conserver

Les éléments suivants restent dans le registre global comme exigences antérieures à ne pas perdre : web autonome, deux catalogues de cartes cadeaux, pronostics IA sport/météo, assistant USER, bot `@Agent_cashbot`, missions, vidéos partenaires, roue, parrainage, portefeuilles FREE/POKER/REWARD, et budget cible inférieur à 10 000 €. Ils sont en divergence avec le périmètre proposé dans le document du 5 décembre et doivent être arbitrés avant d'être considérés comme inclus dans la version de livraison.

Décisions métier antérieures à préserver :
- Bonus OWNER basé sur les revenus bruts générés ; la définition exacte du 30 % (revenu généré, encaissé, éligible, net ou brut) reste à formaliser.
- Conversion FREE/POKER : facteur 2.
- Retraits : les deux modalités envisagées.
- Poker : modes gratuit et réel, ce dernier conditionné à un partenaire et à la conformité.
- Roue configurable par OWNER.
- Parrainage calculé en pourcentage des revenus générés par le filleul.
- Minimum de retrait à définir.

### 14.6 Ordre de travail actualisé

P0 : cartographie des 70 fichiers locaux et 62 versions distantes ; sauvegarde restaurable ; revue ciblée des 35 SECURITY DEFINER ; explication des deux agents PLANNED/enabled=true ; vérification du coupe-circuit sans le modifier.

P1 : manifeste canonique agents/grants ; modèle de tâches et événements idempotent ; contrôles Auth/AAL2 ; tests RLS ; runtime isolé et désactivé en production.

P2 : arbitrage documenté du périmètre produit et du bot Telegram ; tests Mini App iPhone ; passerelle inter-projets ; parcours missions/roue/wallets ; revue conformité des retraits et du poker.

P3 : recette OWNER, revue de PR, approbation explicite puis seulement proposition de publication.

Aucun changement de base, permission, solde, identité, statut d'agent, secret, fonction déployée, worker, scheduler, fusion ou déploiement n'a été effectué pendant cette actualisation. Seul ce registre documentaire sur la branche d'audit est mis à jour.


## 15. Contrôle de cohérence complémentaire — 9 décembre 2026 (relecture)

Relecture directe du dépôt, de la pull request documentaire et de l'historique Supabase le 9 décembre 2026.

- Projet : lekmask/Cash-zone
- Migrations distantes : 62 (liste relue directement dans Supabase)
- PR documentaire : #385, état `open`, `draft=true`, `merged=false`, cible `main`.
- Branche d'audit : `audit/reconciliation-2026-12-08`
- SHA de tête de PR relu : `870ec7130968b2fac2b5e9af0ff4dbe7eda3f7dc`
- Écart corrigé : la section précédente du registre mentionnait le SHA de tête f14d31a339b5842e874f9b7f4610e153da2e089a, alors que la lecture directe actuelle de la PR retourne 870ec7130968b2fac2b5e9af0ff4dbe7eda3f7dc. Le SHA actuel de la PR fait foi.

Cette relecture confirme que le dossier reste une proposition documentaire en attente de revue OWNER. Aucun merge, déploiement, changement SQL, changement de permission, modification de solde, activation d'agent, démarrage de worker ou changement de secret n'a été exécuté. Les constats de sécurité et les écarts techniques déjà listés restent ouverts jusqu'à preuve de correction et tests dédiés.


## 16. Recontrôle horodaté — 9 décembre 2026, 01:21 CET

Relecture en direct de GitHub et Supabase : PR #385 `open`, `draft=true`, `merged=false`, base `main`, branche `audit/reconciliation-2026-12-08`, head `7e162b591100c35961c4d8d592d108f1446936fa`. Historique Supabase : 62 migrations, liste des versions relue. Requête SQL sur `public.ai_agent_registry` : ACTIVE/enabled 4, CONFIGURED/enabled 50, PLANNED/disabled 1, PLANNED/enabled 2 (57 lignes au total).

L'écart `PLANNED/enabled=true` demeure présent ; aucune activation/désactivation n'a été effectuée. La cartographie antérieure de 70 fichiers locaux contre 62 versions distantes reste un constat de registre et doit être prouvée par comparaison SQL complète ; elle ne justifie aucune application automatique. Les risques de sécurité précédemment documentés restent à vérifier par tests ciblés.

Aucune migration, écriture SQL, modification de grants, statut d'agent, solde, identité, secret, worker, scheduler ou déploiement n'a été exécuté pendant ce contrôle. Mise à jour documentaire seulement.


## 17. Commande globale — audit transversal du 9 décembre 2026, 01:25 CET

Contrôles indépendants exécutés en parallèle, en lecture seule : statut projet Supabase, migrations, Edge Functions, Database Linter, comptages SQL ciblés, inventaire GitHub des PR ouvertes et relecture du registre.

### État d'infrastructure et runtime
- Projet Supabase `cash-zone` : `ACTIVE_HEALTHY`, région `eu-west-3`, PostgreSQL 17.12.0.002.
- 62 migrations distantes listées et identifiées. Cela ne valide pas leur correspondance avec les 70 fichiers SQL locaux ; comparaison par contenu/hash toujours requise.
- 16 Edge Functions actives. Certaines ont `verify_jwt=false` (`link-owner-telegram`, `owner-architecture-inspector`, entre autres) : cela impose une revue des contrôles d'authentification applicatifs, mais ne prouve pas à lui seul une vulnérabilité. Les sources de `link-owner-telegram` montrent une validation Telegram initData HMAC avec contrôle de fraîcheur ; `owner-architecture-inspector` doit faire l'objet d'une revue complète de son secret/contrôle OWNER et de son AAL2.
- `owner-agent-worker` v7 est déployé avec `verify_jwt=true`. Son code contient un coupe-circuit serveur `OWNER_AGENT_ENABLED` qui doit valoir exactement `true` pour continuer ; la valeur réelle du secret n'a pas été consultée et aucun worker n'a été déclenché.
- Registre agents : ACTIVE/enabled 4 ; CONFIGURED/enabled 50 ; PLANNED/disabled 1 ; PLANNED/enabled 2. Les deux lignes planifiées activées restent une anomalie à expliquer, sans changement de statut.
- `prediction_runs` : 0 ligne. Les capacités Edge déployées ne démontrent donc pas qu'un historique de prédictions est effectivement produit.

### Database Linter — contrôles complets
- 35 fonctions SECURITY DEFINER exécutables par authenticated (warning) : audit fonction par fonction nécessaire, particulièrement les fonctions de conversion FREE/POKER, configuration de roue, quota, messages et opérations OWNER.
- Protection Auth contre les mots de passe compromis désactivée (warning).
- 27 tables RLS sans policy (information) ; ne pas ajouter de policy générique. Vérifier leur intention backend-only et les grants réels.
- 17 groupes de policies permissives multiples (warning), 50 tables sans clé primaire (information), 13 clés étrangères sans index couvrant et 20 index inutilisés.
- Vérifications security, performance et health : statut `complete`.

### GitHub
- Inventaire de recherche : 58 PR ouvertes dans la première page/limite de recherche retournée ; 58 résultats, à traiter comme inventaire de travail et non comme total historique garanti.
- Principaux dossiers récents : #385 réconciliation, #384 spécification, #383 CERVEAU 2, #381 runtime assistant, #380 orchestration observe-only, #379 AAL2, #378 blocages, #377 mobile, #370 audit Supabase, #362 commandes et barrières.
- PR #385 : ouverte, brouillon, non fusionnée, mergeable=true, branche `audit/reconciliation-2026-12-08`, head `8a1383f897e610d828ced22e02165f4e424cf8cc`.

### RSI et périmètre global
La recherche des dépôts GitHub installés pour un dépôt explicitement RSI/finance dashboard n'a retourné aucun dépôt. Cela ne prouve pas qu'aucun fichier ou projet RSI n'existe ailleurs ; l'interface et les sources de données doivent être retrouvées. Ne pas inventer de prix, de portefeuille OKX ni de valeur RSI.

### Priorités et validations OWNER
P0 : (1) comparer les 70 fichiers SQL locaux aux 62 migrations par hash/contenu ; (2) analyser les 35 fonctions SECURITY DEFINER et leurs grants ; (3) examiner les 2 agents PLANNED/enabled=true ; (4) auditer complètement les fonctions Edge sans vérification JWT intégrée et les contrôles d'authentification applicatifs ; (5) examiner le coupe-circuit du worker sans le modifier.

P1 : revue des 17 groupes de policies, des 27 tables RLS sans policy, des tables sans PK, contrats de tâches/events, AAL2, anti-rejeu et passerelle inter-projets.

P2 : arbitrer le périmètre produit divergent, retrouver le projet RSI et vérifier l'interface mobile/Telegram.

P3 : tests isolés, tests négatifs, recette OWNER et approbation avant toute fusion/publication.

Aucune migration, écriture SQL, modification de grants, statut d'agent, solde, identité, secret, configuration Auth, worker, scheduler, fusion ou déploiement n'a été exécuté. Cette section est documentaire seulement.


## 17. Exécution de la commande multi-actions — contrôle consolidé du 9 décembre 2026

### Infrastructure et migrations
- Supabase `cash-zone` : `ACTIVE_HEALTHY`, région `eu-west-3`, PostgreSQL 17 ; 62 migrations distantes.
- 16 Edge Functions présentes et `ACTIVE`. La présence d'une fonction `owner-agent-worker` ne prouve pas qu'un worker est en exécution continue.
- Inventaire SQL relu : 61 tables du schéma `public`, toutes avec RLS activée.
- Registre des agents relu : 57 entrées ; répartition précédemment vérifiée : 4 ACTIVE/enabled, 50 CONFIGURED/enabled, 1 PLANNED/disabled et 2 PLANNED/enabled. Les deux états PLANNED mais activés restent une anomalie à examiner, sans modification.
- 1 tâche dans `public.owner_agent_tasks` (état détaillé à vérifier avant toute action).

### Sécurité
- Supabase Advisor : 27 constats INFO `rls_enabled_no_policy` sur tables publiques ; RLS est activée, mais aucune politique n'est définie pour ces tables. Vérifier si leur accès direct est voulu ; ne pas créer de politiques génériques.
- Supabase Advisor : 35 fonctions `SECURITY DEFINER` signalées comme exécutables par `authenticated`. Revue des définitions SQL, grants, `search_path`, contrôle d'identité/OWNER/AAL2 et tests négatifs requise. Aucune révocation appliquée.
- Health Advisor : aucun constat retourné.

### GitHub et CI
- PR #385 : ouverte, brouillon, non fusionnée, 1 fichier modifié ; tête relue : `d001251c17e52dd3c6295b624046b912cc995fc9`.
- Secret scan #542 : succès.
- Quality checks #5022 : succès.
- Workflow nommé `Deploy Cash Zone to GitHub Pages` #1613 : build et contrôles réussis, artefact préparé ; étape `Publish to GitHub Pages` explicitement `skipped`. Donc aucune publication Pages n'a été réalisée par ce run.
- Le README `main` indique l'accès Telegram Mini App `@Czfr65bot` et reporte le site autonome ; cette source diffère des anciennes notes de projet mentionnant `@Agent_cashbot`. Identité du bot à faire confirmer par OWNER avant toute modification.

### Hébergement
- Projet Vercel `cash-zone` identifié.
- Déploiement production le plus récent consulté : état `ERROR`, code `git_info_fail`, commit source `57b621b470c776ba66cacc00302eefe2ea4d4242`. Les événements de build consultables étaient vides ; cause profonde non établie.
- Des déploiements antérieurs sont `READY`. Aucun rollback, relance, promotion ou déploiement n'a été exécuté.

### État et prochaines actions
- CZ-01 reste ouvert : 70 fichiers SQL locaux contre 62 migrations distantes selon le registre ; comparaison exacte des contenus, versions, alias et checksums non terminée.
- Examiner les deux entrées `PLANNED/enabled=true` et confirmer la valeur réelle du coupe-circuit avant toute activation du runtime.
- Revoir les 35 fonctions SECURITY DEFINER et les 27 tables sans politiques ; classer fonctions financières/OWNER, appels utilisateurs et appels internes.
- Vérifier les sauvegardes hors site et effectuer uniquement un test de restauration dans un projet isolé.
- Vérifier la Mini App Telegram, les validations serveur de signature et le bot officiel ; ne pas supposer que le nom de bot des anciennes notes est encore celui du dépôt.
- RSI et le cahier des charges complet restent des travaux de réconciliation documentaire ; aucune preuve suffisante ici pour les déclarer implémentés.

Aucune migration, écriture métier, modification de solde, permission, identité, secret, statut d'agent, configuration Auth, worker, scheduler, publication, fusion ou déploiement n'a été exécuté pendant cette passe. Document de suivi uniquement.


## 18. Actualisation globale — 9 décembre 2026, 01:36 CET

Recontrôle direct des sources connectées. Projet Supabase `cash-zone` : `ACTIVE_HEALTHY`, PostgreSQL 17, région `eu-west-3`. Historique distant : 62 migrations. Le relevé antérieur identifie 70 fichiers SQL locaux ; comparaison par contenu et checksums non achevée. 16 fonctions Edge ACTIVE au relevé précédent ; présence déployée ne prouve pas l'exécution permanente d'un worker.

Registre agents : 57 entrées, 4 ACTIVE/enabled, 50 CONFIGURED/enabled, 1 PLANNED/disabled, 2 PLANNED/enabled. Les deux dernières restent des anomalies de configuration à examiner, sans changement. Supabase Advisor relu : 27 INFO `rls_enabled_no_policy`, 35 WARN `authenticated_security_definer_function_executable`. Health Advisor : aucun finding. Les 35 fonctions et les tables sans politique doivent être revues individuellement ; aucune révocation ni politique ajoutée.

PR #385 : toujours OPEN, DRAFT, non fusionnée, 1 fichier modifié ; tête actuelle relue avant cette actualisation : `5c079387bc10bae496e62e607106f87fbe8a2365`. Le SHA de tête peut évoluer après ce commit documentaire ; relire la PR pour le SHA courant.

CI connu : secret scan et quality checks précédemment réussis ; workflow GitHub Pages a préparé un artefact mais l'étape Publish était SKIPPED. Ne pas considérer cela comme une publication réussie. Vercel : projet `cash-zone` identifié. Dernier déploiement production consulté : `ERROR`, code `git_info_fail`, source commit `57b621b470c776ba66cacc00302eefe2ea4d4242`. Des déploiements antérieurs sont READY. Cause racine non établie, aucun rollback/relance/publication.

Discordance Telegram à arbitrer par OWNER : le README main mentionne `@Czfr65bot`, les notes de projet antérieures `@Agent_cashbot`. Ne modifier aucun bot ni secret avant confirmation.

CZ-01 reste OUVERT. Vérifier les deux agents PLANNED/enabled, les 35 fonctions privilégiées, les 27 tables RLS sans politique, la restauration de sauvegarde en environnement isolé, l'authentification Telegram et les validations serveur. RSI et la conformité produit restent non vérifiés dans cette passe.

Aucune migration, écriture métier, modification de solde, permission, identité, secret, statut d'agent, worker, scheduler, publication, fusion ou déploiement effectué. Cette actualisation porte uniquement sur le registre documentaire.


## 19. Audit approfondi — 9 décembre 2026, 01:36–02:10 CET

### CZ-01 — réconciliation des migrations
- Supabase distant : 62 versions. Le dossier `supabase/migrations` sur `main` contient 70 fichiers SQL.
- Le manifeste `supabase/migrations/remote-history.json` a été capturé le 5 décembre 2026 : il ne contient que 59 versions et s'arrête à `20261205165504`. Il est obsolète de trois versions.
- Les 59 entrées du manifeste trouvent chacune un fichier local attendu selon la règle version/nom ou l'alias explicite du manifeste. Cela confirme le mapping de noms, pas l'identité des corps SQL.
- Les 11 fichiers locaux hors manifeste sont : `20261203080000_owner_research_worker.sql`, `20261203120000_offerwall_gg_rewards.sql`, `20261204170000_owner_rpc_require_aal2.sql`, `20261204193000_owner_agent_scheduler_run_ledger.sql`, `20261205200000_align_owner_task_categories.sql`, `20261205210000_harden_owner_agent_lease_nulls.sql`, `20261205240000_owner_agent_orchestration_runtime.sql`, `20261205250000_owner_task_transitions.sql`, `20261205270000_guard_missing_poker_wallet.sql`, `20261205280000_reconcile_agent_manifest_registry.sql`, `20261206010000_ayet_chargeback_idempotency.sql`.
- Les trois versions distantes absentes du manifeste sont `20261205234948 freeze_ai_orchestration_structure`, `20261205235728 freeze_owner_specialist_roster`, `20261206000122 owner_architecture_inspector_readonly`. Une comparaison SQL normalisée ciblée avec les 11 fichiers locaux hors manifeste n'a trouvé aucune correspondance exacte. Il reste à vérifier si une source équivalente existe parmi les 59 fichiers déjà mappés.
- Le script `verify-migration-history.mjs` contrôle les noms et le mapping, mais précise qu'il ne certifie pas les checksums SQL. CZ-01 reste OUVERT : actualiser le manifeste, comparer les 62 corps SQL avec les sources locales et isoler les 11 versions locales non réconciliées avant toute proposition. Ne pas pousser ces migrations.

### SEC-01 — fonctions SECURITY DEFINER et permissions
- Inventaire SQL : 55 fonctions `SECURITY DEFINER` dans `public`, dont 35 exécutables par `authenticated`, 0 par `anon`. Les 55 ont un `search_path` explicitement défini.
- Le helper `is_owner()` vérifie le rôle OWNER et le claim JWT `aal2`. `is_privileged()` délègue à `is_owner()`. Les fonctions sensibles OWNER inspectées (ajustement de portefeuille, gestion de rôles, revue des retraits, missions et catalogue) s'appuient sur ce contrôle.
- Les 27 tables signalées `rls_enabled_no_policy` ont été contrôlées : aucun droit direct SELECT/INSERT/UPDATE n'est accordé à `anon` ou `authenticated` sur ces tables sans policy. Ces alertes INFO ne prouvent donc pas une exposition directe.
- Point de vigilance majeur : `simulate_poker_deposit` est exécutable par un utilisateur authentifié et crédite son portefeuille POKER de montants de démonstration (100, 500 ou 1 000), avec métadonnées `simulation=true` et `payment_processed=false`. Ce mécanisme doit rester strictement démonstratif et ne jamais être assimilé à un dépôt réel, à un revenu ni à un solde retirable.
- `join_poker_table` vérifie les paramètres de conformité de juridiction, d'autorisation, d'âge et de KYC. Cela ne prouve pas l'existence d'un partenaire agréé, d'un contrôle KYC indépendant ni d'une autorisation légale de jeu en argent réel. Poker réel reste bloqué jusqu'à validation réglementaire et partenaire.
- Aucune révocation de grant, modification de fonction, de policy ou de solde n'a été effectuée. Revue des tests négatifs et du parcours KYC/AML encore requise.

### AG-01 / RT-01 — agents, tâches et worker
- Registre : 57 agents ; 4 ACTIVE/enabled, 50 CONFIGURED/enabled, 2 PLANNED/enabled (`automation`, `webhook-guardian`), 1 PLANNED/disabled (`cash-zone-progress-worker`). Les deux entrées PLANNED mais enabled=true sont des incohérences de statut/configuration à faire arbitrer par OWNER ; aucune activation n'a été tentée.
- `owner_agent_tasks` contient une tâche `REQUESTED` : audit des éléments cliquables, affectée à `owner-control-agent`, priorité 1000, tentative 0/3, sans verrou ni date de démarrage. Elle n'est pas en cours d'exécution.
- `owner-agent-worker` est une Edge Function ACTIVE ; cela ne prouve pas un scheduler actif ni un worker en fonctionnement continu. Ne pas déclencher ni activer sans validation.

### VERCEL-01 — diagnostic sans déploiement
- Déploiement CASH de production `dpl_7rNSviTkLgDKikYU7RQQadXwZLZP` : `ERROR / git_info_fail`, source `main`, commit `57b621b470c776ba66cacc00302eefe2ea4d4242`.
- Le commit existe bien dans GitHub. Les événements de build retournés sont vides.
- Le contexte Git Vercel du compte retourne `linkedProjects: []`. C'est un indice de liaison Git/projet absente ou non remontée, pas une preuve suffisante de cause racine. Le projet Vercel indique `live=false`.
- Aucun redéploiement, changement de liaison, variable, alias ou domaine effectué.

### TEST-01 / CI — preuves non destructives
- PR #385, tête `eebe3e650852f9a6396b4c91f4735011257eab21`, toujours OPEN/DRAFT/non fusionnée.
- Quality checks run `48197595522` : success ; build, smoke checks, garde-fous wallet, sécurité des adapters IA, validation de baseline migration, type-check Edge Functions et vérifications UX terminés avec succès.
- Secret scan run `48197595526` : success.
- GitHub Pages run `48197595547` : build et artefact préparé avec succès, mais étape `Publish to GitHub Pages` SKIPPED. Il n'y a donc pas de preuve de publication.
- Ces tests CI ne prouvent pas la conformité réelle du poker ni la réussite de transactions financières.

Aucune migration, donnée métier, solde, permission, identité, secret, statut d'agent, worker, déploiement, publication, domaine, alias ou fusion n'a été modifié pendant cet audit.


## 20. Complément de comparaison SQL — 9 décembre 2026

- Comparaison du contenu SQL distant `supabase_migrations.schema_migrations.statements` avec les 59 fichiers locaux associés par `remote-history.json` : **59/59 correspondances confirmées après normalisation** (commentaires et espaces ignorés, séparateurs dollar-quote canonisés). Pour `20261202003642_add_ayet_rewards_integration.sql`, le corps distant utilise `$$` et le fichier local `$function$`; les corps deviennent identiques après canonicalisation de ce délimiteur. Il s'agit d'une comparaison de contenu normalisé, pas d'un checksum cryptographique.
- Les 3 migrations distantes ajoutées après le snapshot restent non cartographiées par le manifeste. La recherche de correspondance normalisée parmi les 11 fichiers locaux hors manifeste n'a trouvé aucun match. Les 11 fichiers locaux restent non cartographiés. Leur statut d'application doit être confirmé par comparaison de leur contenu avec l'intégralité des 62 versions distantes avant toute décision.
- Conclusion CZ-01 : la base des 59 migrations historiques du manifeste est maintenant réconciliée en contenu normalisé ; l'ensemble des 62 versions distantes et des 70 sources locales n'est pas encore entièrement réconcilié. Ne pas appliquer, rejouer, marquer comme appliqué ou supprimer ces fichiers.


Complément final : les 11 fichiers locaux hors manifeste ont ensuite été comparés individuellement aux 62 corps SQL distants. Aucun de ces 11 fichiers ne correspond à une version distante. L'écart est donc confirmé : 59 sources locales correspondent aux 59 versions du manifeste, 11 sources locales n'ont pas d'équivalent distant, et 3 versions distantes ajoutées après le snapshot ne sont pas couvertes par ce manifeste. Les 3 nouvelles versions doivent encore être recherchées dans les sources locales déjà mappées si l'on veut exclure tout doublon de contenu ; aucun changement de statut n'a été effectué.


## 21. Vérification du chemin de retrait — 9 décembre 2026

- La fonction `simulate_poker_deposit` crédite exclusivement le portefeuille `POKER` et marque la transaction `simulation=true`, `payment_processed=false`.
- La fonction `request_withdrawal` inspectée débite exclusivement le portefeuille `REWARD`, pas `POKER`. Elle exige un pays renseigné, une juridiction configurée, l'absence de blocage juridique et les vérifications d'âge/KYC lorsqu'elles sont requises.
- Dans ces deux fonctions, aucun passage direct du dépôt POKER simulé vers un retrait REWARD n'est présent. Cela réduit le risque de retrait direct par ce RPC, mais ne prouve pas l'absence de tout autre chemin de conversion ou paiement. Les autres RPC, callbacks partenaires et traitements de paiement doivent rester dans la revue avant toute activation financière.
- `owner_review_withdrawal` exige `is_owner()` (OWNER + AAL2) ; un rejet recrédite le portefeuille `REWARD` et journalise l'opération. Aucun retrait, remboursement ou mouvement de portefeuille n'a été exécuté pendant l'audit.

## 16. Actualisation de contrôle — 9 décembre 2026, 02:50 UTC

Contrôle complémentaire en lecture seule sur le dépôt, Supabase et les intégrations. Les valeurs ci-dessous remplacent les estimations historiques lorsqu'elles sont plus récentes.

### 16.1 État Supabase relu en direct

- Projet cash-zone : ACTIVE_HEALTHY, PostgreSQL 17.12, région eu-west-3.
- Historique distant : 62 migrations.
- Edge Functions : 16 actives lors de l'inventaire.
- Registre : 57 agents ; 4 ACTIVE/enabled, 50 CONFIGURED/enabled, 1 PLANNED/disabled, 2 PLANNED/enabled.
- Liens agent/assistant : 27.
- Tâches OWNER : 1 REQUESTED ; messages OWNER : 2 QUEUED ; spécialistes OWNER : 0.
- Données métier : 2 profils, 3 wallets, 5 transactions, 1 compte Telegram ; missions, complétions, publicités, vues publicitaires, roues, parrainages, retraits, commandes cadeaux, parties poker et prédictions : 0 ligne.
- Les données existantes sont conservées ; les compteurs ne prouvent pas une activité utilisateur en production.

### 16.2 Advisors et privilèges revérifiés

CASH ZONE :
- Sécurité : 35 fonctions SECURITY DEFINER exécutables par authenticated, 27 tables RLS sans policy, 17 groupes de policies permissives multiples, protection contre les mots de passe compromis désactivée.
- Performance : 13 clés étrangères sans index couvrant, 20 index signalés inutilisés, 50 tables sans PK signalées.
- La vérification SQL précise que les 50 tables sans PK sont toutes dans le schéma historique cashzone_backup_20261204_01, et non dans le schéma métier courant.
- Pour les 27 tables publiques RLS sans policy, les privilèges SELECT observés sont 0 pour anon, 0 pour authenticated et 27 pour service_role. Cela soutient une fermeture volontaire côté client ; ne pas créer de policies génériques.
- Aucune conclusion de vulnérabilité ne doit être tirée du seul nombre d'alertes. Revue des 35 fonctions, des grants et tests négatifs toujours requis.

### 16.3 Deux bots Telegram — vérification du code

PR #387 : https://github.com/lekmask/Cash-zone/pull/387
- Head : 77416d6b6b3271ca223d190dbe788ff57d678bf5.
- CI qualité et scan secrets réussis ; le build/contrôle Pages est réussi, la publication est ignorée sur la PR.
- Le code de src/App.jsx transmet botId à telegram-auth. Sans paramètre, getTelegramBotId() retourne czfr65bot ; @Agent_cashbot nécessite ?botId=agent_cashbot.
- La recherche du parcours d'interface n'a pas trouvé d'appel à link-owner-telegram dans src/App.jsx ou src/OwnerStudio.jsx. L'endpoint est préparé, mais la liaison OWNER depuis l'interface n'est pas encore démontrée ; ajouter une recette et un point d'intégration explicite avant mise en production.
- Le rôle principal/compatibilité est une convention de code proposée. La confirmation explicite du mapping par OWNER reste à obtenir avant activation.
- PR #386 documente le mapping proposé, mais un texte de PR ne remplace pas une validation directe du propriétaire.

### 16.4 État des PR et du périmètre

Inventaire GitHub : 60 PR ouvertes CASH ZONE, toutes en brouillon au moment du contrôle. Exemples des chantiers majeurs : #387/#386 Telegram double bot, #385 réconciliation, #384 spécification produit, #383 préparation CERVEAU 2, #381 assistants personnels/capacité en observation, #380 hiérarchie du Contremaître, #379 durcissement AAL2, #377 performance mobile, #375 environnement partagé, #374 registre fournisseurs, #370 audit Supabase, #358 idempotence paiements/retraits et #356 tests de base RLS.
- Le nombre élevé de PR ouvertes exige une revue de dépendances et de doublons avant toute fusion ; ne pas fusionner en lot.
- Les PR sont des propositions de branche et non des fonctions déployées.

### 16.5 Garde-fous métier

La configuration France continue d'exiger une revue juridique, l'âge et le KYC ; le poker réel reste désactivé. Les fonctions de simulation ne constituent pas un paiement réel. Les retraits et jeux d'argent restent bloqués tant que partenaire autorisé, conformité, contrôles géographiques, KYC/AML, jeu responsable et paiements ne sont pas validés.

Aucune migration, donnée, balance, permission, secret, configuration Auth, fonction Edge ou déploiement n'a été modifié pendant ce contrôle.
### 16.6 Règles de récompense, bonus OWNER et conversion — vérification SQL

- La fonction record_owner_bonus calcule 30 % de p_gross, stocke gross_revenue et bonus_amount, marque la source comme éligible au bonus et utilise une référence idempotente. Le calcul est bien basé sur le brut transmis, mais aucun enregistrement owner_bonuses ni partner_revenues n'existe actuellement.
- Les privilèges effectifs confirment que record_owner_bonus et record_referral_commission sont exécutables par service_role uniquement, pas par anon ni authenticated. Leur exécution réelle doit rester côté serveur.
- record_owner_bonus s'appuie aussi sur auth.uid() pour retrouver le profil OWNER. Le contexte d'identité transmis par le futur appel serveur doit être testé en staging ; ne pas supposer qu'un appel service_role fournit un auth.uid() utilisateur.
- record_referral_commission calcule p_gross * p_rate / 100, requiert is_privileged() et une référence idempotente ; aucune commission n'est enregistrée. Le taux doit provenir d'une configuration métier approuvée, pas d'une valeur arbitraire fournie par le client.
- convert_free_to_poker utilise p_free / 2, exige une session authentifiée, valide le montant et verrouille les wallets. Le cas d'un wallet POKER absent doit être couvert par un test négatif avant validation.
- wheel_configurations et wheel_rewards contiennent chacun 0 ligne ; la roue n'est donc pas configurée dans la base actuelle, malgré la présence des tables et de la fonction spin_wheel.
- Configuration France revérifiée : real_money_poker_enabled=false, legal_review_required=true, age_verification_required=true, kyc_required=true, devise EUR.

Conclusion : plusieurs règles métier sont codées, mais les tables de revenus/bonus/parrainage et les récompenses de roue sont vides. Cela ne démontre ni génération réelle de revenus, ni versement de bonus, ni fonctionnement complet de la roue. Aucune balance ni donnée n'a été modifiée.
### 16.7 Liaison OWNER Telegram — état de la donnée

Comptage complémentaire : owner_telegram_links contient 1 enregistrement et owner_account_members contient 2 enregistrements. Les identifiants Telegram et UUID ne sont pas copiés dans ce registre. La présence d'un enregistrement de liaison ne prouve pas que le parcours d'ajout/modification fonctionne dans l'interface ; l'appel frontend à link-owner-telegram n'a pas été trouvé dans les composants examinés. Vérifier le propriétaire et le parcours de liaison en environnement de test sans exposer les identifiants.