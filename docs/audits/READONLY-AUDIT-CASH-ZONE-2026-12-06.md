# Relevé d'audit en lecture seule — CASH ZONE

Date du relevé : 6 décembre 2026  
Projet Supabase : `cash-zone` (`gsybqmxspsuvtypmhtwr`)  
Région : `eu-west-3` — PostgreSQL 17.12 — état `ACTIVE_HEALTHY`  
Branche documentaire : `docs/blomp-core-architecture-hardening-2026-12-06`

## Portée et garantie

Contrôles de catalogue SQL, définitions de fonctions, grants effectifs, politiques RLS, issues Supabase et métadonnées GitHub. Aucun DML/DDL, migration, changement de rôle, secret, compte, solde, déploiement ou merge n'a été exécuté.

## Résultats confirmés

### Fonctions privilégiées

- 55 fonctions `SECURITY DEFINER` dans le schéma `public`.
- 35 sont exécutables par le rôle `authenticated`.
- 0 de ces fonctions est exécutable par `anon` selon le contrôle SQL réalisé.
- Ces chiffres sont des comptes de fonctions, pas des vulnérabilités confirmées.
- La fonction `is_owner()` vérifie le rôle OWNER et le claim JWT `aal2`. Les fonctions OWNER examinées (`owner_adjust_wallet`, `owner_set_user_role`, `owner_review_withdrawal`) s'appuient sur ce contrôle.

### RLS et grants

- 61 tables ordinaires du schéma `public` ont RLS activé.
- 27 tables RLS n'ont aucune policy explicite.
- Le contrôle des grants n'a trouvé aucune de ces 27 tables accordant SELECT/INSERT/UPDATE/DELETE à `anon` ou `authenticated`. Leur absence de policy est donc cohérente avec un accès API par défaut refusé pour ces rôles, sous réserve de revérifier les autres voies d'accès serveur.
- Les politiques SELECT combinées sur `transactions`, `wallets` et `withdrawals` appliquent des prédicats propriétaires et/ou OWNER. Sur `poker_tables`, la lecture publique vise les tables FREE actives ; la lecture REAL est réservée aux comptes privilégiés lorsque `real_money_authorized=true`. Les policies PostgreSQL se combinent par OR : conserver cette analyse lors de chaque évolution.

### Logique métier inspectée

- `owner_adjust_wallet` : OWNER AAL2, interdit l'auto-ajustement du compte OWNER, limite les types de wallet, verrouille la ligne, interdit un solde négatif et écrit transaction + journal admin.
- `owner_set_user_role` : OWNER AAL2, empêche l'auto-modification et protège les rôles OWNER/ADMIN/SYSTEM.
- `owner_review_withdrawal` : OWNER AAL2, verrouille la demande, ne traite que PENDING, rembourse le wallet REWARD lors d'un rejet et écrit un journal admin. Une approbation met le statut à APPROVED ; aucune preuve d'un transfert bancaire exécuté par cette fonction.
- `request_withdrawal` : vérifie pays, configuration juridique, âge et KYC si requis ; réserve le montant dans REWARD et crée la demande et la transaction dans la même transaction PostgreSQL.
- `spin_wheel` : contrôle connexion, type de roue, configuration, wallet, limite quotidienne et total des probabilités ; tirage basé sur 32 bits cryptographiques.
- `simulate_poker_deposit` reste une simulation, pas un dépôt d'argent réel.

## Anomalie à corriger avant usage de la conversion FREE → POKER

La définition actuelle de `convert_free_to_poker(p_free)` :

1. verrouille et vérifie le wallet FREE ;
2. recherche le wallet POKER, mais ne vérifie pas `FOUND` / `v_poker.id IS NOT NULL` après cette recherche ;
3. débite le wallet FREE ;
4. tente un UPDATE du wallet POKER, qui peut affecter zéro ligne si ce wallet est absent ;
5. insère les écritures de transaction en autorisant `balance_after = NULL` dans le schéma observé.

