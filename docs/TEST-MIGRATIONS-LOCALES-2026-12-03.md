# CASH ZONE — Test local des migrations Supabase

Date : 2026-12-03

## Objectif
Valider les migrations SQL dans un environnement Supabase local jetable, sans créer de branche Supabase payante et sans toucher au projet de production.

## Exécution
Le workflow `.github/workflows/supabase-local-migrations.yml` :
1. vérifie les noms/version locaux contre `supabase/migrations/remote-history.json` ;
2. démarre une stack Supabase locale dans le runner GitHub Actions ;
3. rejoue toutes les migrations présentes dans `supabase/migrations` sur la base jetable ;
4. affiche l'historique local puis arrête la stack.

Le runner et sa base sont éphémères. Aucune URL, clé ou connexion de production n'est fournie au workflow.

## Limites
- Le replay complet à blanc valide que le schéma peut être construit depuis zéro. Il ne prouve pas à lui seul l'équivalence des données de production, la sécurité multi-utilisateur, les performances, ni la possibilité de restauration d'une sauvegarde.
- La commande locale ne constitue pas le dry-run Supabase CLI contre la production.
- Aucun test de restauration de sauvegarde de production n'est effectué ici.
- Le test de production reste NO-GO jusqu'à la sauvegarde restaurable, au dry-run distant revu et à la validation du plan de retour arrière.

## Inventaire constaté
Le snapshot versionné `remote-history.json` contient 26 versions déjà appliquées en production. À la dernière lecture de l'historique distant, il contient également 26 entrées. Le dépôt ne fournit pas, dans ce snapshot, trois nouvelles migrations en attente ; toute migration nouvelle doit être ajoutée sous un timestamp inédit et soumise à ce workflow.

## Protection
Aucune commande `supabase db push`, `apply_migration` ou écriture sur le projet `gsybqmxspsuvtypmhtwr` n'est exécutée par ce workflow.
