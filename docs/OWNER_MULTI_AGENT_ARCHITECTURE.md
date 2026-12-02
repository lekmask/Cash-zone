# CASH ZONE — Architecture multi-agents OWNER

## Objectif

Construire une équipe d'agents spécialisés pilotée par un coordinateur central. Chaque agent possède un domaine strict, des contrats d'entrée/sortie, des critères d'acceptation et des checkpoints référencés. Les agents sont conçus pour travailler en parallèle quand les tâches sont indépendantes.

Les agents ne prétendent pas détenir des diplômes ou certifications réels. Leur niveau d'exigence est défini par des référentiels techniques, des contrôles qualité, des tests et des preuves.

## Équipe spécialisée

| ID | Spécialité | Périmètre |
| --- | --- | --- |
| github-code | Ingénierie GitHub & code | Dépôt, branches, fichiers, commits, dépendances, PR, CI |
| supabase-data | Architecture Supabase & données | PostgreSQL, Auth, RLS, Edge Functions, migrations, stockage |
| cloud-devops | Cloud & DevOps | Google Cloud, Cloudflare, Vercel, IAM, WIF, CI/CD, observabilité |
| security-compliance | Sécurité & conformité | Menaces, secrets, permissions, confidentialité, conformité |
| qa-architecture | Architecture & QA | Contrats inter-services, schémas, dépendances, tests, performance |

## Contrat de mission

Chaque tâche doit comporter :
- un identifiant stable AGENT-ID-TNN;
- un responsable unique;
- un périmètre et des chemins/ressources autorisés;
- les prérequis et dépendances;
- le résultat attendu;
- un critère d'acceptation mesurable;
- les preuves et références exactes;
- un checkpoint de validation;
- un état : proposed, approved, running, blocked, verified, failed.

## Coordination sans collision

1. Le coordinateur décompose la demande en tâches atomiques.
2. Les tâches indépendantes sont lancées en parallèle.
3. Les tâches qui touchent au même fichier, schéma, migration, ressource IAM ou environnement sont sérialisées.
4. Un verrou est pris sur chaque ressource avant une opération d'écriture.
5. Les agents publient leurs propositions dans un espace de travail partagé, pas directement en production.
6. Le coordinateur vérifie les conflits, les dépendances et les contrats avant intégration.
7. Chaque étape produit un checkpoint vérifiable.
8. Les tests et contrôles de sécurité passent avant de débloquer la tâche suivante.
9. L'OWNER approuve les opérations sensibles et la promotion en production.

## Checkpoints

- CZ-PLAN-001 : plan et découpage validés.
- CZ-SCHEMA-002 : contrats et schémas inter-agents validés.
- CZ-LOCK-003 : ressources réservées, conflits détectés.
- CZ-IMPLEMENT-004 : modifications isolées préparées.
- CZ-TEST-005 : tests unitaires, intégration, sécurité et non-régression.
- CZ-REVIEW-006 : revue croisée des agents.
- CZ-OWNER-007 : approbation OWNER explicite.
- CZ-RELEASE-008 : déploiement contrôlé et vérification post-déploiement.

## Modes d'exécution

- Consultation parallèle : mode implémenté dans cette première version. Les agents analysent indépendamment et rendent des recommandations. Aucun outil d'écriture n'est appelé.
- Planification partagée : prochaine étape. Un plan durable, une file de tâches, les dépendances et les verrous seront persistés dans Supabase.
- Exécution sandboxée : étape ultérieure. Les agents utiliseront des connecteurs limités et un espace de travail isolé, jamais directement la production.
- Promotion : nécessite tests verts, revue croisée, approbation OWNER et procédure de retour arrière.

## Sécurité non négociable

- Aucun secret dans les prompts, journaux ou sorties d'agents.
- Aucun rôle Owner/Editor global accordé aux agents par défaut.
- Les permissions doivent être spécifiques au service et au besoin.
- Les migrations doivent être relues, testées et réversibles.
- Les données financières et les soldes sont hors périmètre d'écriture automatique.
- IAM, secrets, migrations, suppressions, déploiement production et paiements exigent approbation explicite.
- Les agents ne peuvent pas s'auto-approuver ni modifier leurs propres permissions.
- Toute référence non confirmée est marquée « À vérifier ».

## État de cette livraison

L'Edge Function owner-agent-orchestrator appelle cinq spécialistes en parallèle. Le contrôle d'origine, la session Supabase et le rôle OWNER sont vérifiés avant les appels IA. Les résultats sont consolidés avec les identifiants des agents et leur statut.

Cette version ne possède pas encore de connecteurs GitHub/Supabase/GCP réels dans les spécialistes, de file de tâches persistante, de verrous distribués ou d'exécution de commandes. Elle ne modifie donc aucun fichier, secret, rôle, donnée, infrastructure ou environnement. Ces capacités ne doivent être activées qu'après mise en place des contrats, des permissions minimales et des tests.
