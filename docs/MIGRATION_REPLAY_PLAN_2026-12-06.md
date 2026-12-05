# CASH ZONE — plan de replay isolé des 10 migrations en attente
Date : 2026-12-06  
Branche : `work/fix-offerwall-hmac-research-aal2-20261206`  
**Staging/disposable uniquement. Aucun db push, aucune application en production, aucun changement de secret ou de donnée de production.**

## Préconditions
1. Restaurer un snapshot cohérent de production dans un projet Supabase jetable distinct.
2. Capturer l'état initial : `supabase migration list`, `supabase db diff`, inventaire des extensions, fonctions, contraintes, policies, triggers et grants.
3. Réconcilier les 59 versions distantes avec les 69 fichiers locaux, y compris les alias. Un nom correspondant ne prouve pas l'équivalence SQL.
4. Comparer les définitions distantes aux fichiers candidats et résoudre les écarts avant replay.
5. N'importer aucun secret de production ; utiliser uniquement des secrets synthétiques dans le clone.

## Ordre chronologique
| # | Migration | Dépendances / vérifications |
|---:|---|---|
| 1 | `20261203080000_owner_research_worker.sql` | `owner_agent_tasks`, `profiles`, registre/permissions IA ; RLS OWNER/AAL2, leases service_role |
| 2 | `20261203120000_offerwall_gg_rewards.sql` | Auth, `wallets`, `transactions` ; unicité (transaction,status), crédits, inversions et concurrence |
| 3 | `20261204170000_owner_rpc_require_aal2.sql` | `owner_account_members`, `profiles`, 16 RPC et policies OWNER ; AAL1 refusé, OWNER AAL2 accepté, non-OWNER refusé |
| 4 | `20261204193000_owner_agent_scheduler_run_ledger.sql` | `owner_agent_tasks` ; invocation_id idempotent et grants service_role |
| 5 | `20261205200000_align_owner_task_categories.sql` | `owner_agent_tasks` ; valeurs historiques compatibles avec la contrainte |
| 6 | `20261205210000_harden_owner_agent_lease_nulls.sql` | RPC acquire/heartbeat et verrous ; NULL, bornes, bail expiré, mauvais worker |
| 7 | `20261205240000_owner_agent_orchestration_runtime.sql` | `owner_agent_tasks`, Auth ; journal privé et idempotence runtime |
| 8 | `20261205250000_owner_task_transitions.sql` | `owner_agent_task_events` créée en 7 ; transitions, déduplication et atomicité |
| 9 | `20261205270000_guard_missing_poker_wallet.sql` | wallets FREE/POKER ; absence du wallet POKER sans débit FREE |
| 10 | `20261205280000_reconcile_agent_manifest_registry.sql` | registre, catalogue de permissions, liens assistant ; idempotence, statut CONFIGURED |

## Tests après replay
- pgTAP : `owner_research_worker_security.sql`, `owner_rpc_aal2.sql`, `owner_agent_task_leases.sql`, `owner_agent_task_transitions.sql`, `agent_manifest_registry_sync.sql`, `ai_agent_role_permissions.sql`, `wallet_conversion_guard.sql`, `security_surface.sql`.
- Deno : `deno test supabase/functions/_shared/offerwall-gg-signature_test.ts`.
- Callback Offerwall : signature valide, montant altéré refusé, signature mal formée refusée, `test=1` sans appel au RPC de récompense.
- Concurrence : callbacks doublons/inversions ; vérifier soldes et transactions dans le clone.
- Comparer schéma final, RLS, grants, search_path, fonctions SECURITY DEFINER et absence d'accès anon. Conserver logs, sorties de tests, migration list et diff en preuves.

## Arrêt et rollback
Arrêter si une migration modifie des lignes préexistantes de façon inattendue, si une contrainte échoue, si une définition distante diverge, si AAL2 échoue ou si une dépendance manque. Corriger le fichier sur la branche, recréer le clone et rejouer depuis le snapshot initial. Rollback du test = détruire le projet jetable et recréer un clone propre ; ne pas improviser de migrations inverses.

## Limite protocolaire Offerwall.GG
La documentation officielle spécifie un HMAC sur exactement `userId:transactionId:currencyAmount`. `test` est hors digest. Ne pas l'ajouter au HMAC : les postbacks officiels échoueraient. Le callback doit renvoyer `OK` à `test=1` sans crédit et refuser les autres valeurs que `0` ou `1`. Comme `test` n'est pas signé, le HMAC ne prouve pas son intégrité : avant activation réelle, demander au fournisseur un endpoint de test distinct ou une garantie anti-rejeu adaptée. Références : https://offerwall.gg/developers/postbacks et https://offerwall.gg/developers/quickstart.
