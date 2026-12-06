# CASH ZONE — suivi global d'exécution et dérive des migrations

Date du contrôle : 6 décembre 2026  
Références produit : `docs/CAHIER-DES-CHARGES.md` et addendum prioritaire `docs/PERIMETRE-VALIDÉ-2026-12-05.md`.  
Dépôt : `lekmask/Cash-zone`, branche de référence `main`.  
Nature : audit connecté en lecture seule et état des branches de travail. Ce document n'autorise aucun changement de production.

## 1. Règles de périmètre qui prévalent

L'addendum du 5 décembre prévaut sur les passages historiques contradictoires :

- Accès principal : Telegram Mini App `@Czfr65bot`, avec interface web responsive requise.
- À conserver : comptes, missions, vidéos/publicités rémunérées vérifiées, FREE/POKER/REWARD, roue, parrainage, bonus OWNER 30 %, retraits, poker gratuit, pronostics IA, assistant utilisateur, Contremaître/agents, panel OWNER, Blomp multi-comptes, partenaires PPC validés et liaison CENTRAL BLUMP explicitement autorisée.
- Poker en argent réel et autres jeux de casino : désactivés tant que l'opérateur, les autorisations, les contrôles territoriaux, KYC/AML et le jeu responsable ne sont pas validés.
- Hors périmètre produit : applications natives iOS/Android et deux catalogues de cartes cadeaux. Préserver leurs données, tables, historiques, migrations et dépendances jusqu'à audit complet ; aucune suppression physique autorisée par le seul addendum.
- En attente : application Web autonome indépendante de Telegram. Le client React/Vite et l'hébergement web nécessaires à la Mini App restent requis.
- Budget supplémentaire : 0 € sans nouvelle décision explicite.
- Blomp reste le stockage choisi. Le code actuel utilise l'API S3 compatible Blomp ; ne pas le présenter comme FTP/SFTP.
- Supabase reste la source de vérité pour Auth, PostgreSQL, permissions, index, métadonnées et journaux. Les fichiers mémoire IA sont destinés à Blomp, chiffrés côté serveur.

## 2. Travaux livrés dans des branches isolées

