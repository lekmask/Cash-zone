# CASH ZONE — Readiness du Contremaître et de l'orchestration

Relevé du 9 décembre 2026. GitHub, Supabase et Cloudflare ont été inspectés en lecture seule. Les changements de code décrits ci-dessous sont préparés uniquement sur `integration/cash-zone-finalisation`. Ce document ne constitue ni une activation, ni un test fonctionnel de production.

## Résumé exécutif

**État : BLOQUÉ — ne pas activer les agents et ne pas traiter la mission P0 en production.**

La mission `f76b445e-53e9-46dc-b3f0-492ef7f3a98d` reste `REQUESTED`, avec zéro tentative, aucun verrou et aucun bail. Les deux messages associés restent `QUEUED` et portent déjà le même `task_id` que la mission. Aucun message ne doit être recréé en tâche et aucune tentative ne doit être forcée.

Les deux identités de runtime ne sont pas activées :
- `automation` : `enabled=true`, `runtime_status=PLANNED`, `execution_mode=DETERMINISTIC`.
- `owner-control-agent` : `enabled=true`, `runtime_status=CONFIGURED`, `execution_mode=CONSULTATIVE`.

Les permissions ne remplacent pas le statut `ACTIVE`. Le worker manuel vérifie les deux statuts et leurs permissions avant l'inspection d'architecture et avant toute réservation. Le scheduler signé a maintenant le même garde-fou avant d'écrire son registre d'invocation ou de réclamer une tâche.

## Preuves de l'état de la mission

- Mission : `REQUESTED`, `attempt_count=0`, `locked_by=null`, `lock_expires_at=null`.
- Message `TASK` : `QUEUED`, déjà relié à la mission par `task_id`.
- Message `MESSAGE` : `QUEUED`, déjà relié à la même mission par `task_id`.
- Aucun worker ne l'a réservée pendant les contrôles.
- Les contrôles les plus récents ont confirmé que la mission et les deux messages n'ont pas changé.

## Supabase — schéma, fonctions et permissions

Historique de migrations distant : 62 versions, dernière version `20261206000122`.

Le schéma de production ne contient pas :
- `owner_agent_task_events`
- `owner_agent_runtime_runs`
- `owner_agent_scheduler_runs`
- `owner_agent_owner_submit_task(...)`
- `owner_agent_owner_transition_task(...)`

Les RPC de base `owner_agent_claim_task`, `owner_agent_heartbeat_task` et `owner_agent_finish_task` existent. Les colonnes `source_device` et `requested_by` sont absentes de la table de tâches distante.

La branche comporte désormais `20261209060000_owner_runtime_remote_reconciliation.sql`, migration additive postérieure à la tête distante. Elle prépare les colonnes manquantes, les trois journaux privés, RLS, les grants minimaux, les deux RPC de commande et une vérification d'appartenance OWNER dans les RPC. Elle ne contient aucune modification de portefeuille, solde, retrait, transaction ou compte utilisateur.

**Validation SQL prouvée :** le workflow Supabase temporaire run #10 (`48226844085`) a démarré une pile locale jetable, rejoué toutes les migrations, exécuté les 18 assertions pgTAP OWNER AAL2 avec succès, puis arrêté et supprimé les données locales. La migration et le fichier pgTAP n'ont pas changé depuis ce succès. Ce test ne constitue pas une application en production.

## GitHub — branche et CI

Branche de travail : `integration/cash-zone-finalisation`.

La branche reste divergente de `main`. Aucun merge ni rebase automatique n'est autorisé ; refaire une comparaison GitHub juste avant toute intégration.

