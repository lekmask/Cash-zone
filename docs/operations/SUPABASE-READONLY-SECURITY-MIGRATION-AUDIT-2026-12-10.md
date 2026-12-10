# Supabase CASH ZONE — audit en lecture seule sécurité et migrations (10 décembre 2026)

## Périmètre

Inspection SQL en lecture seule du projet Supabase CASH ZONE `gsybqmxspsuvtypmhtwr`, sans DDL/DML, sans changement de grants, sans migration, sans modification de solde et sans accès à des secrets.

## État des migrations

- Historique Supabase distant : 62 migrations.
- Fichiers `supabase/migrations/*.sql` sur `main` : 73.
- 20 fichiers locaux ont un préfixe de version absent de l'historique distant.
- 9 entrées distantes utilisent des préfixes différents des fichiers locaux correspondants.
- Il n'y a pas de doublon de préfixe local dans la liste des 73 fichiers.

Les 20 fichiers présents localement mais absents de l'historique distant sont :

```text
20261203080000_owner_research_worker.sql
20261203120000_offerwall_gg_rewards.sql
20261204170000_owner_rpc_require_aal2.sql
20261204193000_owner_agent_scheduler_run_ledger.sql
20261205010000_secure_wheel_randomness.sql
20261205020000_blomp_multi_account_manager.sql
20261205030000_user_assistant_quota.sql
20261205030100_prediction_runs_history.sql
20261205090000_022_complete_user_profiles.sql
20261205170000_owner_architecture_live_config.sql
20261205170100_assistant_cloud_history.sql
20261205180000_assistant_foreman_chat.sql
20261205190000_enable_rls_scoped_realtime_sync.sql
20261205200000_align_owner_task_categories.sql
20261205210000_harden_owner_agent_lease_nulls.sql
20261205240000_owner_agent_orchestration_runtime.sql
20261205250000_owner_task_transitions.sql
20261205270000_guard_missing_poker_wallet.sql
20261205280000_reconcile_agent_manifest_registry.sql
20261206010000_ayet_chargeback_idempotency.sql
```

Ne pas interpréter automatiquement un préfixe absent comme une migration à pousser : certaines entrées distantes sont des alias/versions historiques. Chaque fichier doit être rapproché de son contenu SQL et du schéma réel.

### Blocage confirmé sur la passerelle OWNER

Les migrations locales `20261205240000_owner_agent_orchestration_runtime.sql` et `20261205250000_owner_task_transitions.sql` ne figurent pas dans l'historique distant.

Vérification directe du catalogue PostgreSQL :
- `public.owner_agent_task_events` : absente.
- `public.owner_agent_runtime_runs` : absente.
- `owner_agent_owner_submit_task` : absente.
- `owner_agent_owner_transition_task` : absente.

Ceci confirme que les objets décrits par ces deux migrations ne sont pas présents sur le projet connecté. La fusion du code dans `main` ne suffit donc pas à mettre à niveau le schéma distant. Les appels qui dépendent de ces objets ne doivent pas être considérés opérationnels en production.

Séquence candidate documentée : examiner puis, après sauvegarde, validation SQL et autorisation explicite, appliquer dans l'ordre `20261205240000` puis `20261205250000`. Aucune de ces migrations n'a été appliquée pendant cet audit.

## Fonctions SECURITY DEFINER

Le catalogue PostgreSQL renvoie 55 fonctions SECURITY DEFINER dans le schéma `public` :
- 35 exécutables par `authenticated`.
- 0 exécutables par `anon`.
- 20 non exécutables par `authenticated`.

Le lint Supabase signale les 35 fonctions exécutables par les utilisateurs connectés. Ce résultat est un signal de revue, pas une preuve de vulnérabilité pour chacune : plusieurs fonctions sont des RPC utilisateur attendues et contrôlent `auth.uid()`, le rôle, l'AAL2, la propriété de la ressource ou la juridiction.

Échantillon de fonctions examinées :
- `configure_wheel` vérifie `is_owner()` avant de modifier la configuration de la roue.
- `owner_adjust_wallet` vérifie OWNER, interdit l'auto-ajustement du compte propriétaire, protège les comptes OWNER/ADMIN/SYSTEM, borne le montant et journalise la correction. Ne pas modifier sans tests de non-régression des soldes.
- `convert_free_to_poker` vérifie l'identité, le solde FREE et applique le ratio 2:1, avec transaction de journalisation.
- `request_withdrawal` vérifie le pays, la configuration de conformité, l'examen juridique, l'âge et le KYC selon la juridiction.
- `join_poker_table` vérifie la configuration juridique, l'autorisation de la table, l'âge et le KYC pour le mode réel.
- `open_free_poker_session` limite l'appel au mode FREE et exige un fournisseur gratuit configuré.
- Les quotas de l'assistant vérifient l'utilisateur, son rôle et/ou l'AAL2.

Ces fonctions doivent être revues intégralement (corps complet, grants, chemins d'appel et tests) avant de décider de révoquer ou conserver EXECUTE. Ne pas retirer en masse les grants : cela casserait potentiellement des parcours légitimes. Aucun grant n'a été modifié.

## Tables RLS sans politique

Le contrôle direct du catalogue identifie 26 tables du schéma `public` avec RLS activé et sans politique. Pour les 26, les privilèges directs `SELECT` sont absents pour `anon` et `authenticated`.

Ces tables comprennent des registres internes de gouvernance IA, d'audit, de mémoire, de liaison Telegram, de gestion OWNER, de quotas et de callbacks AYET. L'absence de politique est cohérente avec un verrouillage complet par défaut dans ce cas ; ne pas créer de politique générique ni ouvrir ces tables à l'API.

## Actions recommandées — sans exécution automatique

1. Sauvegarder et comparer le schéma distant aux migrations locales.
2. Examiner ligne par ligne les migrations `20261205240000` et `20261205250000`, puis tester sur une base jetable.
3. Vérifier les dépendances des fonctions RPC OWNER et le code worker avant d'autoriser l'application.
4. Activer la protection des mots de passe compromis dans Supabase Auth après validation du parcours de connexion.
5. Revoir les 35 fonctions signalées individuellement ; préserver les RPC qui ont un contrôle d'accès explicite et un besoin client démontré.
6. Conserver les 26 tables RLS sans politique verrouillées tant qu'aucun besoin d'accès client n'est documenté.

## Résultat

Lecture seule. Aucun SQL de modification, migration, grant, politique RLS, paramètre Auth, portefeuille, secret ou déploiement n'a été modifié.