**Risque logique confirmé par inspection statique :** si un utilisateur ne possède pas de wallet POKER, la fonction peut débiter son wallet FREE sans créditer le wallet POKER, puis enregistrer une écriture POKER avec un solde après NULL. Aucun scénario réel n'a été exécuté pour ne pas modifier les données. Ajouter un contrôle explicite du wallet POKER avant toute mutation et un test transactionnel dans une base jetable avant toute proposition de migration.

## Points encore ouverts

- Tests d'intégration PostgreSQL des fonctions financières sur base jetable : wallet POKER absent, concurrence, doublons, limites, rollback et invariants de ledger.
- Vérification complète des 55 fonctions et de toutes leurs dépendances appelées.
- Vérification des quatre fonctions Edge configurées avec `verify_jwt=false` par leurs contrôles applicatifs spécifiques, sans présumer qu'elles sont publiques.
- Revue de la protection Supabase contre les mots de passe compromis, signalée désactivée au dernier audit.
- Paiement bancaire réel, partenaires de paiement, KYC/KYB et conformité juridictionnelle : non démontrés par les fonctions inspectées.

## GitHub — PR CASH ZONE #381

- PR #381 ouverte, en brouillon, cible `main`.
- CI `CASH ZONE - Quality checks` : succès sur le commit inspecté.
- Secret scan : succès.
- Workflow Pages : build réussi, job de publication ignoré sur l'événement PR.
- Migration non appliquée, Edge Functions non déployées, aucun merge.
- Aucun avis de revue GitHub soumis au moment du contrôle.

## Prochaines actions sûres

1. Préparer un correctif isolé de `convert_free_to_poker` avec garde explicite et tests.
2. Tester les fonctions critiques dans une base jetable sans données réelles.
3. Examiner les Edge Functions `verify_jwt=false` et les mécanismes de signature/anti-rejeu.
4. Poursuivre la revue des autres fonctions privilégiées et de leurs grants.
5. Conserver les changements de production bloqués jusqu'à revue et autorisation distinctes.

**État : audit statique avancé, aucune correction de runtime appliquée.**


## Compléments de vérification — fonctions Edge, idempotence et sauvegardes

### Edge Functions sans vérification JWT automatique

Le projet compte 16 Edge Functions actives au dernier inventaire. Quatre ont `verify_jwt=false` :

- `telegram-auth` v20 : vérification applicative de Telegram `initData` par HMAC, contrôle des paramètres et de leur validité temporelle via le helper partagé.
- `link-owner-telegram` v6 : vérifie manuellement la session Supabase, le compte OWNER, AAL2 et les données Telegram signées ; une association existante avec un autre OWNER est refusée.
- `ayet-rewards` v15 : webhook GET protégé par HMAC SHA-256, rejet des paramètres dupliqués, adslots allowlistés, identifiant utilisateur UUID et bornes de montant.
- `owner-architecture-inspector` v10 : accès OWNER par JWT vérifié via `auth.getUser`, rôle OWNER et AAL2 ; voie CI alternative par clé dédiée `OWNER_INSPECTOR_INGEST_KEY`. L'ensemble est bloqué si `OWNER_AGENT_ENABLED` n'est pas explicitement `true`.

Ces contrôles applicatifs sont présents dans le code déployé ; cela ne remplace pas des tests HTTP négatifs/positifs sur environnement de test. La clé CI n'a pas été lue. Prévoir rotation, scope minimal, stockage et suivi d'utilisation. Aucun indice de fuite n'a été constaté.

### Callback Ayet — idempotence et chargeback

La RPC `apply_ayet_reward` est exécutable uniquement par `service_role`. Elle enregistre l'événement sur `transaction_id` unique, ignore les doublons, verrouille le portefeuille FREE et inscrit le mouvement du ledger dans la même transaction PostgreSQL.

Limites à tester :
- aucune fenêtre temporelle d'expiration du callback n'a été observée dans la fonction Edge ; l'anti-rejeu repose principalement sur l'identifiant transactionnel unique ;
- un chargeback supérieur au solde FREE est plafonné à zéro via `greatest(0, balance + amount)` ; le reliquat de chargeback n'est pas porté dans le wallet. Vérifier que le montant demandé, le delta réellement appliqué et le reliquat sont conciliés dans le journal partenaire.

