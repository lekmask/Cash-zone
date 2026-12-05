# Audit des doublons de migrations — 5 décembre 2026

Quatre fichiers SQL locaux non présents dans l'historique distant étaient des copies strictement identiques de migrations déjà canoniques et enregistrées sur Supabase. Ils ont été archivés intégralement dans ce dossier, puis retirés de `supabase/migrations` pour éviter qu'un futur `db push` ne les traite comme de nouvelles migrations.

| Fichier archivé | Migration canonique distante | Taille comparée |
|---|---|---:|
| `20261204110000_optimize_remaining_auth_rls_policies.sql` | `20261204112831_optimize_remaining_auth_rls_policies.sql` | 2 282 caractères |
| `20261204172500_private_chat_quota_require_aal2.sql` | `20261204175707_private_chat_quota_require_aal2.sql` | 1 133 caractères |
| `20261204181000_normalize_security_definer_search_paths.sql` | `20261204180648_normalize_security_definer_search_paths.sql` | 1 455 caractères |
| `20261204183000_validate_active_gift_catalog_purchase.sql` | `20261204175709_validate_active_gift_catalog_purchase.sql` | 3 238 caractères |

Chaque copie archivée a été comparée à son fichier canonique et était identique octet pour octet. Aucun SQL unique n'a été supprimé. Aucun changement de production n'a été effectué.

Après cet archivage, 65 fichiers SQL restent dans le dossier des migrations, dont 59 versions présentes dans l'historique distant et 6 fichiers locaux non appariés qui restent bloqués pour revue individuelle. Cet audit ne vaut pas autorisation de pousser ces six fichiers.
