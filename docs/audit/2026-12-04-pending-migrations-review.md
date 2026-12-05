# Relecture ciblée des migrations en attente — 4 décembre 2026

## Vérification distante en lecture seule

Requête sur le schéma `public` du projet Supabase CASH ZONE. Les objets suivants ont été recherchés par nom exact :

| Migration locale | Objets recherchés | Résultat distant |
|---|---|---|
| `20261203030000_memory_cloud_storage.sql` | `memory_storage_objects`, `memory_storage_audit` | Absents |
| `20261203070000_ai_memory_blomp.sql` | `ai_memory_records`, `ai_memory_audit` | Absents |
| `20261203080000_owner_research_worker.sql` | `owner_revenue_ideas`, `owner_agent_research_reports` et trois RPC de recherche | Absents |
| `20261203120000_offerwall_gg_rewards.sql` | `offerwall_gg_user_refs`, `offerwall_gg_reward_events`, `offerwall_gg_recovery_allocations`, RPC de callback | Absents |
| `20261203130000_optimize_remaining_auth_rls_policies.sql` | `cashzone_mailboxes`, `cashzone_messages`, `owner_agent_runtime_settings` | Tables présentes |

Interprétation : les quatre premiers ensembles ne sont pas matérialisés dans le schéma public distant sous les noms attendus. La migration d'optimisation vise des tables déjà présentes. Cela ne suffit pas à prouver que tous les effets SQL d'une migration sont absents ou présents : vérifier également fonctions, politiques, index, grants et historique avant de modifier le snapshot.

## Relecture statique : mémoire cloud

- Les tables ne stockent que des métadonnées ; les commentaires interdisent d'y mettre les identifiants du fournisseur. Les octets sont censés rester dans le stockage externe.
- Les deux tables activent RLS et révoquent les droits `public`, `anon` et `authenticated`, avec droits au seul `service_role`.
- Les clés objet sont limitées à des préfixes et caractères attendus ; la taille déclarée est limitée à 4 MiB pour les objets mémoire cloud.
- À valider dans l'Edge Function : contrôle d'appartenance OWNER/agent, isolation stricte des espaces, validation du chemin objet, taille réelle du corps, checksum, signatures S3, expiration des URLs, suppression et journalisation. Le SQL seul ne garantit pas ces contrôles.

## Relecture statique : index mémoire IA

- Payloads hors base ; métadonnées en base.
- RLS activée et accès clients révoqués ; service_role seul pour les opérations SQL directes.
- Les index de recherche par propriétaire/agent et par portée sont présents.
- À vérifier côté Edge Function : propriétaire, agent autorisé, portée PRIVATE/SHARED, limites de taille réelles, filtrage des secrets et des instructions hostiles, droit de suppression, export et rétention.

## Relecture statique : worker de recherche OWNER

- La table des idées limite les workstreams à PHONE_1, PHONE_2 et SHARED.
- Les rapports sont rattachés à une tâche unique et à une idée partagée.
- Les RPC de claim/read/write exigent le rôle service_role et un lease valide ; le claim est limité à deux tâches PROCESSING simultanées par OWNER.
- Le worker est explicitement limité à l'identité `revenue-web-researcher-v1:` et aux tâches de recherche sans ressources réservées.
- Point de durcissement avant activation : la politique SQL d'insertion des idées vérifie le compte OWNER, mais pas explicitement le claim AAL2. Ajouter le contrôle AAL2 côté serveur/RPC ou dans la politique avant d'autoriser la création d'idées sensibles. Ne pas considérer une simple UI masquée comme un contrôle de sécurité.
- Tester le chemin de refus pour un utilisateur standard, un OWNER sans AAL2, un worker avec lease expiré, un worker d'un autre type, une tâche d'un autre propriétaire, une idée PHONE_1/PHONE_2 non partagée et un doublon de rapport.
- Vérifier que le service n'effectue aucune navigation ou collecte hors domaines approuvés, n'exécute pas le contenu des pages et n'envoie jamais d'actions de compte.

## Relecture statique : Offerwall.GG

- Référence utilisateur distincte et unique ; événements de crédit/reversal avec contrainte d'unicité ; tables privées aux clients.
- Le RPC de callback exige `service_role`, un statut valide, un identifiant de transaction et un montant cohérent.
- Le code traite les doublons, les annulations, la récupération des montants déjà crédités et verrouille le portefeuille.
- Avant activation, tester les callbacks signés au niveau Edge Function : signature invalide, horodatage expiré, replay, montant extrême, référence inconnue, utilisateur supprimé, transaction dupliquée, reversal avant credit, reversal partiel, solde insuffisant, erreurs de transaction et concurrence.
- Le SQL du RPC ne vérifie pas la signature du fournisseur : la confiance dans la signature dépend donc entièrement du proxy Edge Function et du secret serveur. Confirmer ce point dans le code Edge Function avant tout crédit réel.
- Valider la conversion entre devise fournisseur et points CASH ZONE, les plafonds, les frais, la fraude et les conditions contractuelles. Aucun montant ne doit être crédité sur la seule base d'un callback non authentifié.

## Relecture statique : optimisation RLS