### Idempotence conversion FREE → POKER

En plus du wallet POKER manquant non contrôlé, la fonction ne reçoit pas de clé idempotente et génère de nouvelles références aléatoires à chaque appel. Une répétition réseau de la même demande peut donc être traitée comme une nouvelle conversion. Les références uniques de transactions ne bloquent pas ce cas puisque les références sont différentes.

**Pré-requis de correction :** contrat de requête avec identifiant stable/idempotency key, contrainte unique correspondante, retour du résultat précédent sur doublon, vérification des deux wallets avant tout débit, vérification des lignes affectées et tests concurrents. Ne pas modifier la signature RPC ou le client avant d'avoir audité tous les appelants.

### Fonctions de bonus — contrat d'exécution à clarifier

Les ACL SQL montrent `record_owner_bonus` et `record_referral_commission` exécutables par `service_role` uniquement. Pourtant :
- `record_owner_bonus` détermine le propriétaire par `profiles.id = auth.uid()` ;
- `record_referral_commission` appelle `is_privileged()`, qui délègue à `is_owner()` et exige OWNER + AAL2 via le JWT.

Il existe donc une tension entre l'ACL service-role-only et les contrôles qui dépendent de l'identité utilisateur/AAL2. Aucun appel n'a été exécuté. Tester ce contrat sur une base jetable et décider explicitement si l'appel doit utiliser un JWT OWNER/AAL2 ou un contexte service contrôlé avec identité OWNER explicitement transmise et auditée.

### Fonctions SECURITY DEFINER et search_path

Les 55 fonctions examinées ont un `search_path` explicitement défini. Certaines utilisent `pg_catalog, public, auth, pg_temp` plutôt qu'un search_path vide. Le contrôle de schéma a confirmé que `anon`, `authenticated` et `PUBLIC` n'ont pas le droit CREATE sur `public` ou `auth`, ce qui réduit le risque d'injection par création d'objets dans ces schémas. La recommandation Supabase reste de préférer `search_path = ''` et de qualifier tous les objets ; une normalisation ne doit être envisagée qu'après tests de régression.

### Sauvegardes — preuve d'exécution

Les trois workflows de sauvegarde sont conditionnés par des variables d'activation explicites. Sur la première page des 100 exécutions récentes consultées, aucun run de sauvegarde n'a été trouvé ; sur la première page de 100 artefacts consultés, aucun artefact nommé selon le format `cash-zone-postgres` n'a été trouvé. Cela ne prouve pas qu'aucune sauvegarde n'a jamais existé, mais **aucune preuve récente d'exécution ou d'artefact récupérable n'a été obtenue**. La restauration n'a pas été testée.

### CI documentaire

Le commit de ce rapport sur la branche documentaire a déclenché le workflow `CASH ZONE - Quality checks`, run [#47713283318](https://github.com/lekmask/Cash-zone/actions/runs/47713283318), conclusion `success`. Cette CI valide le commit documentaire ; elle ne teste pas les RPC de production.

## Plan de correction isolé — FREE → POKER

Un plan de correction et une matrice de tests doivent être conservés séparément du code runtime. Aucun correctif SQL n'a été appliqué ni ajouté au dossier des migrations. Cas obligatoires : wallet POKER absent, retry même clé, clé réutilisée avec payload différent, deux appels concurrents, rollback, ledger exact, montant nul/négatif/NaN, et cohérence FREE + POKER.


## Compléments de vérification — relevé Supabase approfondi du 7 décembre 2026

Contrôles SQL en lecture seule et Supabase Advisor. Aucun appel de RPC métier, DML, DDL, migration ou changement de configuration n'a été exécuté.

### Advisor — compteurs observés
- 35 fonctions SECURITY DEFINER exécutables par authenticated (alerte Supabase ; chaque fonction doit être évaluée selon son contrôle interne).
- 17 groupes de politiques permissives multiples pour authenticated / SELECT.
- 27 tables du schéma public avec RLS activé et sans policy explicite.
- Protection Leaked Password Protection toujours signalée désactivée.
- 13 clés étrangères non indexées et 20 index signalés inutilisés dans ce relevé ; ne pas créer/supprimer d'index sans revue du workload et plan de migration distinct.

### Tables RLS sans policy — grants
La lecture des ACL des 27 tables sans policy n'a trouvé aucun privilège direct de table pour anon ou authenticated. Les privilèges observés sont ceux du propriétaire PostgreSQL et, selon la table, de service_role (SELECT seul ou droits d'écriture complets). Cela soutient l'hypothèse d'un accès backend-only / default-deny côté API pour ces tables, mais ne remplace pas un test d'accès avec des JWT synthétiques ni l'audit des RPC/Edge Functions qui les utilisent.

