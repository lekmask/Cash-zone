# CASH ZONE — Readiness du Contremaître et de l'orchestration

Relevé effectué le 9 décembre 2026, puis actualisé après vérification de GitHub Actions et du contenu exact des fonctions. GitHub et Supabase ont été inspectés en lecture seule. Ce document ne constitue ni une activation, ni un test fonctionnel de production.

## Résumé

**État : BLOQUÉ — ne pas activer les agents en l'état.**

La mission P0 `f76b445e-53e9-46dc-b3f0-492ef7f3a98d` reste `REQUESTED`, avec zéro tentative. Les deux messages associés sont déjà reliés à cette mission par `task_id` et restent `QUEUED`. Il ne faut pas les relier une seconde fois.

Les deux prérequis d'exécution dans `ai_agent_registry` ne sont pas satisfaits :
- `automation` : `enabled=true`, `runtime_status=PLANNED`.
- `owner-control-agent` : `enabled=true`, `runtime_status=CONFIGURED`.

Le code du worker vérifie explicitement que les deux agents ont `runtime_status=ACTIVE` avant d'inspecter l'architecture et avant de réserver une tâche. Il renvoie une réponse de refus sans toucher à la file si l'un des deux statuts n'est pas actif. Les permissions accordées ne remplacent pas cette activation explicite.

## Preuves de base

- Mission : `REQUESTED`, `attempt_count=0`, `max_attempts=3`, `started_at=null`, `completed_at=null`, `locked_by=null`, `error_code=null`.
- Message OWNER initial : `QUEUED`, `message_type=TASK`, `recipient_key=owner-control-agent`, `task_id=f76b445e-53e9-46dc-b3f0-492ef7f3a98d`.
- Message complémentaire : `QUEUED`, `message_type=MESSAGE`, `recipient_key=owner-control-agent`, même `task_id`.
- Aucun bail actif n'avait été relevé dans l'audit précédent ; aucun nouveau bail n'a été créé pendant ce contrôle.
- Les messages sont déjà liés à la mission. Un nouvel appel de bridge ne corrigerait pas le blocage de runtime.

## Code et déploiement

Inventaire Supabase des Edge Functions actives :
- `owner-agent-worker` : version 7, active.
- `owner-control-agent` : version 26, active.
- `owner-agent-runtime` : absente de l'inventaire des fonctions déployées.
- `owner-agent-scheduler` : absente de l'inventaire des fonctions déployées.

Les sources `owner-agent-runtime` et `owner-agent-scheduler` existent dans la branche d'intégration et sont typées/testées par CI. Leur présence dans GitHub ne prouve pas qu'elles sont déployées.

L'historique de migrations Supabase observé se termine à `20261206000122_owner_architecture_inspector_readonly`. Les tables `owner_agent_scheduler_runs`, `owner_agent_runtime_runs` et `owner_agent_task_events` ne sont pas présentes dans le schéma public observé. Il faut donc traiter le registre de scheduler et le journal d'événements comme des dépendances de schéma non livrées. Le fichier `20261204193000_owner_agent_scheduler_run_ledger.sql` présent dans la branche est **antérieur** à la dernière migration distante (`20261206000122`). Il ne faut pas le pousser tel quel : son horodatage le place avant des migrations déjà appliquées et risque de provoquer une divergence d'historique. Il ne crée que `owner_agent_scheduler_runs`, alors que le runtime référence aussi `owner_agent_task_events`. La correction doit être générée avec `supabase migration new` avec un horodatage postérieur à l'état distant, après conception et test isolé de l'ensemble des tables, index, contraintes, RLS, grants et RPC nécessaires. Ne pas simplement renommer ce fichier ni le déployer.

La liste des fonctions actives confirme que le worker est déployé en v7. Le source de la branche ne constitue pas une preuve du code exact actuellement servi par Supabase ; la récupération du source déployé par l'API d'administration n'a pas été obtenue dans ce relevé.

## Vérification GitHub Actions et branche

La branche `integration/cash-zone-finalisation` est 21 commits en avance et 0 en retard sur `main`. Le commit `a3db1eab631db421cbba5a6a594fbdbcdea2e726` a une exécution GitHub Actions `CASH ZONE - Quality checks` terminée avec le résultat `success` (run 48223675029). Cette réussite valide les contrôles de code définis dans le workflow, pas les déploiements Supabase, les migrations de production, les secrets, ni une exécution réelle des agents.