| PR | Chantier | État vérifié | Limite restante |
|---|---|---|---|
| [#343](https://github.com/lekmask/Cash-zone/pull/343) | Mandat explicite OWNER+AAL2 du scheduler | CI qualité réussie ; tests Node/Deno ; type-check de l'Edge Function ; migration rejouée sur Supabase jetable et tests SQL réussis | PR non fusionnée ; migration et fonction non déployées ; aucune activation Cron |
| [#344](https://github.com/lekmask/Cash-zone/pull/344) | Intégrité Blomp S3 / restauration | CI qualité réussie ; tests Node/Deno SHA-256 ; replay local et assertions pgTAP réussis | Aucun compte, secret, objet ou transfert réel ; round-trip fournisseur non testé |
| [#345](https://github.com/lekmask/Cash-zone/pull/345) | Agent général PR & Workflows | Tests unitaires de classification, échecs, checks ignorés et absence de pouvoir de merge ; CI build/qualité réussie | Le workflow événementiel n'est pas actif tant que sa définition n'est pas présente sur la branche par défaut et approuvée/fusionnée |

### Agent général PR & Workflows

L'agent déterministe :
- observe ouverture/réouverture/synchronisation d'une PR et fin des workflows qualité, replay local et scan de secrets ;
- classe les changements (migrations, auth/RLS, finance, secrets, CI, frontend, agents, documentation) ;
- agrège les checks GitHub, distingue échec, attente et `skipped` ;
- met à jour un commentaire de synthèse idempotent ;
- n'a aucun droit de code, merge, approbation, relance de workflow, accès aux secrets ou déploiement.

Il complète le workflow existant de revue PR. Il n'est pas encore un agent actif en production ; aucun événement de son workflow nouveau n'a encore été traité.

### Preuves CI à ne pas confondre

- PR #343 : run qualité `47592104659` réussi ; replay Supabase local `47592109330` réussi. L'étape d'inspection architecture serveur est `skipped`, donc pas validée.
- PR #344 : run qualité `47592008038` réussi ; replay Supabase local `47592012962` réussi. Le replay utilise une base jetable, pas la production.
- PR #345 : run qualité `47592297101` réussi ; étape `Test general PR and workflow agent` réussie. Le workflow d'agent PR lui-même n'a pas encore été exécuté depuis la branche par défaut.
- Les workflows Pages de PR construisent et téléversent un artefact de prévisualisation ; l'étape `Publish to GitHub Pages` est ignorée. Cela ne constitue pas un déploiement de production.

## 3. Dérive des migrations — blocage P0

Relevé Supabase connecté le 6 décembre 2026 :
- 62 versions de migrations présentes dans l'historique distant.
- `remote-history.json` versionné décrit encore 59 versions et date du 5 décembre.
- 3 versions distantes récentes ne figurent pas dans le snapshot local :
  - `20261205234948 freeze_ai_orchestration_structure`
  - `20261205235728 freeze_owner_specialist_roster`
  - `20261206000122 owner_architecture_inspector_readonly`
- 70 fichiers SQL locaux sur `main`.
- 11 fichiers locaux ne sont pas appariés par le snapshot actuel :

1. `20261203080000_owner_research_worker.sql`
2. `20261203120000_offerwall_gg_rewards.sql`
3. `20261204170000_owner_rpc_require_aal2.sql`
4. `20261204193000_owner_agent_scheduler_run_ledger.sql`
5. `20261205200000_align_owner_task_categories.sql`
6. `20261205210000_harden_owner_agent_lease_nulls.sql`
7. `20261205240000_owner_agent_orchestration_runtime.sql`
8. `20261205250000_owner_task_transitions.sql`
9. `20261205270000_guard_missing_poker_wallet.sql`
10. `20261205280000_reconcile_agent_manifest_registry.sql`
11. `20261206010000_ayet_chargeback_idempotency.sql`

Le contrôle `supabase:migrations:verify` vérifie la correspondance version/nom/fichier du snapshot ; il ne compare pas les empreintes SQL avec la production. Le snapshot étant périmé, son succès ne certifie pas la parité actuelle.

### Décision de sécurité

- Ne pas modifier `remote-history.json` pour faire disparaître les écarts.
- Ne pas marquer une migration comme appliquée sans preuve d'équivalence SQL.
- Ne pas exécuter `db push`, `migration repair` ou une migration distante dans ce chantier.
- Récupérer les sources exactes des trois migrations distantes absentes du dépôt ou établir un diff de schéma/objets fiable.
- Pour chaque migration locale en attente : comparer SQL, objets existants, contraintes, politiques, grants, triggers et dépendances ; rejouer en base jetable ; écrire les tests positifs/négatifs.
- Après preuve seulement, préparer une proposition de rapprochement à approuver séparément par OWNER+AAL2.

La migration `20261204193000_owner_agent_scheduler_run_ledger.sql` reste en particulier non démontrée comme appliquée sur le projet distant. Le schéma interrogé ne retournait pas de colonnes pour `owner_agent_scheduler_runs`.

## 4. Blomp — état réel et compatibilité

- Tables et Edge Functions présentes dans le projet ; l'inventaire récent de comptes/routes/objets reste à zéro dans les contrôles précédents.
- Le schéma distant possède déjà `memory_storage_objects.checksum_sha256` et `memory_storage_accounts.roundtrip_verified_at`.
- La PR #344 calcule SHA-256 à l'upload, contrôle l'empreinte avant restauration et vérifie l'empreinte après le round-trip témoin.
- Le code échoue volontairement en cas de checksum absent/invalide. Prévoir un backfill contrôlé des métadonnées historiques, après vérification de chaque objet, avant d'ouvrir la restauration d'objets préexistants.
- La vraie recette S3 attend la configuration du compte et du bucket par OWNER dans l'interface sécurisée. Aucun identifiant ne doit être transmis dans Git, logs ou chat.
- Les écritures `writes_enabled` et `ai_memory_writes_enabled` doivent rester désactivées tant que la recette complète et la validation OWNER ne sont pas réussies.

## 5. Autres lots du cahier des charges — état et ordre

### P0 — source de vérité et sécurité
1. Réconcilier les 62 versions distantes, les 70 fichiers locaux et les 3 sources distantes absentes.
2. Examiner individuellement les fonctions `SECURITY DEFINER`, grants et politiques RLS ; ne pas révoquer en bloc.
3. Recontrôler le paramètre Supabase Auth de protection contre les mots de passe compromis. L'ancien audit le signalait désactivé ; le réglage doit être confirmé dans Dashboard.
4. Confirmer OWNER/AAL2, les sessions, l'activation réelle du Contremaître et les permissions des workers.
5. Conserver la séparation entre identité CASH ZONE, Supabase et CENTRAL BLUMP ; aucune fusion de comptes ou secrets implicite.

### P1 — agents, mémoire et journal commun
1. Faire relire puis approuver séparément les PR #343, #344 et #345.
2. Après intégration autorisée de l'agent PR/workflow, vérifier un vrai commentaire idempotent sur une PR de test et le réveil sur fin de workflow.
3. Réconcilier manifeste, registre IA, permissions, assistants et statuts runtime ; `CONFIGURED` ne signifie pas `ACTIVE`.
4. Finaliser le journal conversationnel partagé : identifiant de canal, mission, participant, horodatage, action, résultat et preuve, avec droits de lecture par rôle.
5. Respecter l'isolation des iPhone SE et iPhone 13 : ce sont des clients/terminaux ; aucun relais entre sessions ChatGPT ni worker distant ne doit être supposé.
6. Préparer Blomp multi-comptes, namespaces, checksum, sauvegarde et restauration après configuration OWNER.

### P2 — parcours Telegram et produit
1. Tester `@Czfr65bot`, initData signé, expiration, anti-rejeu, liaison de compte et redirections dans le vrai client Telegram.
2. Tester inscription, connexion, récupération, déconnexion, profil, RLS et session sur les parcours réels.
3. Recetter missions, vidéos/publicités et callbacks partenaires en sandbox ; aucune récompense sans événement partenaire vérifié.
4. Tester FREE/POKER/REWARD, roue, parrainage et ledger avec comptes de test ; aucun mouvement financier réel.
5. Tester le panel OWNER et chaque action cliquable, rôle, permission, état d'erreur et preuve d'exécution.
6. Désactiver les interfaces cadeaux seulement après cartographie complète des dépendances ; conserver les données et le schéma.
7. Ne pas développer d'applications natives. Garder la Mini App responsive.

### P3 — revenus et conformité
1. Verrouiller la définition comptable du bonus OWNER de 30 % : revenus bruts éligibles réellement encaissés et rapprochés, taxes, remboursements, frais et chargebacks.
2. Définir les taux de parrainage, plafonds et règles d'annulation avant activation.
3. Valider chaque partenaire publicitaire, contrat, callback, anti-fraude et rapprochement.
4. Garder les retraits en simulation jusqu'à validation du prestataire, KYC/AML et preuves de paiement.
5. Garder le poker argent réel et autres jeux désactivés jusqu'à validation juridique et opérateur autorisé.

### P4 — livraison
1. Tests d'intégration et sécurité sur préproduction isolée.
2. Vérifier Cloudflare Worker/Assets, variables et bindings sans afficher les valeurs secrètes.
3. Valider Telegram Mini App sur iPhone SE et iPhone 13, sans prétendre à un test matériel tant qu'il n'a pas été effectué.
4. Sauvegarde/restauration, rollback, accessibilité et performance.
5. Déployer uniquement le commit explicitement approuvé, puis vérifier URL, assets, fonctions et parcours réels.

## 6. Éléments à ne pas annoncer comme terminés

- Blomp connecté, round-trip réel ou restauration réelle.
- Agent général PR/workflow actif sur la branche par défaut.
- Scheduler actif, Cron actif ou worker autonome.
- iPhone SE/iPhone 13 validés physiquement.
- Telegram Mini App validée de bout en bout.
- Paiements, retraits, commissions ou revenus OWNER réellement exécutés.
- Poker réel ou autres jeux réglementés autorisés.
- Déploiement production des branches #343/#344/#345.
- Historique de migrations réconcilié ou parité SQL certifiée.

## 7. Critère de finalisation globale

CASH ZONE ne sera déclaré finalisé que lorsque chaque ligne du cahier des charges prioritaire aura un statut prouvé parmi : développé, testé localement, testé en intégration, validé par OWNER, validé sur les clients requis, publié. Les éléments hors périmètre ou réglementairement bloqués doivent rester explicitement désactivés et documentés, pas simulés.


## 8. Vérification complémentaire du schéma distant — 6 décembre 2026

Une interrogation SQL strictement en lecture seule de `to_regclass` confirme l'absence des dix tables suivantes sur le projet Supabase au moment du contrôle :

- `owner_revenue_ideas`
- `owner_agent_research_reports`
- `offerwall_gg_user_refs`
- `offerwall_gg_reward_events`
- `offerwall_gg_recovery_allocations`
- `owner_agent_scheduler_runs`
- `owner_agent_task_events`
- `owner_agent_runtime_runs`
- `owner_agent_scheduler_mandates`
- `owner_agent_scheduler_mandate_audit`

Le registre distant retournait uniquement `automation=PLANNED` et `owner-control-agent=CONFIGURED` parmi les huit identifiants ciblés. Les six rôles ajoutés par la migration locale `20261205280000_reconcile_agent_manifest_registry.sql` ne sont pas présents dans le registre distant. Cette migration n'est pas appliquée.

Conséquences :
- le scheduler et les workflows qui dépendent de ces tables doivent rester bloqués en production ;
- le worker ne doit pas être présenté comme autonome ;
- les tables Offerwall manquantes rendent impossible de conclure que le chemin Offerwall de production est opérationnel à partir du seul code ;
- les PR #343 et #344 ont seulement démontré la cohérence des migrations et tests sur une base jetable.

Aucune tentative d'insertion, de création de table, de migration, de synchronisation du registre ou d'activation d'agent n'a été faite.


## 9. Réconciliation avancée — PR #337 et échec pgTAP identifié

La récupération des trois sources distantes est préparée et testée dans la PR [#337](https://github.com/lekmask/Cash-zone/pull/337), branche `audit/supabase-migration-reconciliation-2026-12-06`. Cette PR met à jour son snapshot à 62 versions, récupère les trois fichiers SQL depuis la branche source et ajoute des tests pgTAP Offerwall/AYET. Les fichiers restent absents de `main` tant que la PR n'est pas fusionnée.

Preuves CI de la PR #337 au premier passage :
- Qualité : réussie.
- Build Pages de prévisualisation : build réussi, publication ignorée.
- Scan de secrets : réussi.
- Replay des migrations sur Supabase local : rejeu complet réussi.
- Tests pgTAP : échec d'une assertion sur `service_role` qui pouvait encore exécuter `owner_sync_ai_agent_permissions`.

Cause : les migrations de gel de l'orchestration révoquent volontairement l'exécution des RPC de synchronisation, y compris pour `service_role`. L'assertion de test était restée alignée sur l'ancien modèle. Elle a été corrigée dans la branche #337 pour vérifier que les deux RPC de synchronisation sont non exécutables par `service_role` après le gel. Le nouveau commit est `d6d931398ebd8e5d41e59959c45fa7cfcf141ee1`. La recette a ensuite réussi : 73 migrations locales rejouées sur une stack jetable, 17 fichiers pgTAP et 191 assertions sans échec, vérification d'historique réussie. CI qualité et scan de secrets réussis. L'étape d'inspection architecture serveur reste `skipped`.

Cette correction ne réactive pas la synchronisation du registre. Les six rôles absents restent absents du registre distant et la structure reste gelée ; toute réouverture exige une migration distincte, revue et approuvée par OWNER.


## 10. Audit connecté des fonctions privilégiées et RLS — 6 décembre 2026

Une requête de catalogue PostgreSQL en lecture seule confirme :
- 35 fonctions `SECURITY DEFINER` du schéma public sont exécutables par le rôle `authenticated`.
- 27 tables publiques ont RLS activé mais aucune policy RLS.

### Interprétation des 27 tables sans policy
Le relevé des privilèges directs ne montre aucun grant `anon` ou `authenticated` sur ces 27 tables. Les grants observés sont limités à `postgres` et, selon la table, `service_role` (lecture seule ou DML serveur). Cela correspond à des tables de gouvernance, audit, quotas, stockage et intégrations réservées au backend. **Ce finding n'est pas une raison pour ajouter des policies client** ; conserver le modèle fermé sauf preuve d'un parcours qui exige une policy précise.

### 35 fonctions SECURITY DEFINER
La présence de `authenticated=EXECUTE` n'est pas, seule, une preuve de vulnérabilité. Les fonctions observées se répartissent entre RPC utilisateur qui contrôlent `auth.uid()`, RPC métier qui vérifient la propriété, fonctions de quotas et RPC OWNER. Les `search_path` inspectés sont fixés à une valeur vide ou à `pg_catalog, public, auth, pg_temp`.

### Blocage AAL2 précis
La fonction `public.is_owner_aal2()` existe déjà dans le schéma distant, mais les 16 RPC privilégiées ciblées par `20261204170000_owner_rpc_require_aal2.sql` utilisent encore les gardes historiques `is_owner()` / `is_privileged()` et ne contiennent pas le nouveau contrôle AAL2 :

- `approve_mission`
- `configure_wheel`
- `owner_adjust_wallet`
- `owner_delete_gift_card`
- `owner_delete_mission`
- `owner_list_users`
- `owner_list_withdrawals`
- `owner_review_mission`
- `owner_review_withdrawal`
- `owner_save_gift_card`
- `owner_save_mission`
- `owner_set_catalog_active`
- `owner_set_user_role`
- `owner_set_user_suspended`
- `record_referral_commission`
- `set_user_jurisdiction`

La migration correspondante est l'une des 11 migrations locales en attente. Son rejeu et les tests pgTAP associés passent sur la base jetable de la PR #337 ; cela ne signifie pas que le contrôle AAL2 est actif sur la base distante. Avant toute application future, tester OWNER AAL2, OWNER AAL1, utilisateur standard et session absente, et confirmer que le compte OWNER dispose d'un facteur MFA vérifié afin de ne pas verrouiller l'administration.

Aucune policy, grant, fonction, rôle ou paramètre Auth n'a été modifié lors de ce contrôle.


## 8. Complément de l'audit SECURITY DEFINER — preuve Supabase live (6 décembre 2026)

Contrôles SQL en lecture seule sur le projet de production; aucune mutation exécutée.

### Privilèges effectifs

- 55 fonctions SECURITY DEFINER inventoriées au contrôle précédent; le lot d'advisor courant signale **35** fonctions exécutables par authenticated.
- Pour ces fonctions : **0 exécutable par anon, 0 accord PUBLIC**; toutes ont un search_path explicite (vide ou liste fixe avec pg_temp en dernier). Les 35 alertes ne justifient donc pas un REVOKE global : les RPC de soumission, quotas, messagerie, lecture d'état, wallet et certaines opérations OWNER sont volontairement appelées par le client connecté et contrôlent l'identité/le rôle dans leur corps.
- Les RPC d'orchestration et de gestion de secrets Blomp examinées restent service_role-only; aucune fonction sensible de cette famille n'a été trouvée exécutable par authenticated.
- Correction d'une note historique : la définition live de public.is_owner() vérifie bien l'appartenance owner_account_members, le rôle profiles.role='OWNER' et le claim JWT aal='aal2'. Les fonctions OWNER qui appellent ce helper héritent de cette garde AAL2. Conserver des tests négatifs USER, OWNER sans AAL2 et OWNER avec AAL2.

### 27 tables RLS sans policy — classification des droits

L'advisor signale 27 tables avec RLS activé et aucune policy. Le contrôle des privilèges effectifs confirme pour chacune :
- anon : aucun privilège SELECT/INSERT/UPDATE/DELETE;
- authenticated : aucun privilège SELECT/INSERT/UPDATE/DELETE;
- service_role : accès serveur présent;
- RLS : activé; nombre de policies : 0.

Ces tables sont donc cohérentes avec un accès backend/service_role-only dans l'état interrogé. Ne pas leur ajouter des policies génériques; conserver cette preuve comme baseline et recontrôler les grants après chaque migration.

### Durcissements applicatifs restant à développer sur branche isolée

1. request_withdrawal(p_amount) ne reçoit pas de clé idempotence; le client envoie seulement le montant. Un double envoi peut créer deux demandes et deux débits si le solde le permet. Ajouter une clé de requête UUID générée par intention utilisateur, contrainte unique par utilisateur, et réponse stable au rejeu; adapter UI, migration et tests concurrence ensemble.
2. purchase_gift_card(p_gift_card) ne reçoit pas de clé d'intention d'achat. Ajouter la même protection idempotente côté commande/ledger et empêcher qu'un rejeu crée une seconde commande.
3. submit_mission accepte p_evidence jsonb sans limite explicite de taille/structure. Borne de taille sérialisée et schéma minimal à définir avant stockage; préserver le format actuellement envoyé par le frontend ({}).
4. set_user_jurisdiction exige deux caractères mais ne valide pas l'appartenance ISO 3166-1 alpha-2 et ne signale pas un profil absent après UPDATE. Ajouter allowlist complète, normalisation et contrôle FOUND.
5. credit_free et record_referral_commission doivent rejeter explicitement NULL/NaN/±Infinity, vérifier l'existence du wallet avant UPDATE et s'appuyer sur l'unicité de référence comme garde idempotente atomique.
6. record_owner_bonus calcule bien 30 % mais doit valider valeurs finies, référence et source allowlistée. L'appelant applicatif n'a pas été retrouvé; aucune activation avant définition par OWNER de la base de calcul et du point d'intégration.
7. Ajouter des tests pgTAP négatifs pour tous les cas ci-dessus et des tests de rejeu/concurrence; les opérations financières restent simulées sur une base jetable uniquement.

Aucune correction de privilège, migration de production, modification wallet, retrait, achat, bonus, commission ou changement de juridiction n'a été exécuté.

## 9. Plan d'implémentation SECURITY DEFINER — prêt pour migration isolée, non appliqué

État des définitions vérifiées sur la branche principale :

- request_withdrawal(numeric) vérifie déjà NULL, NaN, Infinity, -Infinity, montant positif, six décimales et plafond. Il lui manque une clé idempotence serveur.
- purchase_gift_card(uuid) vérifie déjà authentification, carte active, prix fini/positif/6 décimales, catalogue actif, wallet et stock. Il lui manque une clé idempotence serveur.
- submit_mission(uuid,jsonb) dérive l'utilisateur de auth.uid(), exige une mission active et protège le statut APPROVED, mais ne borne pas la taille ni le type de p_evidence.
- set_user_jurisdiction(uuid,text) vérifie le garde privilégié et deux caractères, mais ne vérifie pas l'existence du code dans l'allowlist de juridictions configurées et ne signale pas un profil absent après UPDATE.
- credit_free et record_referral_commission vérifient les bornes usuelles mais ne rejettent pas explicitement NULL/NaN/±Infinity; ils n'échouent pas explicitement si le wallet ciblé est absent.
- record_owner_bonus applique 30 % de p_gross, mais sa base comptable et les valeurs permises de p_source doivent être confirmées par OWNER avant toute modification. Ne pas changer le taux ni la base par supposition.

### Contrat de retrait idempotent

- Ajouter withdrawals.request_id uuid nullable pour conserver l'historique, puis un index unique partiel (user_id, request_id) WHERE request_id IS NOT NULL.
- Faire évoluer l'API RPC vers request_withdrawal(p_amount numeric, p_request_id uuid); supprimer/révoquer l'ancienne signature lors de la migration pour éviter un chemin sans clé.
- Garder toutes les vérifications existantes de conformité et de montant.
- Sous verrou wallet, insérer la demande avec ON CONFLICT DO NOTHING RETURNING id. Si la clé existe déjà pour ce user, retourner le même id si le montant correspond; refuser la réutilisation de la clé avec un montant différent. Ne jamais refaire le débit ni la ligne ledger.
- Le frontend conserve le même UUID pour les retries incertains d'une même intention et crée un nouvel UUID uniquement pour une nouvelle intention.
- Tests jetables : retry séquentiel, deux sessions concurrentes, même clé/autre montant, clés différentes, solde insuffisant et échec transactionnel.

### Contrat d'achat cadeau idempotent

- Ajouter gift_orders.purchase_id uuid nullable et un index unique partiel (user_id, purchase_id) WHERE purchase_id IS NOT NULL.
- Faire évoluer le RPC vers purchase_gift_card(p_gift_card uuid, p_purchase_id uuid) et retirer l'ancien chemin sans clé.
- Verrouiller carte, catalogue et wallet; une clé déjà utilisée retourne la même commande si la carte correspond, et refuse si la clé est réutilisée pour une autre carte.
- Débit, stock, commande et ledger restent dans la même transaction.
- Tests jetables : double tap, deux sessions concurrentes, clé réutilisée avec autre carte, stock 1, solde insuffisant, rollback et absence de doublons ledger.

### Contrats de validation des données

- submit_mission: exiger jsonb_typeof(p_evidence) = 'object'; garder {} valide pour le frontend actuel; rejeter JSON null/tableau/scalaires; borner octet_length(p_evidence::text) (limite initiale proposée 16 KiB, à confirmer avec les types de preuve réellement prévus). Ne pas autoriser des URLs arbitraires ou du HTML sans contrat métier.
- set_user_jurisdiction: normaliser upper(btrim(p_country_code)), valider ^[A-Z]{2}$, exiger que le code existe dans compliance_settings avant UPDATE, puis vérifier FOUND. Cette allowlist est celle des juridictions configurées et légalement supportées, pas une déclaration que tous les codes ISO sont ouverts à l'application.
- credit_free: vérifier identité/privilege avant mutation; rejeter montants non finis, nuls ou <=0; exiger wallet FREE existant; conserver la référence unique comme clé atomique de rejeu; insérer le ledger et créditer dans la même transaction.
- record_referral_commission: exiger gross fini et >=0, rate fini dans [0,100], référence non vide, wallet REWARD du parrain existant; protéger l'unicité de référence sous concurrence et créditer/ledger dans la même transaction.
- record_owner_bonus: vérifier gross fini et >=0, référence non vide et source issue d'une allowlist confirmée; garder la garde OWNER+AAL2. La définition de la base des 30 % demeure un point d'approbation OWNER.

### Limite d'exécution de ce lot

Aucun DDL, aucune nouvelle migration, aucun changement de fonction, aucune écriture wallet, aucune demande de retrait/achat/bonus/commission et aucun changement de juridiction n'a été exécuté. Le runner disponible dans cette session ne fournit pas un shell du dépôt permettant d'exécuter supabase migration new; conformément à la procédure Supabase, aucun nom de fichier de migration n'a été inventé pour contourner cette étape. Ces contrats sont préparés pour être matérialisés par la CLI dans une branche isolée puis testés sur le stack jetable.

## 10. Vérification des définitions SQL LIVE — lecture seule

Le contrôle de définition par pg_get_functiondef sur le projet live confirme que les versions actives correspondent aux risques ci-dessus :

- request_withdrawal conserve les contrôles de montant fini/positif/précision/plafond et les contrôles pays, conformité, âge et KYC; la signature n'accepte encore que p_amount.
- purchase_gift_card conserve les contrôles de carte active, prix fini, catalogue actif, wallet, stock et transaction atomique; la signature n'accepte encore que p_gift_card.
- submit_mission accepte encore p_evidence sans validation explicite du type objet ni limite de taille.
- set_user_jurisdiction valide uniquement la longueur 2, normalise ensuite en majuscules, et n'a pas de contrôle FOUND après UPDATE.
- credit_free et record_referral_commission n'ont pas de garde explicite contre NULL/NaN/±Infinity et ne lèvent pas d'erreur dédiée si le wallet ciblé est absent.
- record_owner_bonus garde la formule 0,30 * p_gross, sans validation de source; aucun changement n'a été appliqué.

Le contrôle est exclusivement SELECT sur pg_proc/pg_get_functiondef. Aucune valeur secrète, donnée de compte ou ligne de portefeuille n'a été lue. Aucun appel de ces RPC financières ou privilégiées n'a été exécuté.

### Allowlist de juridictions actuellement configurée

Lecture seule de compliance_settings : une seule juridiction est configurée actuellement, FR / France, avec legal_review_required=true, age_verification_required=true, kyc_required=true et real_money_poker_enabled=false. Les colonnes request_id sur withdrawals et purchase_id sur gift_orders n'existent pas encore. Le durcissement de set_user_jurisdiction doit donc s'appuyer sur l'allowlist de juridictions effectivement configurées et ne pas élargir implicitement les pays supportés. Aucune juridiction n'a été modifiée.


## Addendum de contrôle connecté — 6 décembre 2026, 05:xx UTC

### Migrations : état réel recoupé avec le projet connecté

- Supabase gsybqmxspsuvtypmhtwr : projet ACTIVE_HEALTHY, PostgreSQL 17, région eu-west-3.
- Historique distant interrogé en lecture seule : **62 versions**, dernière 20261206000122.
- Snapshot versionné supabase/migrations/remote-history.json : **59 versions**, capturé le 5 décembre; il manque donc trois entrées distantes :
  - 20261205234948 freeze_ai_orchestration_structure
  - 20261205235728 freeze_owner_specialist_roster
  - 20261206000122 owner_architecture_inspector_readonly
- Le dépôt main contient 70 fichiers SQL; 11 fichiers ne sont pas appariés au snapshot (liste ci-dessus dans la section 3). La branche P0 #342 ajoute un douzième fichier local non distant : 20261206040000_owner_task_retry_requeue_fix.sql.
- Le log du replay local PR #342 confirme explicitement 12 migrations en attente vis-à-vis du projet distant. Le replay local de la branche #342 a appliqué les 71 fichiers de migration locaux, exécuté 14 suites pgTAP, puis affiché "All tests successful." (run 47610407628, job 145958535854). Cela valide le replay sur une base jetable uniquement.
- Le nom de version 20261205250000_owner_task_transitions.sql utilise une heure 25 non conventionnelle. Le CLI Supabase 3.5.0 l'a accepté dans le replay local, mais l'affichage du journal le conserve comme valeur brute; ne pas le renommer après partage. Faire confirmer son ordre exact lors de la préparation de tout plan distant.
- Correction de provenance : les trois sources SQL ont été retrouvées sur la branche security/freeze-orchestration-structure-20261206 de la PR #331 (draft), dans les fichiers 20261205234948_freeze_ai_orchestration_structure.sql, 20261205235728_freeze_owner_specialist_roster.sql et 20261206000122_owner_architecture_inspector_readonly.sql. Les versions figurent dans l'historique Supabase connecté. Elles ne sont pas encore dans main car la PR #331 n'est pas fusionnée; ne pas les rejouer, elles sont déjà enregistrées à distance.

### Objets distants vérifiés — lecture seule

Absents du schéma connecté au relevé :
- Tables : owner_revenue_ideas, owner_agent_research_reports, offerwall_gg_user_refs, offerwall_gg_reward_events, offerwall_gg_recovery_allocations, owner_agent_scheduler_runs, owner_agent_task_events, owner_agent_runtime_runs.
- RPC : owner_agent_claim_research_task, owner_agent_get_shared_research_idea, owner_agent_record_research_report, get_offerwall_gg_user_ref, apply_offerwall_gg_reward, owner_agent_owner_submit_task, owner_agent_owner_transition_task, owner_reconcile_manifest_roles.
- apply_ayet_reward(text,uuid,text,text,numeric,numeric,text,text,jsonb) existe déjà, mais sa définition distante est l'ancienne version : clé d'idempotence uniquement transaction_id, chargeback limité au solde courant et pas de recovery_due/recovered_amount. La migration 20261206010000_ayet_chargeback_idempotency.sql n'est donc pas considérée appliquée; la présence de la fonction ne prouve pas l'équivalence.
- La colonne owner_agent_tasks.next_attempt_at et les RPC de transition/reprise listées ci-dessus restent absentes au relevé précédent; le nouveau correctif #342 est testé uniquement localement.

### Sécurité PostgreSQL/Auth — qualification, sans changement

- Le contrôle Supabase signale 35 fonctions SECURITY DEFINER exécutables par authenticated; aucune de ces fonctions n'est exécutable par anon au relevé.
- L'examen du catalogue confirme que public.is_owner() exige à la fois le rôle OWNER et le claim JWT aal2; public.is_privileged() délègue à is_owner(). Les RPC OWNER examinées (owner_adjust_wallet, owner_review_withdrawal, owner_review_mission, owner_save_mission, owner_save_gift_card, owner_set_user_role, owner_set_user_suspended, owner_set_catalog_active, owner_list_users, owner_list_withdrawals, configure_wheel) appellent ce garde ou un contrôle équivalent. Les fonctions machine critiques de worker sont réservées à service_role.
- Les 27 tables RLS sans policy recensées ne donnent aucun privilège SELECT/INSERT à anon ni à authenticated au catalogue; elles sont actuellement fermées côté API client. Les ouvrir avec des policies génériques serait une régression.
- 17 avertissements de policies permissives multiples concernent principalement des paires lecture publique/propriétaire et gestion OWNER AAL2. Les politiques des portefeuilles, transactions, retraits, commissions et bonus ont été relues : les chemins propriétaire reposent sur is_privileged()/is_owner(); les chemins utilisateur sont filtrés sur l'identifiant utilisateur. Ne pas supprimer ni fusionner automatiquement ces policies.
- Alerte de configuration à traiter séparément : la protection Supabase Auth contre les mots de passe compromis est désactivée. Le changement de ce réglage Dashboard reste une action de configuration production et nécessite une approbation OWNER explicite.
- Autres constats informatifs à prioriser après P0 : 13 clés étrangères sans index couvrant, 20 index non utilisés au relevé, et 50 tables sans clé primaire (principalement dans le schéma de sauvegarde cashzone_backup_20261204_01).

### Décision

Aucune migration, DDL/DML, modification Auth, révocation, activation, transfert, dépense, merge ou déploiement n'a été exécuté. Les 12 migrations locales candidates doivent être rapprochées individuellement. Les trois sources distantes auparavant manquantes sont maintenant retrouvées et leur verrouillage est corroboré par le catalogue live; conserver la traçabilité PR #331 et ne pas les rejouer. Le dossier OWNER+AAL2 devra présenter les diffs SQL exacts, la compatibilité des objets existants, les tests positifs/négatifs, la sauvegarde et le rollback.


### Complément de classification SECURITY DEFINER — catalogue complet

Requête catalogue exécutée en lecture seule :
- 55 fonctions SECURITY DEFINER dans le schéma public.
- 35 ont EXECUTE pour authenticated; 0 ont EXECUTE pour anon.
- 55/55 ont un search_path explicitement fixé; aucune ne repose sur le search_path par défaut.
- Les search_path observés sont soit vides (les objets sont qualifiés explicitement), soit limités à pg_catalog/public/auth/pg_temp.

Classification des 35 fonctions exécutables par authenticated, à partir des définitions et gardes observés :

**Garde OWNER/AAL2 directe ou via is_privileged() (18) :**
configure_wheel, current_owner_account_id, is_owner, is_owner_aal2, is_privileged, owner_adjust_wallet, owner_delete_gift_card, owner_delete_mission, owner_list_users, owner_list_withdrawals, owner_review_mission, owner_review_withdrawal, owner_save_gift_card, owner_save_mission, owner_set_catalog_active, owner_set_user_role, owner_set_user_suspended, set_user_jurisdiction.

**Garde AAL2 conditionnelle pour les scopes OWNER/foreman (3) :**
append_assistant_messages, consume_private_chat_quota, get_or_create_assistant_conversation.

**Fonctions authentifiées limitées à l'utilisateur courant / quotas / simulation (14) :**
cashzone_ensure_mailbox, cashzone_mark_message_read, cashzone_send_message, consume_prediction_agent_quota, consume_user_assistant_quota, convert_free_to_poker, join_poker_table, open_free_poker_session, play_demo_slots, purchase_gift_card, request_withdrawal, simulate_poker_deposit, spin_wheel, submit_mission.

Les fonctions de simulation poker inspectées utilisent le portefeuille POKER de démonstration et inscrivent explicitement payment_processed=false/simulation=true; elles ne constituent pas une intégration de paiement réel. Les RPC machine de workers/stockage et les fonctions de crédit serveur non comprises dans les 35 restent non exécutables par authenticated et sont réservées au rôle serveur observé.

Cette classification réduit le risque de faux positifs du lint, mais ne remplace pas les tests positifs/négatifs sur un compte test et un environnement isolé. Le point de configuration Auth (protection contre mots de passe compromis) demeure séparé et bloqué par l'approbation OWNER.


### Vérification complémentaire de la branche #331 — verrou d'orchestration

- PR #331 / branche security/freeze-orchestration-structure-20261206 contient les trois fichiers source des versions distantes 20261205234948, 20261205235728 et 20261206000122.
- Historique Supabase connecté : les trois versions sont présentes parmi les 62 versions distantes.
- Catalogue live des huit tables verrouillées : RLS activé; service_role a SELECT mais aucun INSERT/UPDATE/DELETE/TRUNCATE; authenticated et anon n'ont pas d'accès en écriture.
- RPC de mutation owner_save_architecture_config, owner_sync_ai_agent_permissions et owner_sync_ai_agent_permissions_base : EXECUTE refusé à service_role, authenticated et anon. L'inspecteur owner_architecture_inspect : EXECUTE service_role seulement; aucun accès authenticated/anon; son corps insère un snapshot et ne modifie ni ai_agent_registry ni owner_agent_specialists.
- PR #331 Quality checks et Secret scan SUCCESS; son replay Supabase local CI a échoué avant les tests pgTAP à cause du port Docker 54324 déjà utilisé. Ne pas annoncer ce replay CI réussi. Le contrôle catalogue live ci-dessus est une vérification SELECT/metadata indépendante.


### Matrice d'impact des migrations locales non appariées — comparaison catalogue live

| Migration locale | État observé sur le projet connecté | Risque / décision |
|---|---|---|
| 20261203080000 owner research worker | Tables owner_revenue_ideas / owner_agent_research_reports et RPC de recherche absents; Edge Function owner-research-worker absente | Fonction recherche non disponible en production; préparer replay isolé et permissions |
| 20261203120000 Offerwall GG | Tables offerwall_gg_user_refs / offerwall_gg_reward_events / offerwall_gg_recovery_allocations et RPC apply_offerwall_gg_reward absents; Edge Function offerwall-gg-rewards absente | Flux Offerwall GG non câblé en production; HMAC/ledger à tester avant toute activation |
| 20261204170000 owner RPC AAL2 | Helper is_owner_aal2 présent; is_owner() vérifie déjà rôle OWNER + aal2; les RPC examinées utilisent is_owner()/is_privileged() | Effet de garde équivalent observé sur les RPC examinées, mais réécriture exacte des 16 cibles et des policies à comparer avant toute migration |
| 20261204193000 scheduler run ledger | owner_agent_scheduler_runs absent | Ledger scheduler absent; pas d'idempotence runtime persistante |
| 20261205200000 task categories | CHECK distant limité à CONTENU, APPARENCE, ERREUR, FONCTIONNALITE, GENERAL; migration locale ajoute AUDIT, MAINTENANCE, ARCHITECTURE, SECURITE, QUALITE, DEVOPS | 6 catégories manquantes; commandes de ces catégories seraient rejetées |
| 20261205210000 lease NULL hardening | owner_agent_acquire_resource_lock et owner_agent_heartbeat_task ne vérifient pas p_lease_seconds IS NULL | Défaut P0 de validation des leases; correctif local nécessaire |
| 20261205240000 orchestration runtime | owner_agent_task_events et owner_agent_runtime_runs absents; colonnes owner_agent_tasks.source_device et requested_by absentes | Journal append-only et ledger d'invocation non disponibles en production |
| 20261205250000 task transitions | RPC owner_agent_owner_submit_task et owner_agent_owner_transition_task absents | Commandes OWNER soumission/transition non disponibles; heure 25 acceptée par le CLI local, mais version non conventionnelle à conserver telle quelle |
| 20261205270000 missing poker wallet guard | convert_free_to_poker distant ne vérifie pas v_poker.id IS NULL avant modification des soldes | Garde de portefeuille destination absente; ne pas appliquer sans tests transactionnels |
| 20261205280000 agent manifest registry | owner_reconcile_manifest_roles absent; migration d'origine accordait EXECUTE à service_role à une fonction SECURITY DEFINER qui écrit dans les tables verrouillées par PR #331 | CONFLIT P0 avec le gel PR #331. Correctif préparé sur PR #342 : retirer EXECUTE service_role et réserver le helper à la migration approuvée; pgTAP renforcé |
| 20261206010000 AYET chargeback idempotency | apply_ayet_reward existe mais reste sur transaction_id seul et l'ancien calcul chargeback | Idempotence conversion/chargeback non déployée |
| 20261206040000 task retry/requeue (branche #342) | next_attempt_at absent; runtime retry/backoff et requeue OWNER non présents | Reprise planifiée des tâches non disponible |

Le HEAD corrigé #342 inclut les trois migrations de gel PR #331, le helper de réconciliation sans EXECUTE runtime et l'alignement des onze catégories OWNER. Replay prouvé : 74 fichiers SQL locaux, 62 versions distantes, 12 migrations locales candidates en attente, 15 fichiers pgTAP / 170 tests, résultat PASS; Quality PR, Secret scan et build Pages SUCCESS, publication SKIPPED (run 47613479268, job 145968427496). Les 12 migrations en attente n'ont pas été appliquées en production.


### Runtime et activation — état de production en lecture seule

- File owner_agent_tasks : 1 tâche REQUESTED; aucune tâche PROCESSING/FAILED au relevé.
- Registre : 56 agents enabled=true, répartis en 4 ACTIVE, 50 CONFIGURED, 2 PLANNED.
- Les quatre agents ACTIVE sont ci-runner, pr-reviewer, release-validator et security-sentinel.
- Les deux PLANNED sont automation et webhook-guardian.
- Edge Functions : owner-agent-worker ACTIVE v7 et owner-control-agent ACTIVE v26; owner-agent-scheduler absent. owner-architecture-inspector ACTIVE v10. Les fonctions owner-research-worker et offerwall-gg-rewards sont absentes.
- Le scheduler Edge Function n'est donc pas déployé; les agents marqués CONFIGURED/PLANNED ne doivent pas être considérés opérationnels. Aucune activation ni invocation de worker n'a été exécutée.


### Résultat de la correction P0 sur le HEAD combiné #342

Le replay complet sur base jetable valide désormais la séquence de gel PR #331 + migrations runtime candidates. Le helper SECURITY DEFINER de réconciliation ne dispose plus d'EXECUTE pour service_role; les tests vérifient l'absence de privilège direct et le RPC OWNER accepte les onze catégories prévues. Le replay reste une preuve locale, non une autorisation d'application distante.