### Politiques multiples — prédicats inspectés
- wallets et transactions : lecture par propriétaire, plus lecture OWNER via is_privileged() ; cette fonction délègue à is_owner(), qui vérifie l'appartenance OWNER et le claim AAL2.
- withdrawals : lecture propriétaire et lecture OWNER ; la seconde utilise is_owner().
- poker_tables : lecture publique limitée aux tables FREE actives ; lecture REAL limitée à un compte privilégié et à real_money_authorized=true. La policy de gestion exige également is_privileged().
- poker_games : lecture publique limitée au mode FREE ; gestion privilégiée via is_privileged().
- owner_bonuses : les deux policies OWNER observées utilisent le même prédicat AAL2 + compte OWNER ; elles semblent redondantes, sans preuve d'élargissement d'accès.
- referral_commissions : lecture propriétaire du parrain et lecture privilégiée ; à couvrir par des tests d'isolation entre deux utilisateurs.
Ces constats portent sur les tables listées dans la requête ciblée, pas sur l'ensemble des 17 groupes.

### Conversion FREE → POKER — risque confirmé par le schéma
La colonne transactions.balance_after est nullable. Dans convert_free_to_poker, après verrouillage du wallet FREE, la recherche du wallet POKER n'est pas suivie d'un contrôle FOUND / v_poker.id. Si le wallet POKER manque, l'UPDATE POKER peut toucher zéro ligne ; le débit FREE peut néanmoins être suivi d'une écriture de transaction POKER avec balance_after = NULL, puisque cette colonne l'autorise. Le risque de débit sans crédit est donc confirmé par le chemin statique et la nullabilité du schéma. Aucun appel n'a été lancé sur la base réelle.
**Blocage P0 :** ne pas utiliser cette RPC avant correctif et tests sur base jetable. Le correctif doit vérifier les deux wallets avant toute mutation, vérifier les lignes affectées, introduire une idempotency key stable et tester retry/concurrence/rollback/ledger. Le facteur FREE/POKER reste 2:1 et ne doit pas changer.

### Bonus OWNER / parrainage — contrat de rôle incohérent à tester
Les privilèges effectifs confirment :
- record_owner_bonus : authenticated=false, service_role=true, anon=false.
- record_referral_commission : mêmes privilèges.
Mais leurs corps SQL exigent une identité JWT utilisateur : record_owner_bonus lit auth.uid() comme profil OWNER ; record_referral_commission appelle is_privileged(), qui exige OWNER + AAL2 via le JWT. Un appel avec le seul contexte service_role ne fournit normalement pas cette identité utilisateur. Il existe donc un risque élevé d'incompatibilité entre l'ACL service-role-only et les préconditions métier. Aucun appel n'a été tenté. Tester sur base jetable et choisir un contrat explicite (JWT OWNER/AAL2 ou identité OWNER signée/transmise par un service de confiance avec audit), sans ouvrir les RPC aux utilisateurs.

### Fonctions OWNER — contrôles internes revus
is_owner() vérifie le membre du compte OWNER, le rôle de profil OWNER et le claim JWT aal2. is_owner_aal2() applique également OWNER + AAL2. Les fonctions owner_adjust_wallet, owner_set_user_role et owner_review_withdrawal appellent is_owner(). Leurs contrôles de verrouillage, limites, interdiction d'auto-modification/auto-ajustement et journalisation sont visibles dans le SQL ; aucun test fonctionnel n'a été exécuté.

