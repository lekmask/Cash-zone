# CASH ZONE CLOUD — Complément d'audit Supabase

Date : 5 décembre 2026  
Projet : `gsybqmxspsuvtypmhtwr`  
Périmètre : lecture des définitions SQL et des privilèges, sans mutation.

## 1. Rectification sur les fonctions SECURITY DEFINER

L'advisor Supabase signale des fonctions SECURITY DEFINER accessibles au rôle `authenticated`. L'inspection SQL des droits effectifs et des définitions montre que cette alerte ne doit pas être interprétée comme 32 failles exploitables.

Constats :
- Les fonctions de gestion OWNER examinées contrôlent généralement `is_owner()` ou `is_privileged()` avant la mutation.
- Les fonctions de gestion des tâches IA et les fonctions d'intégration les plus sensibles sont réservées au rôle `service_role` dans les privilèges interrogés.
- Les fonctions de messagerie vérifient `auth.uid()` et limitent les lectures au destinataire.
- Les fonctions de quotas et de jeu gratuit sont limitées à l'utilisateur authentifié et à ses propres données.
- `set_user_jurisdiction` contient un contrôle `is_privileged()` avant de modifier un profil.
- `record_referral_commission` vérifie également `is_privileged()`, et n'est pas exécutable par `authenticated` selon les privilèges interrogés.

Ces éléments réduisent le risque immédiat par rapport à une simple lecture de l'advisor. Il reste nécessaire de vérifier les corps complets, les droits hérités, les fonctions appelées, les triggers et les tests négatifs avec un compte USER. Aucune révocation globale n'est recommandée.

## 2. Tables RLS sans policy

Les 16 tables concernées sont :
- ai_agent_assistant_links
- ai_agent_permission_grants
- ai_agent_registry
- ai_permission_audit
- ai_permission_catalog
- ayet_reward_events
- integration_admin_audit
- integration_admin_operations
- owner_account_members
- owner_agent_resource_locks
- owner_agent_specialists
- owner_architecture_snapshots
- owner_telegram_links
- prediction_agent_usage
- private_chat_usage
- telegram_accounts

L'absence de policy bloque normalement l'accès direct via les rôles API soumis à RLS. Plusieurs de ces tables sont des tables internes OWNER/IA qui peuvent être volontairement accessibles uniquement par RPC ou service_role. Il faut confirmer ce modèle et tester que les utilisateurs ordinaires ne peuvent ni lire ni modifier ces données. Ne pas ajouter une policy permissive par défaut.

## 3. Correction ciblée identifiée : aléa de la roue

La fonction `public.spin_wheel(text)` utilisait `random()` pour déterminer les récompenses. Cette source pseudo-aléatoire n'est pas appropriée pour un tirage de récompenses.

Vérifications effectuées :
- `pgcrypto` est déjà installé dans le schéma `extensions`.
- `extensions.gen_random_bytes(integer)` est disponible.
- La fonction de roue existante authentifie l'utilisateur, verrouille son portefeuille, contrôle le quota quotidien et exige des probabilités totalisant 100 %.

Une migration additive a remplacé uniquement la source d'aléa par 32 bits provenant de `extensions.gen_random_bytes(4)`, sans changer les règles métier, les tables, les soldes ou les privilèges. Elle se trouve dans `supabase/migrations/20261205010000_secure_wheel_randomness.sql`.

**Statut :** PR #223 fusionnée après contrôles CI ; migration appliquée au projet Supabase le 5 décembre 2026. Vérification SQL post-déploiement : la fonction utilise `extensions.gen_random_bytes(4)`, conserve `SECURITY DEFINER` et reste exécutable par `authenticated` mais pas par `anon`. Aucun portefeuille ni historique n'a été modifié par cette migration.

## 4. Points qui restent P0

1. Rapprochement exact des 3 wallets actifs et des 6 de la sauvegarde, puis contrôle des transactions.
2. Tests négatifs USER vs OWNER sur chaque RPC de mutation.
3. Vérification des grants effectifs, des fonctions trigger et des search_path.
4. Confirmer que le schéma de sauvegarde n'est pas exposé via les API.
5. Tester une restauration isolée avant toute opération de récupération.

Aucun solde, profil, rôle, paramètre métier, secret, fonction distante ou migration de production n'a été modifié.
