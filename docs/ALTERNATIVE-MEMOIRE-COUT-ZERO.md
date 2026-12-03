# Alternative Memory Cloud à coût nul

Date : 3 décembre 2026  
Décision proposée : **ne pas activer Blomp S3 ni aucun stockage objet externe**.

## Pourquoi changer

Le stockage Blomp exige un fournisseur externe, des identifiants serveur, des quotas et une politique de conservation/restauration qui ne sont pas validés. Il ne respecte donc pas encore le critère « 0 € supplémentaire, sans risque de dépassement ». Les uploads Memory Cloud restent désactivés et l'onglet n'est plus proposé dans le centre IA tant que le drapeau `VITE_MEMORY_CLOUD_ENABLED` n'est pas activé explicitement.

## Alternative cible

Réutiliser exclusivement le projet Supabase existant pour une **mémoire textuelle structurée**, sans fichiers binaires :

- notes et faits de projet courts, enregistrés en lignes PostgreSQL ;
- métadonnées JSONB bornées et validées ;
- séparation stricte par propriétaire et par espace (`OWNER`, `IA_ASSISTANT`, `IA_AGENT`, `SHARED`) ;
- journal d'audit minimal pour les créations/modifications/suppressions ;
- recherche par propriétaire et par tags, avec index simples ;
- aucune clé ou donnée sensible stockée dans le navigateur ;
- aucun accès direct client si une opération doit être privilégiée : Edge Function et rôle serveur uniquement ;
- limites applicatives explicites sur le nombre d'entrées, la taille d'une note et la rétention.

## Limites à reconnaître

- Cette alternative n'est pas un disque cloud et ne doit pas recevoir des archives, photos, vidéos ou gros fichiers.
- La capacité disponible dépend du plan et des quotas réels du projet Supabase existant. Ne pas supposer que le plan gratuit est illimité ou qu'un dépassement est impossible.
- Avant activation, vérifier le plan, l'usage actuel, les limites de base de données, les sauvegardes et la possibilité de restaurer.
- Si les quotas ne suffisent pas, conserver la mémoire dans le dépôt documentaire versionné ou dans l'environnement local de développement, et réduire la fonctionnalité ; ne pas créer un service payant de remplacement.

## Plan d'implémentation sécurisé

1. Confirmer le plan et les quotas Supabase, sans changer de plan ni créer de projet.
2. Concevoir une table dédiée `owner_agent_memory_entries` (pas de réutilisation de la table des tâches).
3. Ajouter une migration append-only avec contraintes de taille, clés étrangères, RLS et privilèges minimaux.
4. Ajouter des tests pgTAP couvrant isolation entre propriétaires, droits, limites de taille, namespaces et audit.
5. Créer une Edge Function serveur avec JWT vérifié, rôle OWNER, AAL2 si contenu sensible, validation de schéma et limites de débit.
6. Ajouter une interface distincte de l'ancien écran d'upload, clairement intitulée « Mémoire structurée ».
7. Tester le replay complet sur une stack Supabase jetable et des cas d'abus.
8. Activer uniquement après validation des quotas et restauration, sans aucune migration de production avant revue.

## État effectif

- Les changements UI de cette branche retirent Blomp S3 des descriptions par défaut.
- Le stockage de fichiers externe reste caché par défaut.
- L'alternative PostgreSQL est une cible documentée, **pas encore une fonctionnalité livrée**.
- Aucune migration, Edge Function, clé, donnée utilisateur ou ressource de production n'a été modifiée.