### Inspector OWNER et clé CI
La fonction déployée owner-architecture-inspector v10 contient un verrou OWNER_AGENT_ENABLED === "true", un parcours OWNER utilisant auth.getUser puis AAL2, et une voie CI utilisant OWNER_INSPECTOR_INGEST_KEY. La valeur de cette clé n'a pas été lue. L'état réel du feature flag et l'historique d'utilisation de la clé ne sont pas prouvés par cette lecture de code ; rotation/scope et test négatif restent à planifier. Aucun agent n'a été activé.

### Central BLOMP — Advisor
Le relevé Supabase CENTRAL (mudinaanjnmzsnqeqfvo) signale 5 fonctions SECURITY DEFINER exécutables par authenticated, 15 tables RLS sans policy, 3 clés étrangères non indexées et 14 index inutilisés. Il faut appliquer la même analyse grants + fonctions + appels serveur table par table ; aucun changement n'a été effectué.

### Vercel — journaux de build
La recherche des événements de build pour les deux déploiements en erreur précédemment identifiés n'a renvoyé aucun événement exploitable. Les causes git_info_fail restent donc non diagnostiquées à partir des journaux disponibles ; aucune nouvelle tentative de déploiement ou rollback n'a été faite.

### Garde-fous et suites
- Production Supabase, Vercel et Cloudflare : lecture seule.
- Aucun secret lu ou copié ; aucune rotation effectuée.
- Aucun PR fusionné, aucune migration, aucun worker/agent activé.
- Priorités : (P0) bloquer la conversion FREE→POKER tant que le chemin wallet absent n'est pas corrigé et testé en isolé ; (P0) résoudre le contrat d'identité des deux fonctions de bonus ; (P1) tester grants/RLS avec comptes synthétiques ; (P1) analyser les 17 groupes restants et les fonctions SECURITY DEFINER par familles ; (P1) vérifier les journaux CI/backup/restore et les contrôles du canal CI OWNER.


### Mise à jour PR AYET et état des livraisons — 7 décembre 2026
- PR CASH ZONE #326 (chargebacks AYET) est maintenant **fusionnée sur GitHub**. Elle ajoute la migration locale 20261206010000_ayet_chargeback_idempotency.sql, le suivi recovery_due/recovered_amount et des tests pgTAP synthétiques.
- L'historique des migrations Supabase de production consulté aujourd'hui ne contient pas cette migration. La définition SQL actuellement présente dans la base reste l'ancienne : clé d'idempotence transaction_id seule, doublons chargeback potentiellement absorbés par le callback de conversion, solde plafonné à zéro sans dette persistée.
- Conclusion : la correction est fusionnée dans le dépôt, mais **non prouvée comme appliquée en production**. Ne pas traiter le chargeback comme corrigé en production. La réconciliation des événements historiques manquants nécessite toujours le rapport du fournisseur AYET.
- PR #381, #337, #356, #358 et #379 restent ouvertes en brouillon au dernier relevé. Aucun merge effectué dans cette session.
- Vercel : les deux déploiements de production les plus récents CASH ZONE et CENTRAL BLOMP sont toujours en ERROR avec errorCode git_info_fail. Des déploiements READY plus anciens existent pour CASH ZONE, mais aucun rollback n'a été exécuté ni recommandé sans comparaison des commits et compatibilité DB.


## Finalisation — revue individuelle SECURITY DEFINER et privilèges effectifs (7 décembre 2026)

