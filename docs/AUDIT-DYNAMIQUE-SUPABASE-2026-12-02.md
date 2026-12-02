# Audit dynamique Supabase et API — 2026-12-02

## Périmètre et méthode

- Dépôt : `lekmask/Cash-zone`
- Branche auditée : `fix/root-files-audit-2026-12-02`
- Projet Supabase : `cash-zone` (`gsybqmxspsuvtypmhtwr`), région `eu-west-3`
- Statut observé : `ACTIVE_HEALTHY`
- Méthodes : inventaire réel des tables, migrations et Edge Functions déployées ; lecture de `pg_policies`, privilèges SQL et définitions de fonctions ; consultation des alertes Supabase Security.
- Contraintes respectées : aucune écriture SQL, aucune migration, aucun appel de fonction métier, aucun changement de secret, aucun déploiement.

## Résumé exécutif

L'audit confirme que RLS est activé sur les tables publiques examinées. Plusieurs contrôles sensibles sont correctement présents dans les définitions SQL et les Edge Functions. Il reste toutefois des alertes de configuration et des tests d'isolation inter-comptes à exécuter avec des comptes de test dédiés.

## Résultats

### 1. RLS et privilèges

- RLS est activé sur les tables publiques examinées.
- Les tables suivantes ont RLS activé sans politique déclarée : `ayet_reward_events`, `integration_admin_audit`, `integration_admin_operations`, `prediction_agent_usage`, `private_chat_usage`, `telegram_accounts`.
- L'absence de politique signifie un refus d'accès via les rôles API ordinaires ; cela est cohérent pour des tables réservées au backend/service role, sous réserve de confirmer les grants et l'usage des clés privilégiées.
- `profiles` : le rôle `authenticated` ne possède pas de privilège UPDATE au niveau table ; seule la colonne `display_name` est modifiable. Les colonnes `role`, `country_code`, `age_verified` et `kyc_verified` ne sont pas modifiables directement par ce rôle.
- `wallets` et `transactions` disposent de certains privilèges SQL au niveau table, mais aucune politique RLS d'UPDATE sur les portefeuilles ni d'INSERT sur les transactions n'a été trouvée. Les accès PostgREST correspondants doivent donc être refusés par RLS.

### 2. Fonctions SECURITY DEFINER

Supabase signale 27 fonctions SECURITY DEFINER exécutables par `authenticated`. Cette alerte est à examiner fonction par fonction et ne prouve pas à elle seule une faille.

Les définitions examinées montrent notamment :
- `owner_set_user_role`, `owner_adjust_wallet`, `configure_wheel`, `owner_review_mission` et `owner_review_withdrawal` vérifient le rôle OWNER côté serveur avant l'opération.
- `is_owner` lit le rôle depuis `profiles` en utilisant `auth.uid()`.
- `convert_free_to_poker`, `spin_wheel`, `submit_mission`, `purchase_gift_card` et `request_withdrawal` imposent une identité authentifiée et/ou agissent sur les données du compte courant.
- Les fonctions de quotas IA vérifient `auth.uid()`; le quota du chat privé vérifie aussi le rôle OWNER.

Les alertes de linter doivent être conservées comme points de revue, même lorsque le contrôle d'accès est présent dans le corps de la fonction.

### 3. Portefeuille, retraits et jeux

- La conversion FREE vers POKER applique le ratio actuellement codé de 2 FREE pour 1 POKER et verrouille les lignes de portefeuille pendant l'opération.
- La demande de retrait utilise le portefeuille REWARD, verrouille sa ligne et exige la juridiction, la validation juridique, l'âge et le KYC selon les paramètres applicables.
- Pour la juridiction FR observée : `real_money_poker_enabled=false`, `legal_review_required=true`, `age_verification_required=true`, `kyc_required=true`. Le poker en argent réel et les retraits sont donc bloqués par la configuration actuelle.
- `simulate_poker_deposit` et `play_demo_slots` sont des fonctions de démonstration accessibles aux utilisateurs authentifiés et modifient le portefeuille POKER de démonstration. Elles marquent explicitement les transactions comme simulées et non payées. Il faut maintenir une séparation stricte entre ce portefeuille de démonstration et toute valeur monétaire ou retirable.

### 4. Juridiction et contrôle OWNER

- `set_user_jurisdiction` exige `is_privileged()`, qui délègue à `is_owner()`; un utilisateur ordinaire ne peut donc pas choisir directement sa juridiction via cette fonction.
- Les fonctions OWNER examinées contrôlent le rôle côté serveur et journalisent les opérations sensibles.
- Les contrôles croisés réels avec un compte non-OWNER et un compte OWNER de test restent à exécuter via des sessions dédiées.

### 5. Edge Functions déployées

Six fonctions Edge sont déclarées actives :
- `private-chat` — JWT requis.
- `owner-control-agent` — JWT requis.
- `ayet-rewards` — JWT Supabase désactivé, authentification spécifique par signature webhook à vérifier lors d'un test HTTP contrôlé.
- `prediction-agent` — JWT requis.
- `telegram-auth` — JWT Supabase désactivé, validation cryptographique Telegram dans le code déployé.
- `integration-control-agent` — JWT requis.

Les deux endpoints sans vérification JWT standard doivent rester protégés par leur mécanisme spécifique (signature HMAC, fraîcheur et validation du payload). Les appels HTTP négatifs/positifs n'ont pas été lancés pendant cet audit afin de ne pas déclencher de traitement métier ni d'écrire de données.

### 6. Alertes Supabase

- Alerte : protection des mots de passe compromis désactivée. Action recommandée dans les paramètres Auth Supabase.
- Alerte : 27 fonctions SECURITY DEFINER exécutables par `authenticated`, à examiner selon les gardes internes et le besoin fonctionnel.
- Alerte informative : six tables RLS sans politique, probablement réservées au backend ; confirmer les privilèges et l'absence de lecture directe via les rôles API.

## Tests restant à effectuer

Les vérifications suivantes nécessitent deux comptes de test dédiés et des sessions JWT non privilégiées/privilégiées :
1. Tentative de lecture croisée des profils, portefeuilles, transactions, retraits et commandes cadeau.
2. Tentatives de mutation directe des rôles, soldes, transactions et statuts de retrait.
3. Appels des RPC OWNER avec un utilisateur standard : résultat attendu = refus.
4. Appels HTTP négatifs de `telegram-auth` et `ayet-rewards` avec signature absente/invalide, sans callback fournisseur réel.
5. Tests positifs sur environnement de test uniquement, avec données jetables.

Ces tests HTTP authentifiés n'ont pas été présentés comme réussis : aucun JWT de comptes de test n'a été fourni/utilisé et aucun appel métier n'a été envoyé.

## Conclusion

Aucune écriture ni modification de données n'a été effectuée pendant cet audit. Les contrôles SQL observés montrent une base de sécurité structurée, mais l'audit n'est pas une certification complète : l'isolation inter-comptes et les réponses HTTP doivent encore être validées avec des identités de test. La protection des mots de passe compromis doit être activée après vérification des paramètres de déploiement.
