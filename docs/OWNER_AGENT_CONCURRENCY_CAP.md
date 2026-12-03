# Plafond de concurrence réglable par OWNER

## Comportement
- Chaque compte OWNER possède son propre plafond de tâches IA simultanées.
- Valeur par défaut : **2**, identique au comportement antérieur.
- Plage autorisée : **1 à 10** tâches actives par OWNER.
- Le plafond est appliqué dans le RPC SQL atomique `owner_agent_claim_task`, après verrouillage transactionnel par OWNER. Deux workers concurrents ne peuvent donc pas dépasser le plafond.
- Une modification du plafond ne tue pas les tâches déjà en cours ; elle s'applique aux réservations suivantes. Si le plafond est abaissé sous le nombre de tâches déjà actives, aucune nouvelle tâche n'est réservée jusqu'à ce que le nombre actif repasse sous le nouveau plafond.

## Activation contrôlée

Le contrôle OWNER est masqué par défaut. Il nécessite `VITE_OWNER_CONCURRENCY_CAP_ENABLED=true` uniquement après application vérifiée des deux migrations et disponibilité du worker/inspecteur requis. Ne pas activer ce drapeau dans le build public avant cette validation.

## Interface OWNER

Dans le manager OWNER, section **Tâches**, un panneau de régulation affiche le nombre exact de tâches PROCESSING dont le bail est encore valide, le plafond enregistré et les places disponibles. Un curseur mobile règle la limite de 1 à 10 ; le bouton Enregistrer appelle le RPC self-service et l'interface recharge les valeurs depuis le serveur. Le contrôle n'affiche pas une valeur locale comme si elle était enregistrée.

## Réglage
Le manager utilise le getter `owner_agent_get_concurrency_cap()` pour lire uniquement la limite du compte connecté. Un OWNER connecté peut aussi appeler `owner_agent_set_concurrency_cap(p_max_concurrent_tasks)` pour modifier uniquement son propre plafond. Le RPC vérifie le rôle OWNER et refuse toute valeur hors de 1 à 10.

Le setter administratif `owner_agent_set_owner_concurrency_cap(p_owner_id, p_max_concurrent_tasks)` est réservé au `service_role` et vérifie que l'identifiant cible correspond à un profil OWNER.

La table de configuration est protégée par RLS et n'est pas directement accessible aux rôles clients. Les OWNER n'ont pas besoin de connaître ni de manipuler des clés serveur.

## Exploitation et sécurité
- Aucun plafond global partagé n'est modifié : la limite est isolée par `owner_id`.
- Les ressources partagées continuent d'être protégées par les verrous existants.
- La valeur par défaut reste 2 pour les OWNER sans ligne de configuration.
- Le plafond 10 est une borne technique, pas une recommandation de démarrer à 10. Augmenter la concurrence augmente potentiellement le coût fournisseur et la pression sur les quotas ; il faut la piloter par latence, erreurs 429/5xx, tokens et budget.
- Migration additive uniquement. Elle n'est pas appliquée à Supabase et aucun worker n'est déployé par cette PR.

## Test
`supabase/tests/owner_agent_concurrency_cap.sql` vérifie RLS, accès, valeur par défaut, plage, privilèges des RPC et lecture du plafond par le mécanisme de réservation. Exécuter dans l'environnement Supabase local jetable avec les autres tests de migration.


## Couverture de validation renforcée

La suite `supabase/tests/owner_agent_concurrency_cap.sql` est portée à **27 assertions pgTAP**. Elle couvre :
- structure de la table privée, RLS, grants et bornes 1–10 ;
- refus des appels par une identité authenticated sans profil OWNER ;
- refus des RPC réservées à `service_role` ;
- réservation effective au plafond 1 puis 2 ;
- isolation de deux OWNER synthétiques avec des plafonds indépendants ;
- baisse du plafond sans interruption des tâches déjà actives ;
- blocage des nouvelles réservations tant que le nombre actif est égal ou supérieur au nouveau plafond ;
- reprise des réservations uniquement après libération des baux existants.

Les comptes et tâches synthétiques sont créés uniquement dans la base Supabase jetable du workflow CI et supprimés à la fin du test.

**Test multi-connexion :** `scripts/test-owner-concurrency-race.sh` lance deux connexions PostgreSQL indépendantes en parallèle sur le même OWNER avec un plafond de 1. Le workflow `supabase-local-migrations.yml` exige exactement une réservation réussie et exactement une tâche active. Ce test prouve le scénario de concurrence ciblé dans la stack jetable CI ; un test de charge prolongé reste distinct avant une activation à grande échelle.