## Traces d'exécution

La recherche des requêtes gateway Edge Functions contenant `owner-agent-worker`, `owner-control-agent` ou `owner-agent-scheduler` dans les logs des dernières 24 heures n'a retourné aucun résultat. Cela ne prouve pas l'absence absolue d'appels : la fenêtre et la source des logs sont limitées. Aucun lancement de mission ni traitement de message n'est donc déclaré.

## Autre constat : canal de messages

`src/OwnerStudio.jsx` utilise `assistant_messages` et un canal Realtime `owner-foreman-chat-*`, et appelle `owner-agent-worker` / `owner-control-agent`. Aucun accès direct à `owner_agent_messages` n'a été trouvé dans ce composant lors de l'inspection. Le canal de conversation OWNER et la file de messages d'orchestration sont donc deux flux distincts. Il faut concevoir leur raccordement explicite (historique, Realtime, accusés de réception et états), avec RLS et validation du propriétaire, sans confondre les messages de chat et les commandes de tâche.

## Contrôles Supabase sécurité

- Aucun avis critique dans le contrôle Supabase du relevé.
- Avertissement : protection contre les mots de passe compromis désactivée.
- Avertissement : 35 fonctions `SECURITY DEFINER` exécutables par `authenticated`, à examiner une par une.
- Avertissement : 17 cas de politiques RLS permissives multiples, principalement SELECT, à optimiser sans modifier les règles d'accès métier.

Ne pas révoquer en bloc les droits des fonctions SECURITY DEFINER. Chaque fonction doit être rapprochée de son corps, de ses contrôles d'identité/rôle/AAL2 et des parcours qui l'appellent avant toute migration de correction.

## Plan de résolution, ordre obligatoire

1. **Récupérer et comparer le code exact déployé** du worker v7 et du Contremaître v26 avec les sources Git. Confirmer les variables d'activation sans lire ni afficher les valeurs de secrets.
2. **Remplacer le plan de migration scheduler local obsolète** : son horodatage est antérieur à la tête des migrations distantes et il ne couvre pas `owner_agent_task_events`. Générer une nouvelle migration avec `supabase migration new`, après définition complète du schéma, puis vérifier tables, index, contraintes, RLS, politiques, grants, RPC et rollback sur une base de test isolée. Zéro migration de production sans autorisation séparée.
3. **Décider explicitement du modèle d'orchestration** : worker manuel AAL2 seulement ou scheduler/runtime autonome. Ne pas mélanger les deux parcours ni démarrer de cron implicitement.
4. **Préparer le canal de messages** dans une branche dédiée au code : lecture filtrée par `owner_id`, abonnements Realtime limités, accusés de réception, gestion d'erreur, anti-double traitement et tests RLS.
5. **Préparer une recette non destructive** : utilisateur USER refusé, OWNER AAL1 refusé, OWNER AAL2 autorisé en environnement isolé, mission synthétique, réservation atomique, bail expiré, reprise et journalisation.
6. **Contrôler la configuration des fournisseurs IA gratuits** et les plafonds de consommation sans révéler de secret. En cas de configuration absente, le runtime doit rester bloqué proprement.
7. **Seulement après preuve et accord OWNER distinct**, planifier une activation progressive avec retour arrière, puis surveiller les journaux et l'état de la file.

## Sécurité et limites de ce relevé

Aucun statut d'agent, secret, grant, paramètre Supabase, message, mission, portefeuille, compte, migration ou déploiement n'a été modifié. Aucun message n'a été bridge, aucune tâche n'a été réservée, aucun agent n'a été activé. Les tests de CI sont des tests de code, pas une recette runtime en production.

## Critères de sortie

Le Contremaître ne sera déclaré opérationnel que lorsque :
- le worker/runtime déployé correspond au commit validé ;
- toutes les migrations requises sont vérifiées et appliquées dans le cadre autorisé ;
- le statut des agents est activé explicitement après revue des prérequis ;
- une mission synthétique est réservée, exécutée, journalisée et clôturée avec preuve ;
- les messages OWNER et les états de mission sont synchronisés sans doublon ;
- les scénarios AAL1/USER, erreurs réseau, retries et leases expirés sont testés ;
- aucune opération financière ou modification sensible n'est accessible aux agents consultatifs.
