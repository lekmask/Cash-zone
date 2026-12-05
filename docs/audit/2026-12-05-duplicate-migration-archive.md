# Audit des doublons et révisions supersédées — 5 décembre 2026

Les fichiers suivants n'étaient pas à appliquer comme nouvelles migrations de production : cinq étaient des copies strictement identiques de migrations déjà canoniques et trois étaient des révisions locales remplacées ou incompatibles par des migrations distantes plus récentes. Leurs sources complètes ont été conservées dans ce dossier puis retirées de `supabase/migrations`.

## Copies identiques octet pour octet

| Fichier archivé | Migration canonique distante | Taille comparée |
|---|---|---:|
| `20261204130000_shared_owner_account_members.sql` | `20261204161514_shared_owner_account_members.sql` | 13 721 caractères |
| `20261204110000_optimize_remaining_auth_rls_policies.sql` | `20261204112831_optimize_remaining_auth_rls_policies.sql` | 2 282 caractères |
| `20261204172500_private_chat_quota_require_aal2.sql` | `20261204175707_private_chat_quota_require_aal2.sql` | 1 133 caractères |
| `20261204181000_normalize_security_definer_search_paths.sql` | `20261204180648_normalize_security_definer_search_paths.sql` | 1 455 caractères |
| `20261204183000_validate_active_gift_catalog_purchase.sql` | `20261204175709_validate_active_gift_catalog_purchase.sql` | 3 238 caractères |

Chaque copie archivée a été comparée à son fichier canonique et était identique octet pour octet.

## Révisions locales remplacées

| Fichier archivé | Migration canonique distante | Motif |
|---|---|---|
| `20261203130000_optimize_remaining_auth_rls_policies.sql` | `20261204112831_optimize_remaining_auth_rls_policies.sql` | Les cinq politiques et leurs conditions sont reprises par la migration canonique ultérieure, avec transaction explicite |
| `20261204080000_harden_security_definer_search_path.sql` | `20261204180648_normalize_security_definer_search_paths.sql` | La migration canonique ultérieure conserve les `search_path = ''` intentionnels et ajoute une assertion de régression |
| `20261204070000_owner_rpc_require_aal2.sql` | Helpers OWNER/AAL2 déjà présents en production | Le fichier local redéfinit `is_owner_aal2()` sans `owner_account_members`; les 16 RPC ciblées utilisent déjà `is_owner()` ou `is_privileged()`, qui exigent AAL2 et l'appartenance OWNER partagée |

Ces deux sources ne sont pas identiques octet pour octet ; elles ont été examinées comme révisions remplacées. Elles ne doivent pas être réintroduites comme migrations à pousser.

## État après archivage

- 62 fichiers SQL dans `supabase/migrations`
- 59 versions dans l'historique Supabase distant
- 3 fichiers locaux non appariés restent à examiner individuellement :
  - `20261203080000_owner_research_worker.sql`
  - `20261203120000_offerwall_gg_rewards.sql`
  - `20261204193000_owner_agent_scheduler_run_ledger.sql`

Aucun SQL unique n'a été supprimé : toutes les sources archivées sont conservées intégralement dans ce dossier. Aucune migration, donnée, permission, fonction, solde ou transaction de production n'a été modifiée. Le succès des tests locaux ne vaut pas autorisation de pousser les quatre fichiers restants.
