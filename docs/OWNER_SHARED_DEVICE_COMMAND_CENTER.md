# Centre de commande OWNER partagé — iPhone SE et iPhone 13

## Objectif

Les deux appareils sont des consoles de commande uniquement. Ils transmettent des ordres au backend ; le contremaître et les agents sont les seuls composants chargés de créer, distribuer et exécuter les missions.

## Flux

1. Chaque installation génère et conserve un identifiant UUID local d'appareil.
2. L'utilisateur choisit l'étiquette de cet appareil : `iPhone SE` ou `iPhone 13`.
3. Le client appelle exclusivement l'Edge Function `owner-device-command` pour soumettre un ordre ou lire le journal.
4. La fonction valide le JWT avec Auth, exige AAL2, puis résout l'espace OWNER canonique via `current_owner_account_id()`.
5. Le backend enregistre l'ordre dans `owner_device_commands`, crée une mission `owner_agent_tasks` avec une clé d'idempotence et rattache la mission à l'ordre.
6. Les deux appareils interrogent le journal via la même fonction serveur. Les statuts et résultats de mission sont agrégés côté serveur.

## Sécurité et limites

- La table `owner_device_commands` est RLS + FORCE RLS, sans droits `anon` ou `authenticated`; seul `service_role` y accède.
- Aucune clé `service_role` n'est envoyée au navigateur.
- Le navigateur n'effectue aucun `.from(...)`, RPC SQL ou abonnement Realtime direct pour ce canal.
- AAL2 et l'appartenance à l'espace OWNER partagé sont obligatoires pour lecture et écriture.
- `request_id` unique par espace OWNER empêche la création répétée d'une mission lors d'une retransmission.
- L'historique est plafonné à 100 commandes et la synchronisation client utilise un polling serveur toutes les 7 secondes.
- Cette PR ne déploie pas la migration ni la fonction et ne modifie pas les données de production.

## Déploiement après revue

1. Vérifier la migration additive et les tests SQL dans un environnement de test.
2. Déployer la migration, puis l'Edge Function.
3. Vérifier les secrets serveur déjà requis : `SUPABASE_URL`, clé publishable/anon et `SUPABASE_SERVICE_ROLE_KEY`.
4. Tester avec deux sessions AAL2 rattachées à `owner_account_members`, une par téléphone.
5. Envoyer un ordre depuis chaque appareil et confirmer l'unicité, la visibilité croisée et la progression worker.
6. Vérifier qu'un JWT AAL1 et un utilisateur non membre reçoivent 403 et que les rôles `anon`/`authenticated` ne peuvent pas lire la table.

## Hors périmètre de cette PR

Les autres écrans CASH ZONE qui utilisent déjà directement Supabase ne sont pas migrés dans ce changement. Pour respecter la règle globale « aucun accès direct à la base depuis les téléphones », il faudra déplacer progressivement leurs lectures/écritures vers des Edge Functions dédiées, sans modifier les contrats existants avant audit.


## État de préparation et garde-fous — 5 décembre 2026

- Migration versionnée `20261205290000` afin de rester après les migrations runtime OWNER `240000`/`250000` et la réconciliation `280000`.
- Le panneau est masqué par défaut. Il n'apparaît que si `VITE_OWNER_DEVICE_COMMAND_ENABLED=true` est défini explicitement après déploiement de la migration et de la fonction Edge `owner-device-command`.
- Le libellé iPhone SE/iPhone 13 est choisi côté utilisateur et n'est pas une attestation matérielle. L'identifiant UUID local sert à distinguer les installations, pas à remplacer l'authentification.
- La fonction exige une session OWNER AAL2, résout l'espace OWNER canonique, journalise l'ordre et crée une tâche `FONCTIONNALITE` idempotente. Elle n'accède à aucune table financière.
- Les commandes restent en attente tant que le runtime/worker n'est pas déployé et activé selon ses propres garde-fous. Aucun worker n'est activé par cette PR.
- Cette PR ne déploie rien et ne modifie aucun compte, portefeuille, solde, retrait ou donnée réelle.
