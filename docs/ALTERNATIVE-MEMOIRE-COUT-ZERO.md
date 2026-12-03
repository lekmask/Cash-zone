# Alternative Memory Cloud à coût nul

Date : 3 décembre 2026  
Décision proposée : **ne pas activer Blomp S3 ni aucun stockage objet externe**.

## Pourquoi changer

Le stockage Blomp exige un fournisseur externe, des identifiants serveur, des quotas et une politique de conservation/restauration qui ne sont pas validés. Il ne respecte donc pas encore le critère « 0 € supplémentaire, sans risque de dépassement ». Les uploads Memory Cloud restent désactivés et l'onglet n'est plus proposé dans le centre IA tant que le drapeau `VITE_MEMORY_CLOUD_ENABLED` n'est pas activé explicitement.

## Alternative cible

Faire du dépôt GitHub la **mémoire partagée du projet** et ne réserver Supabase qu'à un éventuel petit coffre privé OWNER, sans fichiers binaires :

- documents de référence versionnés dans `docs/knowledge/` pour les décisions, l'architecture, les contrats et les procédures non sensibles ;
- index documentaire stable pour que les agents et contributeurs retrouvent les sources canoniques ;
- Git conserve l'historique, les auteurs et les diffs : pas de bucket ni de fournisseur supplémentaire ;
- ne jamais y placer de secrets, données personnelles, dossiers KYC, identifiants, informations financières privées ou exports utilisateurs ;
- si un besoin privé OWNER est confirmé plus tard, l'étudier dans PostgreSQL existant sous forme de notes JSONB bornées, RLS et Edge Function, sans réutiliser la table des tâches ;
- aucune clé ou donnée sensible stockée dans le navigateur ;
- limites explicites sur la taille et la rétention de toute future mémoire privée.

## Limites à reconnaître

- Le dépôt GitHub est public : il ne convient qu'à la mémoire de projet non sensible.
- Le projet Supabase est sur le plan Free ; le quota de base de données est de 500 MB par projet, le stockage fichiers de 1 GB, l'egress de 5 GB + 5 GB cache, et les projets gratuits peuvent être mis en pause après une semaine d'inactivité. Les sauvegardes automatiques ne sont pas incluses. Voir [tarifs officiels](https://supabase.com/pricing) et [guide de facturation](https://supabase.com/docs/guides/platform/billing-on-supabase).
- La taille actuelle mesurée de la base est d'environ 13 MB ; cela ne constitue pas une garantie de capacité future ni une preuve de sauvegarde/restauration.
- Avant d'ajouter même quelques notes privées, vérifier périodiquement les quotas, le disque, l'egress et une procédure de sauvegarde/export.
- Si les quotas ou la restauration ne sont pas suffisants, rester sur le dépôt documentaire public pour les décisions non sensibles et ne pas créer un service payant de remplacement.

## Plan d'implémentation sécurisé

1. Utiliser `docs/knowledge/INDEX.md` comme entrée unique de la mémoire projet partagée.
2. Faire évoluer les documents existants au moyen de PR petites et traçables.
3. Connecter plus tard les agents à ces documents via le connecteur GitHub déjà autorisé, en lecture seule par défaut.
4. Garder les préférences UI locales sur l'appareil ; ne pas les présenter comme mémoire partagée.
5. N'envisager une table privée Supabase qu'en cas de besoin réel et après validation des quotas, export/restauration, RLS et tests.
6. Ne jamais activer les anciens uploads Blomp ni déployer la migration Memory Cloud pour cette alternative.

## État effectif

- Les changements UI retirent Blomp S3 des descriptions par défaut et masquent l'onglet de stockage externe.
- La mémoire projet GitHub est documentaire et versionnée ; l'index central est ajouté dans `docs/knowledge/INDEX.md`.
- La connexion automatique des agents à ces documents n'est pas encore implémentée.
- Aucune migration, Edge Function, clé, donnée utilisateur ou ressource de production n'a été modifiée.
