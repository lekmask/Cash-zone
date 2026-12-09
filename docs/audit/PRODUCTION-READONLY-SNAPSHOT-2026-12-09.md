# CASH ZONE — photographie production en lecture seule

Date du relevé : 9 décembre 2026. Projet Supabase `cash-zone` (`gsybqmxspsuvtypmhtwr`), région `eu-west-3`.

## État général

- Projet Supabase : `ACTIVE_HEALTHY`.
- Historique distant : 62 migrations ; dernière version distante `20261206000122` (`owner_architecture_inspector_readonly`).
- Edge Functions : 17 fonctions ACTIVE recensées.
- Présentes : `owner-agent-worker` v7, `owner-control-agent` v26, `ai-permission-control` v6.
- Absentes au relevé : `owner-agent-command`, `owner-agent-runtime`, `owner-agent-scheduler`.
- Les versions actuellement déployées ne doivent pas être considérées comme équivalentes aux versions de la branche d'intégration.

## État du dispatch OWNER

- `automation` : enabled=true, runtime_status=`PLANNED`, execution_mode=`DETERMINISTIC`.
- `owner-control-agent` : enabled=true, runtime_status=`CONFIGURED`, execution_mode=`CONSULTATIVE`.
- Ces statuts ne satisfont pas la condition `ACTIVE` prévue par les contrôles de réservation/claim ajoutés dans la branche.

## Mission historique — lecture seule

La mission `f76b445e-53e9-46dc-b3f0-492ef7f3a98d` est toujours `REQUESTED`, attempt_count=0, sans détenteur ni lease. Les deux messages liés restent `QUEUED` :

- `deef87f6-3596-4c21-b915-d446f782c593` (`TASK`).
- `d35b3982-e453-469a-af6b-3a6674cf00df` (`MESSAGE`).

Ne pas les utiliser comme données de test : aucun replay, bridge, cancel, retry ou mutation n'est autorisé dans le cadre de ce relevé.

## Avis de sécurité et performance

Le contrôle Supabase complet est revenu `complete` pour sécurité, performance et santé. Aucune finding critique n'a été rapportée dans le résumé précédent ; les avertissements actuellement relevés comprennent :

- protection des mots de passe compromis désactivée (1 finding) ;
- 35 fonctions `SECURITY DEFINER` exécutables par `authenticated`, à examiner une par une ;
- 17 tables avec plusieurs politiques permissives `SELECT`, à examiner individuellement.

Ces avertissements ne prouvent pas à eux seuls une vulnérabilité exploitable. Ne pas appliquer de révocation générale ou de modification RLS sans analyse fonctionnelle et tests dédiés.

## Décision de livraison

NO-GO production à ce stade. Il manque les Edge Functions du nouveau runtime, l'alignement migration/code, les statuts ACTIVE autorisés, la recette staging, les tests physiques iPhone SE et iPhone 13 et la preuve de fonctionnement sans dépense.

Aucune migration, fonction, permission, politique, secret, donnée, tâche, lease, solde, transaction ou service de production n'a été modifié. Aucun déploiement, activation, merge ou dépense n'a été effectué par ce relevé.
