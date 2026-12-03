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

## 4. Vérification du catalogue PostgreSQL distant — 3 décembre 2026

Un relevé SQL **strictement en lecture seule** a été exécuté sur le projet Supabase `gsybqmxspsuvtypmhtwr`.

Résultat du catalogue `pg_proc` :
- 34 fonctions `SECURITY DEFINER` dans le schéma `public`.
- 27 d'entre elles sont exécutables par `authenticated`.
- Aucune n'est exécutable par `anon`.
- Les 27 signatures observées ont un `search_path` explicitement configuré dans `proconfig`.
- Le contrôle de motif sur les définitions trouve un appel direct à `auth.uid()` dans 23 signatures ; quatre n'en contiennent pas directement : `is_privileged()`, `owner_list_users(text)`, `owner_list_withdrawals(text)` et `set_user_jurisdiction(uuid,text)`. Ces quatre définitions référencent un garde-fou `is_owner()` / `is_privileged()` ; cela doit être confirmé par lecture de leur définition finale et par tests, pas accepté sur la seule présence du nom.

Les 27 signatures exécutables par `authenticated` sont :
`configure_wheel(text,integer,text,jsonb)`, `consume_prediction_agent_quota()`, `consume_private_chat_quota()`, `convert_free_to_poker(numeric)`, `is_owner()`, `is_privileged()`, `join_poker_table(uuid)`, `open_free_poker_session(uuid)`, `owner_adjust_wallet(uuid,text,numeric,text)`, `owner_delete_gift_card(uuid)`, `owner_delete_mission(uuid)`, `owner_list_users(text)`, `owner_list_withdrawals(text)`, `owner_review_mission(uuid,text,text)`, `owner_review_withdrawal(uuid,text,text)`, `owner_save_gift_card(uuid,text,text,text,numeric,numeric,integer,boolean)`, `owner_save_mission(uuid,text,text,numeric,boolean)`, `owner_set_catalog_active(uuid,boolean)`, `owner_set_user_role(uuid,text)`, `owner_set_user_suspended(uuid,boolean,text)`, `play_demo_slots()`, `purchase_gift_card(uuid)`, `request_withdrawal(numeric)`, `set_user_jurisdiction(uuid,text)`, `simulate_poker_deposit(numeric)`, `spin_wheel(text)`, `submit_mission(uuid,jsonb)`.

### Interprétation et limites

- Le signal Advisor « exécutable par authenticated » est confirmé, mais ne signifie pas que les 27 fonctions sont vulnérables : plusieurs sont des RPC métier prévues pour les utilisateurs authentifiés et doivent vérifier leur identité/ressource.
- Le résultat de recherche de motif n'est qu'un triage. Il ne prouve ni l'ordre de validation, ni la propriété de la ligne, ni l'absence de fuite, ni l'atomicité métier.
- Ne pas révoquer en bloc les droits de ces fonctions : cela pourrait casser les parcours utilisateur et OWNER.
- Les six tables RLS sans policy sont distinctes de cet inventaire ; le relevé de grants confirme qu'aucun privilège de table n'est accordé à `authenticated` pour ces six tables.
- Supabase Advisor signale aussi 19 groupes de policies permissives multiples et la protection des mots de passe compromis désactivée. Ces sujets doivent être traités par lots indépendants et testés.

### Suite exigée

1. Extraire la définition finale de chacune des 27 signatures avec `pg_get_functiondef` et vérifier propriétaire, ACL complètes, `search_path`, appels imbriqués et tables touchées.
2. Associer chaque fonction à son contrat : utilisateur propriétaire, OWNER, service role ou appel système.
3. Écrire des tests pgTAP négatifs et positifs par famille, notamment appel anonyme, utilisateur A sur ressource B, utilisateur non-OWNER, OWNER, montants invalides, rejeu et opérations simultanées.
4. Ne modifier aucun GRANT/REVOKE avant d'avoir prouvé la règle attendue et les dépendances applicatives.

**Statut :** inventaire live de métadonnées confirmé ; revue sémantique complète et tests multi-identités toujours ouverts. Aucune écriture SQL ou modification de production n'a été effectuée.


## 5. Revue sémantique ciblée de quatre signatures — lecture seule

Les quatre fonctions précédemment identifiées sans appel direct à `auth.uid()` ont été relues via `pg_get_functiondef` sur la base distante.

| Fonction | Garde-fou constaté | Conclusion de ce contrôle |
|---|---|---|
| `is_privileged()` | Délègue explicitement à `public.is_owner()` | Garde-fou cohérent ; aucun droit anon |
| `owner_list_users(text)` | Refuse si `public.is_owner()` est faux ; borne la recherche à 120 caractères et les résultats à 200 | Endpoint OWNER explicite ; expose e-mail/profil à OWNER, à garder strictement protégé |
| `owner_list_withdrawals(text)` | Refuse si `public.is_owner()` est faux ; statut limité à une liste fermée et résultats limités à 200 | Endpoint OWNER explicite ; données financières/personnelles sensibles |
| `set_user_jurisdiction(uuid,text)` | Vérifie `public.is_privileged()`, qui délègue à `is_owner()` ; code pays limité à deux caractères | Garde-fou OWNER indirect ; validation syntaxique ISO alpha-2, mais pas de validation d'appartenance à la liste ISO |

La définition distante de `is_owner()` vérifie `public.profiles.id = auth.uid()` et `role = 'OWNER'`. Les quatre fonctions ont un `search_path` configuré, sont exécutables par `authenticated` et non exécutables par `anon`. Les ACL observées incluent aussi `postgres` et `service_role`, attendus pour l'administration et le backend.

### Revue élargie des 27 fonctions accessibles à authenticated

Un triage du catalogue live des 27 fonctions SECURITY DEFINER exécutables par `authenticated` a été effectué :
- toutes ont un `search_path` explicite ;
- aucune ne contient de SQL dynamique repéré par le motif `EXECUTE` ;
- chacune présente un contrôle d'identité `auth.uid()` ou un garde-fou OWNER explicite/indirect ;
- aucune n'est exécutable par `anon`.

Ce résultat est un triage de catalogue et de motifs, pas un test de pénétration ni une preuve de correction métier. Les fonctions qui manipulent les portefeuilles, conversions, retraits, roue, poker, missions, rôles, suspensions et catalogues doivent encore recevoir des tests négatifs par identité et des tests de concurrence.

### Actions recommandées sans urgence de révocation

1. Ajouter une validation stricte du code pays contre une liste ISO 3166-1 alpha-2 maintenue côté serveur, sans changer le comportement existant avant tests.
2. Tester les fonctions OWNER avec un utilisateur authenticated non-OWNER, un OWNER et un utilisateur anonyme ; tester également l'accès à une ressource appartenant à un autre compte.
3. Vérifier les flux financiers avec montants négatifs, nuls, très grands, NaN/Infinity, rejeu et appels concurrents.
4. Ne pas révoquer les grants authenticated en bloc : les garde-fous applicatifs sont présents et plusieurs RPC sont prévues pour les utilisateurs authentifiés.

**Conclusion mise à jour :** aucune preuve de faille directe n'a été établie par ce relevé. Les quatre signatures auparavant marquées « à examiner » ont un contrôle OWNER identifiable. Les risques restants sont la validation métier, la couverture de tests négatifs et la preuve d'isolation entre comptes. Aucune écriture ni modification de production n'a été effectuée.
