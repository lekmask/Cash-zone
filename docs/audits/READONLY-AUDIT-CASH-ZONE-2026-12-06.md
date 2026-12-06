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
