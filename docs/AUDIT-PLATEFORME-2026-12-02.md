# CASH ZONE — état technique consolidé

Date de lecture : 2 décembre 2026  
Projet Supabase : `gsybqmxspsuvtypmhtwr`  
Dépôt : `lekmask/Cash-zone`

Ce document consigne uniquement les observations obtenues en lecture seule. Il ne vaut ni validation de production ni autorisation de modification.

## Audit Google Cloud local\n\nLe script `scripts/owner-audit.sh` fournit deux modes sans écriture : `--static` vérifie la structure et la syntaxe ; `--full` interroge le projet GCP, les rôles IAM (noms uniquement), les comptes de service, les pools WIF et les APIs activées. Il nécessite une session `gcloud` active et `jq`. La CI exécute uniquement `--static`. Le mode complet doit être lancé par l'utilisateur dans Cloud Shell après vérification de son compte et du projet.\n\n## État des services

| Service | État observé | Conséquence |
|---|---|---|
| Supabase | `ACTIVE_HEALTHY`, PostgreSQL 17, région `eu-west-3` | Base joignable pour audit en lecture seule |
| Cloudflare Worker `cash-zone` | Déploiement le plus récent consulté : 100 % du trafic sur une version | Hébergement actif ; aucun binding déclaré dans les réglages inspectés |
| Vercel `cash-zone` | Projet `live=false`; dernier déploiement `ERROR`, code `git_info_fail` | Projet non confirmé comme production ; ne pas le traiter comme panne du site principal |
| Google Cloud | Pas de connecteur GCP direct disponible dans cette session | L'IAM réel n'a pas été modifié ni certifié ; revue du dépôt seulement |

## GitHub / CI

Sur le commit de la branche de hiérarchie, le workflow `CASH ZONE - Quality checks` (run 589) a terminé avec succès :
- installation npm ;
- validation de la configuration Supabase et de la baseline des migrations ;
- audit des dépendances npm ;
- build Vite ;
- smoke tests UX et garde-fous portefeuille ;
- vérification des fichiers HTML et assets générés.

Cette CI ne compile pas la fonction Edge Deno modifiée. Une vérification Deno explicite et des tests de la hiérarchie doivent être ajoutés avant déploiement.

## Supabase — sécurité

### Fonctions SECURITY DEFINER

L'inventaire SQL confirme 34 fonctions `SECURITY DEFINER` dans le schéma public, dont 27 exécutables par `authenticated`. L'advisor Supabase rapporte le même nombre.

Il ne faut pas révoquer globalement ces droits : certaines RPC sont conçues pour l'utilisateur connecté et contrôlent `auth.uid()`, le rôle OWNER ou des conditions de conformité. Les définitions inspectées comprennent notamment :
- `configure_wheel`, `owner_adjust_wallet`, `owner_set_user_role` : contrôle OWNER ;
- `set_user_jurisdiction` : contrôle privilégié ;
- `request_withdrawal` : identité utilisateur, juridiction, règles d'âge/KYC et verrouillage du portefeuille ;
- `purchase_gift_card` : débit du portefeuille de l'utilisateur connecté ;
- `join_poker_table` : contrôles juridictionnels, autorisation, âge et KYC pour le poker réel ;
- `play_demo_slots` et `simulate_poker_deposit` : opérations explicitement simulées.

Les autres définitions et grants doivent encore être revus individuellement, avec des tests négatifs sur les rôles USER, SUPPORT, MODERATOR et OWNER.

### Tables RLS sans politique

Six tables RLS n'ont aucune politique :
- `ayet_reward_events`
- `integration_admin_audit`
- `integration_admin_operations`
- `prediction_agent_usage`
- `private_chat_usage`
- `telegram_accounts`

L'absence de politique bloque normalement l'accès par les rôles API soumis à RLS. Cela peut être intentionnel pour des tables manipulées uniquement par les fonctions serveur. Confirmer les usages et les grants avant d'ajouter une politique.

### Performances

L'analyse SQL a identifié 24 clés étrangères sans index couvrant :
- `ad_views(advertisement_id)`, `ad_views(user_id)`
- `admin_logs(actor_id)`
- `ayet_reward_events(user_id)`
- `compliance_settings(updated_by)`
- `gift_cards(catalog_id)`
- `gift_orders(gift_card_id)`, `gift_orders(user_id)`
- `mission_completions(mission_id)`
- `notifications(user_id)`
- `owner_agent_tasks(owner_id)`
- `owner_bonuses(owner_id)`
- `poker_games(table_id)`
- `poker_players(user_id)`
- `poker_provider_settings(updated_by)`
- `poker_transactions(user_id)`
- `profiles(referred_by)`
- `referral_commissions(referred_id)`, `referral_commissions(referrer_id)`
- `referrals(referrer_id)`
- `transactions(user_id)`
- `wheel_configurations(updated_by)`
- `wheel_spins(reward_id)`
- `withdrawals(user_id)`

Les tailles estimées des tables observées sont faibles (la plupart entre 16 et 48 kB). Ces index sont des candidats raisonnables, mais ils doivent être ajoutés par une migration versionnée après contrôle des noms d'index, de l'historique et d'un environnement de test.

L'advisor performance signale aussi 19 groupes de politiques permissives multiples. Une consolidation n'est acceptable qu'après comparaison des expressions `USING` / `WITH CHECK` et des rôles : une politique fusionnée doit préserver exactement l'accès attendu.

### Authentification

La protection Supabase contre les mots de passe compromis est désactivée. Elle doit être activée depuis la configuration Auth après vérification de l'impact sur les parcours de connexion et récupération. MFA OWNER doit également être testé.

## Actions à traiter dans les prochains lots

1. Ajouter Deno check et tests de l'Edge Function contre les réponses fournisseur, le timeout, les erreurs partielles et les refus 401/403.
2. Concevoir la file durable et les verrous atomiques avec leases, idempotence, reprise, limites et journal d'audit. Réconcilier la migration avec les 26 migrations distantes avant application.
3. Préparer une migration d'index pour les 24 clés étrangères, puis valider le plan sur staging.
4. Revoir les 27 RPC appelables et leurs grants une par une ; ne pas révoquer en bloc.
5. Examiner les 6 tables RLS sans politique et les 19 groupes de politiques multiples.
6. Activer la protection contre les mots de passe compromis et tester MFA OWNER.
7. Diagnostiquer le lien Git Vercel seulement si ce projet doit rester utilisé ; Cloudflare est la cible hébergement observée.
8. Réaliser la recette Web, iPhone et Telegram avant toute bascule de domaine.

## Actions non réalisées

Aucune migration Supabase appliquée, aucun grant/policy modifié, aucun solde ou compte changé, aucun secret lu ou remplacé, aucun Worker/Edge Function déployé, aucune ressource GCP modifiée et aucun déploiement Vercel relancé.