### Inventaire SQL et ACL effectives
Requête de catalogue exécutée directement sur le projet Supabase CASH ZONE, sans appeler de RPC métier :
- 55 fonctions SECURITY DEFINER examinées.
- anon : 0 fonction exécutable ; authenticated : 35 ; service_role : 52.
- 3 fonctions sans EXECUTE pour anon, authenticated ou service_role : owner_save_architecture_config, owner_sync_ai_agent_permissions et owner_sync_ai_agent_permissions_base. Leurs ACL ne donnent EXECUTE qu'à postgres ; elles ne sont donc pas appelables par les rôles API actuels.
- Aucun grant EXECUTE au pseudo-rôle PUBLIC n'a été trouvé.
- 55/55 fonctions ont un search_path explicite : 13 utilisent un chemin vide ; 42 utilisent pg_catalog, public, auth, pg_temp. Aucun chemin absent. Les rôles anon/authenticated/service_role n'ont pas CREATE sur public ou auth.

### Matrice RLS et grants effectifs
- 61/61 tables ordinaires public ont RLS activé.
- 27 tables n'ont aucune policy ; 0 de ces tables n'accorde SELECT/INSERT/UPDATE/DELETE à anon ou authenticated.
- service_role possède BYPASSRLS ; ses droits SELECT/écriture sur ces tables restent un périmètre serveur privilégié.
- anon et authenticated n'ont pas BYPASSRLS. Aucun test JWT HTTP n'a été exécuté : il s'agit d'une preuve catalogue/grants, pas d'un test d'accès applicatif.

### Revue fonctionnelle des groupes sensibles

Administration OWNER : is_owner() vérifie membre du compte OWNER, rôle de profil OWNER et claim AAL2. owner_adjust_wallet verrouille le wallet, interdit l'auto-ajustement OWNER, protège OWNER/ADMIN/SYSTEM, borne le montant, interdit un solde négatif et écrit transaction + admin log. owner_set_user_role interdit l'auto-modification, protège les rôles OWNER/ADMIN/SYSTEM et limite les rôles cibles à USER/SUPPORT/MODERATOR. owner_set_user_suspended protège les comptes sensibles, interdit l'auto-suspension, exige un motif et journalise. owner_review_withdrawal ne traite que PENDING, verrouille la demande et rembourse REWARD + ledger lors d'un rejet dans la même transaction ; APPROVED ne prouve pas un virement bancaire. Les fonctions de gestion des missions/cartes et de configuration de roue contrôlent également OWNER via is_owner() et journalisent les écritures sensibles.

Portefeuilles, récompenses et jeux :
- convert_free_to_poker contrôle FREE et applique le facteur 2:1, mais ne vérifie pas explicitement l'existence du wallet POKER avant le débit FREE. transactions.balance_after est nullable et les références sont aléatoires : risque de débit sans crédit et absence d'idempotence confirmés par le chemin SQL. BLOCAGE P0 avant usage.
- credit_free vérifie l'identité utilisateur ou OWNER privilégié et déduplique par référence, mais ne vérifie pas explicitement que le wallet FREE existe avant l'UPDATE ; si le wallet manque, une écriture ledger avec solde NULL est possible selon le schéma. Ajouter garde FOUND + contrôle du nombre de lignes et test isolé.
- spin_wheel verrouille le wallet avant le quota journalier, verrouille la configuration en lecture, vérifie le total des probabilités et utilise extensions.gen_random_bytes(4). Aucun test concurrent.
- simulate_poker_deposit est explicitement une simulation, POKER seulement, avec simulation=true et payment_processed=false. Vérifier qu'aucun chemin ne convertit/retire ces jetons.
- play_demo_slots est également marqué simulation ; il utilise random(), acceptable uniquement pour le jeu démo sans valeur réelle.
- join_poker_table vérifie les paramètres de juridiction, real_money_poker_enabled, legal_review_required, real_money_authorized et âge/KYC lorsque configurés ; il retourne seulement l'identifiant de table. Il ne prouve ni opérateur licencié ni session d'argent réel.
- open_free_poker_session n'autorise que les tables FREE et exige un fournisseur gratuit configuré.
- purchase_gift_card verrouille carte, catalogue et wallet, contrôle le stock et écrit commande + débit + ledger dans la transaction PostgreSQL.
- request_withdrawal contrôle juridiction et exigences âge/KYC configurées, réserve le montant REWARD et crée demande/transaction atomiquement. Il ne réalise pas le virement bancaire.

