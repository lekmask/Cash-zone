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
