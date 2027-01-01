# CASH ZONE — Plan d'indexation et fluidification de la base

Date du diagnostic : 2026-12-10. Portée : inventaire en lecture seule du schéma public Supabase.

## État observé

- 61 tables publiques, 460 colonnes, 145 index, 57 fonctions publiques, 58 politiques RLS.
- Aucun index GIN/trigramme ni index de recherche préfixe/suffixe spécialisé détecté dans l'inspection ciblée.
- L'index existant `profiles_username_unique_ci` assure déjà l'unicité insensible à la casse des usernames.
- Extensions `pg_trgm`, `unaccent`, `btree_gin` et `btree_gist` absentes dans le relevé ciblé.
- 13 contraintes FK apparaissent sans index couvrant évident sur les colonnes enfants. Liste : `ai_agent_registry( owner_id, assistant_of )`, `owner_agent_resource_locks(task_id)`, `owner_telegram_links(linked_by)`, `ai_agent_permission_grants(permission_code)`, `ai_agent_permission_grants(granted_by)`, `ai_permission_audit(actor_user_id)`, `owner_account_members(owner_id)`, `owner_architecture_config_revisions(actor_user_id)`, `memory_storage_audit(owner_id, storage_account_id)`, `memory_storage_settings(roundtrip_verified_by)`, `prediction_runs(user_id)`, `owner_architecture_configs(updated_by)`, `assistant_messages(user_id)`. Vérifier l'ordre exact et les index composites avant toute création.

## Interprétation prudente

Les compteurs `pg_stat_user_tables` indiquent peu de lignes métier (par exemple 2 profils, 5 transactions, 3 wallets au moment de la lecture) et des compteurs de scans cumulés qui ne prouvent pas une charge réelle soutenue. Ils peuvent être affectés par les redémarrages/réinitialisations de statistiques. Ne pas créer des index uniquement à partir de `seq_scan`.

## Plan recommandé

1. Mesurer les requêtes réelles avec `pg_stat_statements` si disponible, logs de requêtes et `EXPLAIN (ANALYZE, BUFFERS)` sur un jeu représentatif non sensible.
2. Vérifier pour chaque FK les index composites existants, l'ordre des colonnes, les contraintes et la sélectivité. Prioriser les tables de relation et les tables qui grandissent (transactions, wallets, referrals, missions, audit).
3. Pour la recherche exacte et les préfixes, préférer B-tree adaptés : colonnes normalisées ou index fonctionnels `lower(col)` et opérateurs `text_pattern_ops` selon collation et requêtes réelles.
4. Pour suffixes, un index B-tree classique n'est généralement pas adapté à `LIKE '%suffix'`. Évaluer une colonne normalisée inversée avec index B-tree seulement si le produit a réellement besoin de suffix matching.
5. Pour recherche plein texte, construire un `tsvector` pondéré et GIN uniquement sur les champs éditoriaux utiles (ex. titre/description de missions, catalogue cadeaux), avec stratégie de langue explicite.
6. Pour recherche partielle/fuzzy, évaluer `pg_trgm` et GIN/GiST sur un petit ensemble de champs utilisateurs ou catalogues. Extension à activer seulement après validation coût/compatibilité et plan de rollback.
7. Ne pas indexer le corps complet des messages, logs, résultats IA, champs secrets, ni toutes les colonnes par défaut. Préserver les index uniques, contraintes et index portefeuille existants.
8. Après chaque lot : vérifier les plans, latence, écritures, taille d'index, doublons et advisors ; comparer avant/après.

## Ordre de mise en œuvre

- Lot A : rapport FK et validation des index existants, sans DDL.
- Lot B : index de parcours transactionnels après lecture des requêtes et vérification RLS.
- Lot C : recherche catalogue/missions (GIN FTS) après choix de langue et champs.
- Lot D : recherche partielle/suffixe uniquement sur besoin produit confirmé.

## Garde-fous

- Ce document ne modifie aucune table, donnée, politique, extension ou index.
- Pas de migration distante avant création d'une migration versionnée, revue du SQL, test en environnement isolé, sauvegarde vérifiée et contrôle de rollback.
- Les données et soldes de portefeuille ne doivent jamais être réécrits pour des besoins d'indexation.
- Les noms de rôles, agents et ressources doivent être recherchables par identifiants canoniques ; éviter de dupliquer les permissions dans des champs texte non normalisés.