- Quality run #5283 (`48230125918`) : succès sur le commit `9d6a9fc0a5ab9a5c11542807cab8d88f40a3776d`. Les tests de politique OWNER, le type-check Deno, les contrôles AAL2/Telegram, les permissions mémoire, les garde-fous partenaires, l'audit de dépendances, le build, la navigation OWNER, l'UX/accessibilité et les assets générés ont réussi.
- Les runs #5271/#5276/#5282 ont détecté des assertions statiques obsolètes dans les tests de préparation ; elles ont été corrigées et le run #5283 est vert.
- Le rejeu SQL run #10 (`48226844085`) a réussi toutes les migrations, les 18 assertions pgTAP et le nettoyage sur le commit `6e016a9a990a641ab599c3fa5734b0ee852e6ae2`. La migration et le fichier pgTAP sont inchangés depuis.
- Un rejeu SQL ultérieur est encore en attente au moment de ce relevé. Ne pas déclarer la dernière relance terminée avant preuve. Le plan de canary isolé et de recette des deux iPhone est documenté dans `docs/OWNER_FOREMAN_CANARY_TEST_PLAN.md`.

## Supabase Edge Functions — état distant

Inventaire actif observé :
- `owner-agent-worker` v7.
- `owner-control-agent` v26.
- 16 fonctions Edge actives dans l'inventaire au moment du relevé.

Absentes de l'inventaire distant :
- `owner-agent-command`
- `owner-agent-runtime`
- `owner-agent-scheduler`

Les sources existent dans la branche, mais leur présence GitHub ne prouve aucun déploiement. La version v7 du worker est plus ancienne que la source de la branche. Aucun déploiement n'a été exécuté.

## Cloudflare — état distant

L'inventaire des Workers du compte a retourné uniquement `cash-zone` et `spring-forest-a369`.
- `cash-zone-owner-scheduler` n'est pas déployé.
- `cash-zone-owner-gateway` n'est pas déployé.
- Le Worker existant `cash-zone` ne possède aucun Cron trigger.
- Le Worker existant `cash-zone` ne possède aucun secret binding.
- Les fichiers Wrangler de la branche prévoient un scheduler toutes les 15 minutes et un gateway/runtime toutes les 5 minutes, mais ce sont des configurations source non déployées.

La présence, la longueur ou les valeurs des secrets nécessaires aux Workers absents n'ont pas été vérifiées. Aucun secret n'a été affiché ou modifié. Aucun Worker ni Cron n'a été créé ou activé.

## Pont des anciens messages — corrections de code préparées

Le serveur possède désormais deux actions distinctes :
1. `preview_bridge_messages` : lecture seule, retourne les seuls messages réconciliables.
2. `bridge_messages` : exige une liste de 1 à 20 identifiants UUID uniques, limite la requête à ces identifiants et refuse toute opération si la file a changé depuis la prévisualisation.

Le tableau de bord Gouverneur affiche la prévisualisation et demande une confirmation OWNER avant l'appel d'écriture. Le serveur ne traite que les identifiants sélectionnés. Les messages existants déjà reliés ne sont pas recréés comme tâches. Cette fonction n'a pas été déployée ni exécutée en production.

## Métadonnées iPhone

Le Gouverneur permet de choisir iPhone SE ou iPhone 13. Le serveur accepte uniquement `iphone-se`, `iphone-13` ou `unknown` comme étiquette déclarative pour le journal. Cette étiquette n'est jamais une preuve d'identité et ne contrôle ni permission, ni routage, ni exécution. L'authentification repose toujours sur la session OWNER AAL2 et les contrôles serveur.

## Accès aux données depuis les iPhone — correction préparée

L'audit du frontend a trouvé des accès directs à des tables et RPC Supabase depuis les consoles OWNER :
- `OwnerStudio` lisait `profiles` et `assistant_messages`, appelait `get_or_create_assistant_conversation` et utilisait Realtime.
- `AICommandCenter` lisait et écrivait `owner_agent_runtime_settings`.

Ces accès ont été retirés de la source de branche :
- identité OWNER via `ai-permission-control` action `identity` ;
- réglages runtime via `runtime_settings_get` et `runtime_settings_save`, avec AAL2 et AAL2 récent pour l'écriture ;
- initialisation et historique du chat Contremaître via `owner-agent-command` actions `chat_initialize` et `chat_history` ;
- soumission du chat via `owner-control-agent`, qui persiste les messages côté serveur ;
- tâches et journal via `owner-agent-command`.

