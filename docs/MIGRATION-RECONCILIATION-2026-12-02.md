# CASH ZONE — réconciliation des migrations Supabase

Date : 2 décembre 2026  
Projet Supabase : `cash-zone` (`gsybqmxspsuvtypmhtwr`)  
Branche : `fix/root-files-audit-2026-12-02`

## Résultat

Le relevé Supabase en lecture seule contient 26 versions. Les sources SQL locales ont été comparées aux instructions enregistrées dans `supabase_migrations.schema_migrations`. Le rapport de comparaison est conservé dans `docs/RECONCILIATION-MIGRATIONS-SUPABASE-2026-12-02.md` : les 26/26 sources sont équivalentes après normalisation des commentaires, espaces et délimiteurs dollar; la source locale `secure_integration_admin` inclut désormais le `DROP TRIGGER IF EXISTS` présent à distance.

Les noms des fichiers locaux ont été renommés pour reprendre les versions et noms exacts de l'historique distant. Le renommage réutilise les mêmes blobs SQL : il ne modifie aucun corps SQL.

**Limite :** le snapshot ci-dessous conserve les couples version/nom, pas un checksum du SQL distant. Le contrôle automatisé vérifie les noms et versions; il ne remplace pas la comparaison SQL documentée.

## Historique distant

| Version | Nom |
|---|---|
| `20261130193623` | `001_cash_zone` |
| `20261130193625` | `002_global_compliance_allowlist` |
| `20261130193627` | `003_poker_whitelabel` |
| `20261130193633` | `004_owner_only_area` |
| `20261130193635` | `005_owner_agent_tasks` |
| `20261130193638` | `006_single_owner_account` |
| `20261130193640` | `007_activate_referrals_and_missions` |
| `20261130193643` | `008_simulated_poker_deposits` |
| `20261130193647` | `009_demo_slots` |
| `20261130193650` | `010_telegram_accounts` |
| `20261130193652` | `011_owner_console` |
| `20261130193655` | `012_prediction_agent_quota` |
| `20261130193657` | `013_private_chat_quota` |
| `20261130193702` | `014_lock_down_client_mutations` |
| `20261130193704` | `015_api_role_grants` |
| `20261130193707` | `016_validate_wallet_amounts` |
| `20261130193709` | `017_repair_existing_accounts` |
| `20261130193721` | `018_restrict_public_helper_functions` |
| `20261201210527` | `019_withdrawal_compliance_gate` |
| `20261202003642` | `add_ayet_rewards_integration` |
| `20261202034515` | `private_chat_owner_quota` |
| `20261202035748` | `021_profiles_access_hardening` |
| `20261202040208` | `022_rls_policy_initplan_optimization` |
| `20261202073354` | `secure_integration_admin` |
| `20261202075556` | `secure_poker_entrypoints` |
| `20261202075627` | `require_auth_for_missions_and_gifts` |

## Contrôles de sécurité en lecture seule

- 33 tables publiques; RLS activé sur 33/33.
- 26 migrations distantes.
- 6 Edge Functions actives.
- Auth : protection des mots de passe compromis désactivée; action Dashboard requise.
- Advisors : 27 avertissements SECURITY DEFINER et 19 avertissements de politiques permissives multiples. Les fonctions doivent être examinées individuellement; aucune révocation globale.
- France : poker argent réel désactivé; revue juridique, âge et KYC requis.
- Données préexistantes observées : 2 profils, 6 wallets, 2 transactions. Aucune donnée n'a été modifiée.

## Contrôle local

```bash
npm run supabase:migrations:verify
```

Les migrations locales supplémentaires, si elles existent, sont signalées comme en attente. Le contrôle ne les applique pas.

## Déploiement

Le push de base reste bloqué par défaut. Le script de déploiement doit d'abord exécuter un dry-run explicite et ne peut appliquer des migrations qu'après validation du contenu SQL, sauvegarde restaurable et confirmation séparée.

**NO-GO production** tant que le dry-run, la restauration de sauvegarde et les tests USER/OWNER ne sont pas validés. Aucun push ni déploiement n'a été effectué pendant cette réconciliation.
