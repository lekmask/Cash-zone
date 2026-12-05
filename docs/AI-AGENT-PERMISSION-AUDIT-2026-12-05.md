# CASH ZONE — audit des permissions des agents et assistants

Date : 5 décembre 2026  
Périmètre : registre Supabase réel, catalogue et grants, code des Edge Functions déployées, journaux Edge des dernières 24 heures et branche de correction. Audit en lecture seule de la production ; aucune permission, donnée financière, fonction ou configuration de production n'a été modifiée.

## Registre réel

Le registre `public.ai_agent_registry` contient 56 entrées activées :
- 49 `AI_SPECIALIST`
- 7 `AUTOMATION`
- 4 statuts `ACTIVE`, 50 `CONFIGURED`, 2 `PLANNED`
- 29 agents parents et 27 assistants
- 618 grants de permissions ; le catalogue contient 43 permissions actives.

Aucun grant `high` ou `critical` n'est attribué. Les permissions de risque élevé/critique du catalogue exigent une approbation OWNER.

## Écart entre manifeste et registre

Le manifeste déployé contient 54 spécialistes, dont 30 assistants et 24 agents parents. Six slugs du manifeste ne sont pas présents dans le registre de permissions :
- `system-cartographer`
- `assistant-system-cartographer`
- `blomp-memory-manager`
- `assistant-blomp-memory-manager`
- `execution-integration-main`
- `assistant-supabase-integration`

Les sept agents d'automatisation sont présents dans le registre mais sont déclarés dans `normal_agents`, pas dans `specialists`. Le `owner-control-agent` est une entrée supplémentaire du registre. Le total 56 du registre est donc réel, mais il ne correspond pas à une synchronisation complète des 54 spécialistes du manifeste. Les six entrées manquantes ne doivent pas recevoir de grants automatiquement : leur création et leur profil de permissions nécessitent une revue OWNER.

## Enforcement constaté

- La fonction `owner_can_agent_perform` est `SECURITY DEFINER`, mais son exécution est refusée aux rôles `authenticated` et exige `service_role`.
- Les appels observés à `requireAgentPermission` dans les fonctions déployées se trouvent dans `ai-memory`, `owner-agent-worker` et `owner-control-agent`.
- `owner-agent-worker` contrôle `automation / workflow.run`; `owner-control-agent` contrôle `models.select` pour le contremaître et les spécialistes.
- Le panneau `ai-permission-control` expose explicitement `server_enforced:false` et indique que chaque outil d'exécution doit encore appeler le contrôle de permission. L'enforcement global n'est donc pas démontré.
- Les autres fonctions OWNER examinées (`blomp-account-manager`, `memory-cloud`, `owner-architecture-config`, `owner-architecture-inspector`, `integration-control-agent)) utilisent des contrôles OWNER/AAL2 ou une clé de service CI dédiée ; elles ne sont pas des routeurs d'outils d'agent.
- Les fonctions présentes dans le dépôt mais absentes du déploiement actuel (`owner-agent-scheduler`, `owner-research-worker`, `offerwall-gg-rewards`) ne sont pas comptées comme chemins d'exécution actifs.

## Défaut confirmé — mémoire partagée

La fonction `ai-memory` déployée en version 3 vérifie `memory.read.own` et `memory.write.own`, mais ne contrôle pas séparément :
- `memory.read.shared` avant d'inclure les mémoires partagées ;
- `memory.write.shared` avant une écriture en portée `SHARED` ;
- `memory.delete` avant la suppression.

Aucun grant n'est attribué à ces trois permissions dans le registre actuel. L'absence de contrôles spécifiques dans la fonction permettait donc un contournement de la politique du catalogue, notamment lorsque le corps de requête indiquait une approbation OWNER. La branche de correction ajoute ces trois contrôles ; les lectures partagées sont omises si le grant manque, les écritures partagées et suppressions sont refusées sans grant.

## Journaux 503

Sur les dernières 24 heures disponibles, cinq réponses 503 ont été trouvées :
- quatre sur `owner-architecture-inspector`, version 10 ;
- une sur `owner-control-agent`, version 25.

Les journaux Edge indiquent `EDGE_FUNCTION_ERROR`. Les journaux de fonction ne contiennent pas de trace d'erreur exploitable pour ces requêtes, et aucun ERROR PostgreSQL n'a été trouvé dans la fenêtre contrôlée. La fonction `owner-control-agent` est maintenant déployée en version 26 ; l'inspecteur reste en version 10. Les dernières requêtes 503 observées datent du 5 décembre à 03:24 UTC pour l'inspecteur. La cause exacte n'est pas établie et ne doit pas être devinée.

## Avertissements Supabase

L'advisor de sécurité signale 35 fonctions `SECURITY DEFINER` exécutables par `authenticated`, mais aucun problème de sévérité critique. L'exécution directe ne prouve pas à elle seule un contournement : plusieurs RPC sensibles examinées appellent `public.is_owner()`, qui vérifie l'appartenance OWNER et le claim AAL2 du JWT. `owner_can_agent_perform` n'est pas exécutable par `authenticated`. Les grants ne doivent pas être révoqués en masse sans tests de compatibilité et revue de chaque fonction.

## Correction en branche dédiée

Branche : `fix/ai-memory-scope-permission-gates-2026-12-05)

- Contrôles distincts pour lecture privée, lecture partagée, écriture privée, écriture partagée et suppression.
- Quatre tests de non-régression dédiés.
- CI GitHub sur le SHA exact de la branche : réussite ; 28 tests Deno réussis, type-check Edge Functions et build terminés avec succès.
- Aucun déploiement, aucune fusion, aucune modification de production ou de portefeuille.

## Actions bloquées en attente de revue

1. Synchroniser les six spécialistes absents seulement après validation OWNER de leur profil et de leurs grants.
2. Démontrer l'enforcement de permission à chaque outil réel avant de déclarer `server_enforced=true`.
3. Obtenir les traces d'erreur détaillées des 503 sans journaliser de secrets ou de jetons.
4. Ne déployer la correction mémoire qu'après revue OWNER et validation explicite.


## Addendum — état après consolidation du 5 décembre 2026

- Le code `main` contient désormais les contrôles d'accès par agent et par permission, les contrôles de portée privée/partagée et le garde-fou de suppression. La PR #306, qui ne faisait qu'un refactor sans changement fonctionnel, a été fermée comme doublon.
- La PR #315 prépare une migration idempotente pour les six slugs absents : profils `CONFIGURED`, mode `CONSULTATIVE`, permissions explicitement en lecture seule et fonction de réconciliation limitée à un OWNER. La fonction est `SECURITY DEFINER`, `search_path` fixé et exécution réservée à `service_role`.
- Cette migration et ses 12 assertions pgTAP ont réussi sur une base Supabase jetable, avec des fixtures OWNER et USER fictifs. Elle n'a pas été appliquée au projet Supabase réel.
- Le registre distant n'a donc pas été modifié par cette consolidation. Les six rôles et leurs grants ne doivent pas être considérés comme créés en production.
- La version Edge déployée et le code `main` ne sont pas déclarés alignés : la parité source exacte de la fonction distante n'a pas été démontrée. Aucun déploiement Edge n'a été exécuté.
- Les permissions `high`/`critical` restent exclues du profil préparé ; aucun agent n'a été activé.