Bonus, publicité et contrat d'identité service_role :
- record_owner_bonus et record_referral_commission sont service_role-only mais leur logique dépend de auth.uid() / is_privileged() (OWNER + AAL2). Le contexte service_role standard n'apporte normalement pas le JWT utilisateur attendu. Risque élevé de contrat d'appel incohérent ; aucun appel n'a été tenté.
- verify_ad_view est également service_role-only mais recherche la vue via user_id=auth.uid(), puis appelle credit_free, qui dépend de auth.uid() ou OWNER privilégié. Même risque de décalage entre ACL et identité. Tester sur environnement jetable avant correction.
- apply_ayet_reward est cohérente avec un appel service_role pur : contrôle auth.role()='service_role', déduplique transaction_id, verrouille le wallet et écrit événement/ledger atomiquement. Le reliquat de chargeback reste à concilier avec le partenaire.

Stockage et orchestration OWNER :
- owner_store_blomp_secret et owner_read_blomp_secret sont service_role-only ; la seconde retourne le secret déchiffré. La sécurité dépend impérativement de l'authentification/autorisation de l'Edge Function appelante. Aucun secret n'a été lu.
- owner_set_blomp_storage_route est service_role-only et vérifie que le compte appartient au owner demandé, est ACTIVE et possède un identifiant Vault.
- owner_agent_claim_task limite à deux tâches actives par OWNER, gère leases/dépendances/verrous. heartbeat/finish/release vérifient worker, owner, tâche et lease. Ces fonctions sont service_role-only ; aucun agent n'a été activé.
- owner_architecture_inspect écrit un snapshot dans owner_architecture_snapshots : malgré son nom, ce n'est pas une fonction read-only. Elle n'a pas été appelée.
- owner_can_agent_perform écrit un événement d'audit à chaque vérification ; ce n'est pas une fonction purement read-only.
- Les trois fonctions de configuration/synchronisation sans EXECUTE API restent inaccessibles via les rôles API actuels.

### Politiques SELECT multiples — prédicats effectifs
Les policies permissives se combinent par OR :
- wallets et transactions : propriétaire de la ligne OU OWNER/AAL2 via is_privileged().
- withdrawals : propriétaire de la ligne OU OWNER/AAL2 via is_owner().
- poker_tables : FREE actif visible au rôle public ; REAL visible uniquement si real_money_authorized=true et is_privileged(). La policy de gestion exige aussi is_privileged(). Les joueurs ordinaires n'ont donc pas de lecture directe des tables REAL par cette policy.
Les quatre groupes ont été inspectés ; tests d'isolation entre deux utilisateurs et test OWNER/AAL2 restent à faire sur environnement de test.

### Décisions de sécurité issues de cette passe
1. P0 : corriger/tester FREE→POKER avant toute utilisation ; conserver le facteur 2:1.
2. P1 : corriger la garde wallet manquant dans credit_free.
3. P1 : établir un contrat d'identité cohérent pour record_owner_bonus, record_referral_commission et verify_ad_view sans accorder EXECUTE aux utilisateurs ordinaires.
4. P1 : protéger les Edge Functions service_role qui accèdent à Vault, snapshots et tâches OWNER ; ne jamais exposer service_role au navigateur.
5. P1 : décider si les trois fonctions sans grants API sont volontairement désactivées ou si un endpoint dédié doit être préparé.
6. P2 : normaliser progressivement les 42 search_path non vides après revue des références qualifiées.
7. Tests obligatoires : JWT anon/user/OWNER AAL2, appels service_role, wallet manquant, retry/idempotence, concurrence, RLS multi-utilisateur, chargeback et rollback.

Conclusion : les grants client et RLS observés ne montrent pas d'accès direct anon aux fonctions SECURITY DEFINER ni sur les 27 tables sans policy. Cela ne vaut pas validation complète de la sécurité : les principaux risques restants sont des incohérences d'identité service_role, des gardes de wallet absentes et les frontières Edge/secret/agent. Aucun correctif runtime ni test métier n'a été exécuté.