Vérification statique sur les fichiers actuels : aucun appel `supabase.from(...)`, `supabase.rpc(...)` ou `supabase.channel(...)` ne reste dans `OwnerStudio.jsx`, et aucun `supabase.from(...)` ne reste dans `AICommandCenter.jsx`. L'authentification Supabase et les appels Edge Function restent côté client. Les nouveaux endpoints sont des changements de branche, pas des déploiements.

La fonction `ai-permission-control` actuellement déployée en production est v6 et ne contient pas encore les nouvelles actions `identity` et `runtime_settings_get/save`. `owner-agent-command` n'est pas déployée. Le frontend ne doit donc pas être publié avant le déploiement vérifié de ces endpoints. Ordre de livraison préparé : migration approuvée, Edge Functions, runtime/Workers contrôlés, puis frontend.

## Contrôles de sécurité Supabase

Dernier contrôle Advisor :
- aucun avis de sévérité critique ;
- protection contre les mots de passe compromis désactivée ;
- 35 fonctions `SECURITY DEFINER` exécutables par `authenticated`, à examiner individuellement ;
- 17 cas de politiques RLS permissives multiples, principalement SELECT.

Ces avertissements ne sont pas automatiquement des vulnérabilités exploitables. Ne pas révoquer en bloc les droits ni modifier les politiques sans examen du corps, des rôles, de l'AAL2, des appels et des tests de chaque fonction/table.

## Ordre de résolution restant

1. Obtenir le succès du quality run #5252 après la correction du test statique ; analyser tout nouvel échec à partir des logs.
2. Terminer le rejeu SQL le plus récent ; les fichiers SQL n'ont pas changé depuis le run #10 réussi, mais conserver la preuve du dernier run.
3. Revoir les trois fonctions Edge à déployer, les versions et les hashes approuvés ; ne pas déployer.
4. Préparer les Workers Cloudflare dédiés, leurs HMAC secrets, les Cron triggers et la procédure d'arrêt ; ne rien activer.
5. Vérifier les secrets et la configuration du fournisseur IA gratuit dans l'interface autorisée, sans exporter ni afficher les valeurs. En l'absence de preuve zéro dépense, runtime bloqué.
6. Préparer une recette synthétique USER refusé, OWNER AAL1 refusé, OWNER AAL2 accepté, doublon idempotent, messages périmés, bail expiré, reprise et journalisation.
7. Réaliser les tests physiques iPhone SE et iPhone 13 ; ils ne sont pas encore validés.
8. Ne traiter la mission P0 et ses deux messages qu'après autorisation distincte, migration, fonctions, runtime et procédure d'audit approuvés.
9. Garder l'issue #268 ouverte jusqu'à validation intégrée.

## Sécurité et limites

Aucun statut d'agent, secret, grant, paramètre Supabase, message, mission, portefeuille, compte, migration de production, déploiement Edge, Worker ou Cron n'a été modifié. Aucun message n'a été bridge, aucune tâche n'a été réservée, aucun agent n'a été activé. Les tests de CI et le rejeu SQL local ne sont pas une recette de production ni une validation physique sur les iPhones.

## Critères de sortie

Le Contremaître ne sera déclaré opérationnel que lorsque :
- le schéma distant est aligné avec la migration validée et l'autorisation de production ;
- les Edge Functions et Workers déployés correspondent aux commits approuvés ;
- les Cron et secrets sont vérifiés sans exposition de valeurs ;
- les deux agents ont été activés explicitement après revue des permissions ;
- une mission synthétique est réservée, traitée, journalisée et clôturée avec preuve ;
- les messages OWNER et les états de mission sont synchronisés sans doublon ;
- les tests AAL1/USER, erreurs réseau, retries et leases expirés passent ;
- les tests iPhone SE et iPhone 13 sont documentés ;
- aucune opération financière ou modification sensible n'est accessible aux agents consultatifs.
