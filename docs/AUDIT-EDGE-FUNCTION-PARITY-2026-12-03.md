# Audit de parité des Edge Functions — 2026-12-03

Dépôt : `lekmask/Cash-zone`
Projet Supabase : `gsybqmxspsuvtypmhtwr` (région `eu-west-3`)
Périmètre : inventaire GitHub `main` comparé aux six fonctions actives retournées par Supabase, et inspection des catalogues PostgreSQL/RLS en lecture seule.

## Résumé exécutif

- Supabase répond `ACTIVE_HEALTHY`, PostgreSQL 17.12.
- Six Edge Functions sont actives côté projet.
- Quatre sources de fonctions correspondent exactement entre le déploiement et GitHub `main` : `prediction-agent`, `telegram-auth`, `integration-control-agent`, `private-chat`.
- `ayet-rewards` ne diffère que par deux commentaires d'en-tête dans GitHub ; le code exécutable observé est identique.
- `owner-control-agent` diverge substantiellement : la version active 16 est un agent simple en lecture seule (72 lignes observées), tandis que la source GitHub `main` est une orchestration multi-équipes/multi-spécialistes (338 lignes observées) qui appelle `owner-architecture-inspector`.
- `owner-architecture-inspector` et `owner-agent-worker` existent dans le dépôt et `supabase/config.jsonc`, mais ne figurent pas dans la liste des fonctions actives du projet.
- Par conséquent, le runtime OWNER actuellement déployé n'est pas aligné sur l'architecture multi-agents décrite dans `main`. Il ne faut pas déployer le seul `owner-control-agent` local isolément : sa dépendance inspecteur doit être déployée et vérifiée dans un plan coordonné, après contrôle des secrets requis et des contrats SQL.

## Inventaire observé

| Fonction | Version active | verify_jwt distant | Parité source |
|---|---:|---:|---|
| `prediction-agent` | 14 | true | Identique |
| `telegram-auth` | 12 | false | Identique ; validation HMAC Telegram présente |
| `integration-control-agent` | 9 | true | Identique |
| `private-chat` | 16 | true | Identique |
| `owner-control-agent` | 16 | true | Divergence substantielle |
| `ayet-rewards` | 11 | false | Code identique ; commentaires d'en-tête différents |

Les huit entrées de `supabase/config.jsonc` comprennent également `owner-architecture-inspector` (verify_jwt=false) et `owner-agent-worker` (verify_jwt=true), absentes de l'inventaire distant actif.

## Risques et décisions

### P0 — runtime OWNER non aligné

La source locale de `owner-control-agent` exige une inspection préalable via `/functions/v1/owner-architecture-inspector`. Cette fonction n'apparaît pas dans l'inventaire distant. Le code local ne doit donc pas être considéré comme prêt à remplacer la version active sans déploiement coordonné et test de bout en bout.

Actions requises avant tout déploiement :
1. Vérifier les secrets requis par nom uniquement ; ne jamais afficher leurs valeurs.
2. Confirmer le contrat et le mode d'authentification de l'inspecteur.
3. Vérifier que les migrations et RPC de leases sont présentes et réconciliées.
4. Déployer d'abord en environnement isolé, puis vérifier les réponses 401/403/503 et le parcours OWNER avec compte synthétique.
5. Déployer en production seulement après approbation explicite, comparaison des versions et plan de retour arrière.

### P1 — RLS sans policy

Les tables suivantes ont RLS activé et zéro policy :
- `ayet_reward_events`
- `integration_admin_audit`
- `integration_admin_operations`
- `prediction_agent_usage`
- `private_chat_usage`
- `telegram_accounts`

Le contrôle catalogue a également observé que `authenticated` ne possède aucun privilège SQL SELECT, INSERT ou UPDATE sur ces six tables. À ce relevé, elles ne sont donc pas exposées directement à ce rôle via ces privilèges. Leur accès attendu passe par les fonctions serveur ou les rôles privilégiés. Ne pas ajouter de policy publique par défaut ; documenter les accès backend-only et vérifier les grants de `service_role`/propriétaire avant toute évolution.

### P1 — fonctions SECURITY DEFINER

Supabase Advisor signale 27 fonctions SECURITY DEFINER exécutables par `authenticated`. Le contrôle direct de `pg_proc` confirme 34 fonctions SECURITY DEFINER dans `public` : 27 exécutables par `authenticated`, zéro par `anon`, zéro sans `search_path` fixé. Le rôle `authenticated`, le rôle `anon` et `PUBLIC` n'ont pas le privilège CREATE sur le schéma `public`. L'inspection statique des 27 définitions exécutables a retrouvé des contrôles d'identité (`auth.uid()`, `public.is_owner()` ou `public.is_privileged()` qui délègue à `is_owner()`) ; cela réduit le risque de shadowing et d'appel anonyme, sans remplacer les tests positifs/négatifs par signature. Cette exposition n'est pas, à elle seule, une preuve d'escalade ; chaque signature doit être évaluée selon son contrat.

