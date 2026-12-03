# CASH ZONE — Test local des migrations Supabase

Date : 2026-12-03

## Objectif
Valider les migrations SQL dans un environnement Supabase local jetable, sans créer de branche Supabase payante et sans toucher au projet de production.

## Exécution
Le workflow `.github/workflows/supabase-local-migrations.yml` :
1. vérifie les noms/version locaux contre `supabase/migrations/remote-history.json` ;
2. démarre une stack Supabase locale dans le runner GitHub Actions ;
3. rejoue toutes les migrations présentes dans `supabase/migrations` sur la base jetable ;
4. exécute les assertions pgTAP de schéma et de privilèges dans la base jetable ;
5. affiche l'historique local puis arrête la stack.

Le runner et sa base sont éphémères. Aucune URL, clé ou connexion de production n'est fournie au workflow.

## Limites
- Le replay complet à blanc valide que le schéma peut être construit depuis zéro. Il ne prouve pas à lui seul l'équivalence des données de production, la sécurité multi-utilisateur, les performances, ni la possibilité de restauration d'une sauvegarde.
- La commande locale ne constitue pas le dry-run Supabase CLI contre la production.
- Aucun test de restauration de sauvegarde de production n'est effectué ici.
- Le replay local complet est réussi (GitHub Actions run `46993206302`). Les trois suites pgTAP ont ensuite réussi (run `46994028460`) : les tests d'index FK, de verrous des tâches OWNER et de l'inspecteur d'architecture sont tous marqués `ok`. Le test de production reste NO-GO jusqu'à la revue SQL des trois migrations, la sauvegarde restaurable, le dry-run distant revu et la validation du plan de retour arrière.

## Inventaire constaté
Le snapshot versionné `remote-history.json` et le relevé Supabase en lecture seule contiennent 26 versions appliquées en production. Le dépôt contient désormais 32 fichiers SQL : six versions locales supplémentaires restent en attente de production :
- `20261202234000_owner_agent_atomic_task_leases.sql`
- `20261202234500_add_foreign_key_indexes.sql`
- `20261202235000_owner_architecture_inspector.sql`
- `20261203030000_memory_cloud_storage.sql`
- `20261203010000_owner_adjustable_concurrency_cap.sql`
- `20261203011000_owner_concurrency_cap_getter.sql`

Le workflow a rejoué avec succès les 29 migrations dans une stack Supabase locale jetable. Ce succès valide le replay à blanc, pas la sauvegarde, la restauration, les tests multi-utilisateurs, ni l'innocuité sur les données de production.

## Protection
Aucune commande `supabase db push`, `apply_migration` ou écriture sur le projet `gsybqmxspsuvtypmhtwr` n'est exécutée par ce workflow.