- Les trois tables ciblées existent déjà à distance.
- Les nouvelles expressions utilisent `(select auth.uid())` et `(select auth.jwt())` pour éviter les évaluations par ligne.
- Les politiques OWNER runtime ajoutent explicitement le niveau AAL2 et le rôle OWNER.
- Avant replay, comparer les politiques existantes par nom et par définition ; les instructions DROP/CREATE remplacent les politiques de mêmes noms. Vérifier qu'aucune autre politique permissive ne neutralise la restriction.
- Tester accès boîte aux lettres, lecture des messages par participants, mise à jour du seul indicateur de lecture par destinataire et écriture runtime uniquement par OWNER AAL2.

## OWNER/AAL2 et durcissement SECURITY DEFINER — deux migrations ajoutées

- `20261204070000_owner_rpc_require_aal2.sql` ajoute `public.is_owner_aal2()`, qui exige une identité authentifiée, un claim JWT `aal2` et le rôle OWNER dans `profiles`.
- La migration remplace le garde de 16 RPC OWNER sensibles par `is_owner_aal2()`.
- Elle met également à jour les politiques RLS publiques qui utilisaient `is_owner()` ou `is_privileged()`, pour que les accès OWNER concernés ne reposent plus sur un contrôle AAL1. Les prédicats d'accès à ses propres lignes restent inchangés.
- `20261204080000_harden_security_definer_search_path.sql` épingle le search_path des fonctions SECURITY DEFINER publiques et exclut le helper `is_owner_aal2()`, qui conserve volontairement `search_path = ''`.
- Le test `security_surface.sql` vérifie maintenant que les politiques RLS publiques n'utilisent plus les anciens helpers OWNER AAL1.
- Ces deux migrations restent non appliquées à Supabase distant. Le replay local doit réussir avant toute décision.

## Décision

Aucune migration en attente n'a été appliquée au projet Supabase distant. Les migrations locales non appariées doivent être testées sur une base jetable et comparées à l'état distant ; les alias de fichiers ne certifient pas les checksums SQL. Les quatre premières familles fonctionnelles doivent être relues côté Edge Functions avant activation ; l'optimisation RLS doit être vérifiée pour les droits effectifs et les politiques permissives combinées. Les migrations OWNER/AAL2 et SECURITY DEFINER exigent un replay complet et des tests positifs/négatifs. En l'état, ne pas lancer de migration de production ni activer Offerwall, mémoire distante ou worker de recherche.


## Mise à jour du 5 décembre 2026

Deux révisions locales mentionnées dans ce relevé ont été identifiées comme remplacées par des migrations canoniques déjà présentes dans l'historique Supabase :

- `20261203130000_optimize_remaining_auth_rls_policies.sql` est supersédée par `20261204112831_optimize_remaining_auth_rls_policies.sql`, qui applique les mêmes cinq politiques avec le même périmètre et une transaction explicite.
- `20261204080000_harden_security_definer_search_path.sql` est supersédée par `20261204180648_normalize_security_definer_search_paths.sql`, qui préserve les fonctions dont le `search_path` vide est volontaire et ajoute une assertion de régression.

Les deux sources locales ont été archivées intégralement hors de `supabase/migrations` afin d'éviter leur application comme migrations nouvelles. Ce relevé du 4 décembre reste un instantané historique ; l'état actualisé est documenté dans `docs/audit/2026-12-05-duplicate-migration-archive.md`. Aucune migration de production n'a été exécutée.


## Mise à jour du 5 décembre 2026 — ordre OWNER/AAL2

La migration locale OWNER/AAL2 a été renommée en `20261204170000_owner_rpc_require_aal2.sql` pour la placer après `20261204161514_shared_owner_account_members.sql`, qui crée la table requise par le contrôle OWNER partagé. La définition conserve la jointure `owner_account_members`, le rôle OWNER et le claim AAL2. Le nom précédent `20261204070000_owner_rpc_require_aal2.sql` est retiré du dossier des migrations afin qu'aucun rejeu ne tente d'utiliser la table avant sa création.


## Réconciliation actuelle du 5 décembre 2026 — contrôle avant rejeu

Lecture SQL Supabase effectuée en lecture seule après la fusion #285 :

- Historique distant : dernière version `20261205165504`.
- Les versions `20261203080000`, `20261205200000` et `20261205210000` ne figurent pas dans l'historique distant.
- `public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)` est absente.
- La contrainte distante `owner_agent_tasks_category_check` n'autorise encore que `CONTENU`, `APPARENCE`, `ERREUR`, `FONCTIONNALITE` et `GENERAL`.
- Les deux RPC de lease/heartbeat existent ; leurs définitions distantes doivent encore être comparées aux définitions locales complètes, en particulier le rejet de `p_lease_seconds IS NULL`.

Les trois fichiers locaux concernés ont été relus. La migration de recherche crée des tables privées OWNER, des RPC limitées à `service_role`, des leases et un rapport append-only idempotent. Les deux autres migrations étendent la contrainte des catégories et remplacent les deux RPC de lease/heartbeat en conservant les contrôles de propriétaire et de worker.

**Aucune de ces migrations n'a été appliquée à la production.** Ne pas marquer manuellement les versions comme appliquées. Le prochain contrôle doit être un rejeu complet de toutes les migrations sur une base Supabase locale jetable, suivi des tests DB et d'une comparaison des définitions SQL. La création d'une branche Supabase distante n'est pas nécessaire pour ce workflow local et ne doit pas être engagée sans confirmation de coût.