Contrôles observés :
- `apply_ayet_reward`, `credit_free`, `record_owner_bonus`, `record_referral_commission` et `verify_ad_view` : EXECUTE refusé à authenticated et anon ; ACL observée limitée à postgres/service_role.
- Les RPC OWNER contrôlent `public.is_owner()` avant les opérations sensibles.
- `request_withdrawal` vérifie la juridiction, le contrôle légal, l'âge et le KYC avant de verrouiller/débiter le portefeuille.
- `owner_adjust_wallet` refuse l'auto-ajustement OWNER, les comptes protégés, les montants invalides et journalise l'opération.
- `join_poker_table` et `open_free_poker_session` sont limités par le code aux conditions de juridiction ou au mode FREE ; le poker réel reste désactivé.
- Plusieurs fonctions utilisent `SET search_path TO ''` avec des références de tables explicitement qualifiées ; ce réglage est volontairement strict et ne doit pas être « corrigé » par un search_path permissif sans revue.

La revue exhaustive des 27 entrées Advisor et les tests multi-identités restent à effectuer sur une base locale reconstruite.

### P2 — autres alertes

- Protection contre les mots de passe compromis désactivée : à activer après évaluation de l'impact Auth et communication produit.
- 24 clés étrangères non indexées signalées par Advisor ; une migration locale candidate existe, mais elle reste non appliquée en production.
- 19 groupes de politiques permissives multiples : optimisation éventuelle après vérification de l'équivalence logique, sans fusion aveugle.
- 5 index inutilisés : ne pas supprimer sans période d'observation et mesure.

## Migrations et production

- Le projet distant expose 26 migrations.
- Le dépôt local contient désormais 32 fichiers SQL ; six migrations restent non appliquées à la production :
  - `20261202234000_owner_agent_atomic_task_leases.sql`
  - `20261202234500_add_foreign_key_indexes.sql`
  - `20261202235000_owner_architecture_inspector.sql`
  - `20261203030000_memory_cloud_storage.sql`
  - `20261203010000_owner_adjustable_concurrency_cap.sql`
  - `20261203011000_owner_concurrency_cap_getter.sql`
- Le replay local + pgTAP a été validé dans GitHub Actions précédemment ; cela ne constitue pas une migration de production.
- Aucun SQL DDL/DML, grant/revoke, secret, compte, rôle, solde, retrait, KYC, fonction Edge ou Worker n'a été modifié dans cet audit.
- Aucun déploiement ni merge de cette PR n'est effectué par ce rapport.

## Preuves et limites

Sources utilisées : inventaire Supabase des fonctions actives, lecture des fichiers déployés et de leurs homologues sur `main`, catalogues `pg_proc` / `pg_policy` et privilèges SQL, liste des migrations et résultats Advisor. Les valeurs de secrets n'ont pas été lues. Aucun test HTTP avec JWT utilisateur/OWNER ni test cross-user réel n'a été effectué faute de comptes synthétiques autorisés. Aucune sauvegarde/restauration de production n'a été tentée.

Statut : audit de parité initial terminé ; plan de réconciliation runtime OWNER requis avant déploiement.


## Vérification directe complémentaire — 3 décembre 2026

Le projet Supabase a été relu directement en lecture seule après la rédaction initiale de cet audit.

- État : `ACTIVE_HEALTHY`, PostgreSQL `17.12.0.002`, région `eu-west-3`.
- Historique distant : 26 migrations.
- Catalogue : 33 tables `public`, toutes avec RLS activé.
- Six tables RLS sans policy (`ayet_reward_events`, `integration_admin_audit`, `integration_admin_operations`, `prediction_agent_usage`, `private_chat_usage`, `telegram_accounts`) n'ont aucun privilège de table accordé à `authenticated` au relevé. Ne pas leur ajouter de policies client par défaut.
- `public.owner_agent_resource_locks` est absente, ce qui confirme que le socle de migration des leases n'est pas appliqué en production.
- `public.owner_agent_concurrency_settings` est absente : le plafond réglable de la branche #95 n'est pas actif en production.
- L'inventaire des fonctions Edge actives reste limité aux six fonctions du tableau ci-dessus ; `owner-agent-worker` et `owner-architecture-inspector` ne sont pas actives à ce relevé.

Ces résultats confirment que les commits et prévisualisations de branches ne doivent pas être assimilés à un déploiement Supabase. L'ordre obligatoire reste : replay local et pgTAP, revue ACL/RLS/MFA, tests de comptes synthétiques, sauvegarde/restauration, puis approbation explicite avant tout déploiement coordonné. Aucun changement de production n'a été exécuté.
