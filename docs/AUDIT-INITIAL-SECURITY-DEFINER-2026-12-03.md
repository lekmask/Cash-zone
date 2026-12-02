# Audit initial — fonctions SECURITY DEFINER

Date : 2026-12-03
Branche : audit/security-definer-inventory-2026-12-03
Portée : lecture statique des 29 fichiers SQL de supabase/migrations présents dans main.

## Résultat et limites

Le relevé Supabase Advisor précédemment observé signalait 27 fonctions SECURITY DEFINER exécutables par authenticated. Le présent contrôle local a parcouru les définitions de fonctions contenues dans les migrations et identifié plusieurs familles métier et OWNER, souvent redéfinies dans plusieurs migrations successives.

**Ce document est un triage statique, pas une validation des privilèges effectifs.** Les migrations décrivent l'historique et contiennent des définitions remplacées ; une présence de auth.uid(), d'un contrôle OWNER ou d'un search_path dans le texte ne prouve pas à elle seule que la fonction finale est sûre. Les GRANT/REVOKE, signatures surchargées, rôles effectifs, politiques RLS et versions réellement appliquées doivent être vérifiés dans une base isolée reconstruite à partir de l'historique. Aucun test n'a été exécuté contre la production.

## Familles de fonctions repérées dans les migrations

| Famille | Noms repérés dans l'historique | Vérifications requises |
|---|---|---|
| Identité / helpers | handle_new_user, is_privileged, is_owner | search_path, accès auth.uid, grants, comportement trigger et élévation de privilèges |
| Missions / récompenses | submit_mission, approve_mission, owner_review_mission, verify_ad_view, spin_wheel, record_referral_commission, record_owner_bonus | ownership, idempotence, validation de l'événement source, contrôle OWNER, absence de double crédit |
| Portefeuille / achats / retraits | credit_free, convert_free_to_poker, request_withdrawal, purchase_gift_card | transaction atomique, verrou portefeuille, limites, KYC/juridiction, anti-rejeu et privilèges effectifs |
| Poker démo / juridiction | join_poker_table, set_user_jurisdiction, open_free_poker_session, simulate_poker_deposit, play_demo_slots | distinction démo/réel, âge/juridiction, absence de crédit réel, validation de session |
| Console OWNER | owner_list_users, owner_set_user_role, owner_set_user_suspended, owner_save_mission, owner_delete_mission, owner_save_gift_card, owner_delete_gift_card, owner_set_catalog_active, owner_list_withdrawals, owner_review_withdrawal, owner_adjust_wallet, configure_wheel | garde OWNER côté serveur, MFA/réauth si nécessaire, journalisation, limitation des opérations financières |
| Quotas IA | consume_prediction_agent_quota, consume_private_chat_quota | identité utilisateur, atomicité du compteur, limites de coût, contournement de quota |

Cette liste est une liste de noms repérés dans l'historique SQL ; elle peut contenir des définitions remplacées et ne doit pas être interprétée comme le nombre de fonctions actives dans la base.

## Observations de triage

- Les migrations initiales et correctives fixent fréquemment un search_path explicite. Il faut vérifier la définition finale de chaque signature, pas seulement la première occurrence.
- Plusieurs fonctions OWNER manipulent des rôles, suspensions, retraits ou portefeuilles. Elles sont à classer « haute criticité » et à tester avec des identités synthétiques non-OWNER et OWNER.
- Les fonctions de récompense, roue, missions et callbacks doivent être examinées pour idempotence et contrôle de la source avant tout crédit.
- Les fonctions poker doivent rester strictement en mode démo tant que la conformité et un partenaire autorisé ne sont pas validés.
- La présence d'un test SQL vérifiant l'existence d'un search_path ou d'un GRANT ne suffit pas à démontrer l'absence de privilège excessif.

## Prochaine procédure d'audit

1. Construire une base Supabase locale jetable depuis les 29 migrations et récupérer les signatures finales via pg_proc/pg_get_functiondef.
2. Pour chaque signature : relever prosecdef, proconfig/search_path, propriétaire, ACL/EXECUTE pour PUBLIC/anon/authenticated/service_role, arguments et surcharge.
3. Associer chaque fonction à son contrôle d'identité : auth.uid(), auth.role(), is_owner() ou vérification explicite d'un rôle métier.
4. Vérifier les accès aux tables touchées, RLS, SECURITY INVOKER/DEFINER et search_path contre les objets non qualifiés.
5. Ajouter des tests pgTAP positifs et négatifs par famille, y compris appel anonyme, USER, OWNER et service_role.
6. Documenter les signatures actives et les risques avec les preuves de la base locale.
7. Ne préparer aucune migration de production avant revue indépendante, sauvegarde restaurable, dry-run et approbation explicite.

## Décision

Statut : EN COURS — inventaire statique commencé ; audit final des 27 entrées Advisor non terminé. Aucun GRANT/REVOKE, aucune migration, aucun changement de données ou de production n'a été effectué.