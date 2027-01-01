# CASH ZONE — audit technique en lecture seule

Date : 2027-01-01  
Branche : `docs/audit-cash-zone-2027-01-01`  
Base de travail : `main` au commit `c7960697fda7fe648ba5754012c3e5181410fa8a`  
Périmètre : inventaire GitHub et Supabase, contrôles SQL en lecture seule. Aucun changement de production.

## 1. Frontière de projet

CASH ZONE reste une application autonome. Son dépôt GitHub et son projet Supabase ne sont pas fusionnés avec OCTOPUS ni CENTRAL BLUMP. Une passerelle OCTOPUS éventuelle ne doit exposer que les statuts et fonctions explicitement autorisés ; elle ne doit pas pouvoir modifier les portefeuilles, transactions, retraits, comptes ou données métier.

## 2. État observé

- Projet Supabase `cash-zone`, région `eu-west-3`, statut `ACTIVE_HEALTHY`.
- 68 migrations recensées au 1er janvier 2027.
- Tables métier présentes : profils, portefeuilles, transactions, missions, récompenses publicitaires, roues, parrainages, bonus OWNER, retraits, cartes cadeaux, poker, notifications, Telegram, assistants, mémoire et orchestration OWNER.
- Dernier commit `main` observé : `c7960697fda7fe648ba5754012c3e5181410fa8a`, durcissement des contrôles AAL2 OWNER (24 décembre 2026).
- Dépôt README : Telegram Mini App comme accès actuellement pris en charge ; publication de secours GitHub Pages ; Cloudflare Worker annoncé comme cible à valider.
- Aucun test de solde, transaction ou retrait n'a été exécuté ; aucune donnée métier n'a été lue ou modifiée.

## 3. Supabase Security Advisor — constats

| Contrôle | Volume | Lecture |
|---|---:|---|
| Protection contre les mots de passe compromis désactivée | 1 | Réglage Auth à évaluer en staging puis à activer après revue de l'impact utilisateur |
| SECURITY DEFINER appelables par authenticated | 35 | Alerte de surface d'exécution ; ne prouve pas à elle seule une faille |
| Politiques permissives multiples | 17 | Opportunité de simplification/performance ; vérifier la logique OR avant toute consolidation |

Les 35 fonctions examinées ont `anon EXECUTE = false`. Plusieurs fonctions de compte utilisateur vérifient `auth.uid()`, le périmètre de l'utilisateur et des contraintes de données. Les fonctions OWNER examinées s'appuient sur `public.is_owner()`, qui vérifie le rôle OWNER, l'appartenance au compte OWNER et le claim AAL2. Le linter ne remplace donc pas une revue fonctionnelle.

### Fonctions sensibles échantillonnées

- `owner_adjust_wallet` : exige OWNER/AAL2, interdit l'auto-ajustement OWNER, bloque les comptes protégés, valide le montant et écrit une transaction ainsi qu'un journal admin.
- `owner_review_withdrawal` : exige OWNER/AAL2, verrouille la demande, vérifie l'état PENDING et journalise la décision ; le refus rembourse le portefeuille REWARD dans la transaction.
- `owner_review_mission`, `owner_save_mission`, `owner_save_gift_card`, `owner_set_user_role`, `owner_set_user_suspended`, `configure_wheel` : contrôles OWNER via `is_owner()`, validations de paramètres et journalisation.
- `request_withdrawal` : agit uniquement sur le portefeuille de l'utilisateur connecté ; exige juridiction, contrôles légaux, âge/KYC selon la configuration, montant valide et solde suffisant.
- `convert_free_to_poker` : conversion limitée aux deux portefeuilles du compte connecté, verrouille les deux lignes, applique le ratio 2:1 et journalise les mouvements.
- `simulate_poker_deposit` et `play_demo_slots` : opérations explicitement simulées qui modifient le portefeuille POKER de démonstration et écrivent des transactions marquées simulation. Leur présence doit être clairement distinguée de tout dépôt ou paiement réel dans l'interface.

Ces constats proviennent de définitions SQL lues, pas d'une exécution des fonctions. Aucun RPC n'a été appelé.

## 4. Pull requests ouvertes à réconcilier

Les PR suivantes sont des pistes à réévaluer sur leur HEAD actuel, pas des changements approuvés automatiquement :

- #429 — durcissement du `search_path` de la fonction Offerwall.GG.
- #427 et #421 — identifiants de reversal AYET préfixés `r-` et idempotence.
- #422 — RLS du research worker avec appartenance OWNER et AAL2.
- #418 — deux bots Telegram avec routage strict et approbation OWNER.
- #367 — passerelle de commande OWNER entre appareils ; reste des preuves physiques et d'intégration à compléter.
- #368 — réparation du dispatch OWNER et protocole Blomp ; confirmer le protocole réel du fournisseur avant toute implémentation.

Plusieurs PR ont des branches de base empilées, des validations partielles ou des états brouillon anciens. Avant merge, vérifier l'ascendance par rapport au `main` courant, le diff final, la CI du HEAD exact, les tests SQL jetables et les dépendances entre PR.

## 5. Ordre de correction proposé

### P0 — Préserver les données et sécuriser les opérations
- [ ] Maintenir les sauvegardes et la procédure de restauration vérifiable.
- [ ] Rejouer les migrations sur une base locale jetable.
- [ ] Auditer toutes les fonctions `SECURITY DEFINER` appelables par `authenticated`, en particulier les opérations financières et OWNER.
- [ ] Vérifier grants, `search_path`, identité appelante, AAL2, contrôle de propriété, idempotence et journalisation.
- [ ] Tester que les fonctions de simulation ne sont jamais présentées comme de l'argent réel.

### P1 — Réduire les alertes sans changer la sémantique
- [ ] Évaluer la protection des mots de passe compromis sur staging.
- [ ] Cartographier les 17 groupes de politiques multiples, comparer les expressions et rôles, puis proposer une consolidation uniquement si l'équivalence est démontrée.
- [ ] Ne retirer aucun grant avant d'avoir vérifié les appels frontend, Edge Functions, webhooks et workers.

### P2 — Fiabilité métier et automatisation
- [ ] Rejouer les PR AYET sur des callbacks fictifs et vérifier idempotence, reversal et chargeback.
- [ ] Vérifier Telegram, signatures de webhook, routage bot et absence de doublons.
- [ ] Vérifier le dispatcher OWNER, les leases, les approbations et les retries en environnement jetable.
- [ ] Conserver le mode observation seule tant que les tests de bout en bout ne sont pas terminés.

### P3 — Modernisation
- [ ] Mettre à jour dépendances et runtime par petits lots, avec compatibilité Node 22/Vite/Supabase JS documentée.
- [ ] Ajouter OpenTelemetry, mesures de latence, erreurs, coût et quota.
- [ ] Formaliser des contrats API versionnés pour Telegram, Cloudflare et la passerelle OCTOPUS.
- [ ] Maintenir les secrets exclusivement côté serveur.

## 6. Interdictions opérationnelles pendant cet audit

- Aucun ajustement de portefeuille, dépôt, retrait, conversion, bonus, transaction ou récompense.
- Aucune migration distante, suppression de table, modification de policy/grant, changement Auth ou déploiement.
- Aucun traitement de tâche de production, callback AYET réel, commande Telegram réelle ou opération Blomp.
- Aucun déplacement de données CASH ZONE vers OCTOPUS ou CENTRAL BLUMP.

Tout changement ultérieur doit être isolé, testé sur une base jetable, revu, livré en PR et accompagné d'un plan de rollback.

## Vérification d'ascendance complémentaire — PR #429 (2027-01-01)

- La PR #429 est ouverte et son head a les contrôles historiques rapportés au vert, mais elle cible actuellement `recovery/ayet-r-prefix-main-20261219`, pas `main`.
- Comparaison actuelle : la branche de base est divergente de `main` (6 commits en avance, 3 en retard ; merge-base `6e68d9477d0630de3b600d863731e6099233b34d`).
- Son diff applicatif est limité à deux clauses `search_path` dans la migration Offerwall.GG, ajoutant `pg_temp` en dernier. La correction est pertinente, mais les checks réussis sur ce head ne prouvent pas qu'elle est intégrable directement à `main`.
- Décision : ne pas merger #429 telle quelle. Rebaser/reconstruire la correction sur le `main` courant dans une PR dédiée, préserver l'immuabilité des migrations déjà appliquées, rejouer toutes les migrations et assertions sur Supabase jetable, puis vérifier l'état distant avant toute migration de production.
- Aucun changement de schéma distant, aucune migration, aucun portefeuille, solde ou transaction modifié pendant cette vérification.

## Correction Offerwall reconstruite sur main — PR #433

La correction des deux clauses `search_path` a été reconstruite dans la PR [#433](https://github.com/lekmask/Cash-zone/pull/433), créée depuis le SHA `c7960697fda7fe648ba5754012c3e5181410fa8a` de `main`. Elle ajoute uniquement `pg_temp` en dernier dans les deux fonctions SECURITY DEFINER de la migration Offerwall non encore présente dans l'historique Supabase distant. PR en brouillon ; CI du head exact en attente. La PR #429 reste non fusionnée et ne doit pas être utilisée comme voie d'intégration.

## Inventaire SECURITY DEFINER — agrégat SQL distant relu (2027-01-01)

Un contrôle agrégé en lecture seule de `pg_proc` affine l'alerte Supabase :
- 57 fonctions `SECURITY DEFINER` dans le schéma `public`.
- 0 exécutable par le rôle `anon`.
- 35 exécutables par `authenticated` (c'est le nombre correspondant à l'alerte de l'advisor, pas le total des fonctions).
- 0 fonction sans paramètre `search_path` fixé ; 13 utilisent explicitement un `search_path=""`, les autres un chemin explicitement configuré.
- Un `search_path` vide n'est pas assimilé à une vulnérabilité : il réduit la surface de résolution implicite, mais chaque corps doit être vérifié pour confirmer que les objets sont qualifiés et que les contrôles d'identité/portée sont corrects.

La revue fonction par fonction reste nécessaire pour les 35 fonctions exécutables par `authenticated`, notamment les opérations OWNER, messagerie, quota, poker, conversion et retraits. Aucun appel RPC métier n'a été exécuté.

### Chaîne de privilèges complémentaire

- `public.is_privileged()` délègue à `public.is_owner()` ; la fonction `set_user_jurisdiction(uuid,text)` vérifiée appelle `is_privileged()` avant toute mise à jour. Elle hérite donc de la garde OWNER/AAL2 portée par `is_owner()` dans la définition live inspectée.
- Les RPC de messagerie et d'assistant vérifiées (`cashzone_ensure_mailbox`, `cashzone_mark_message_read`, `cashzone_send_message`, `get_or_create_assistant_conversation`) référencent l'identité authentifiée ; elles restent à examiner sur leur filtrage exact par propriétaire/conversation, mais le seul fait qu'elles soient SECURITY DEFINER ne justifie pas un retrait global d'EXECUTE.
- Les RPC de quota vérifiées (`consume_prediction_agent_quota`, `consume_user_assistant_quota`) sont liées à `auth.uid()` ; vérifier leurs compteurs, limites et atomicité dans les corps complets avant toute évolution.
- Les RPC de poker, conversion, roue, achat de carte et retrait utilisent des verrous de ligne sur les chemins inspectés ; aucun de ces RPC n'a été exécuté.

## Mise à jour après fusion — 1er janvier 2027

### PR #434 intégrée
La PR [#434](https://github.com/lekmask/Cash-zone/pull/434) est fusionnée dans `main` (commit `893ac9f5dada076c53dfe040d2f7746a1b7cc127`). Elle ne modifie que deux clauses `search_path` dans le fichier de migration Offerwall.GG.

### Important — migration distante toujours non appliquée
Le fichier de migration `20261203120000_offerwall_gg_rewards.sql` contient bien plus que les deux clauses corrigées : création de trois tables Offerwall, fonctions d'identité et de callback, et logique de crédit/révocation FREE. Le fichier porte lui-même une note demandant de ne pas l'appliquer en production avant réconciliation de l'historique et restauration staging vérifiée.
- La migration `20261203120000` est toujours absente de l'historique distant observé.
- Le rejeu complet sur Supabase jetable est réussi.
- **Aucune application à la base de production n'est autorisée par cette fusion.** Avant application, réconcilier la chronologie, vérifier l'état des objets déjà présents et exécuter une restauration staging complète. Vérifier également l'intégration callback/provider et l'idempotence.
- Aucun portefeuille, solde, retrait ou événement financier n'a été modifié pendant cette session.

### CENTRAL BLUMP — précision sur les alertes RLS
Le dernier advisor remonte 15 tables de `blump_private` avec RLS activé et sans policy. Le contrôle direct des privilèges SQL confirme que, sur ces 15 tables, `anon` et `authenticated` ont chacun zéro privilège SELECT/INSERT/UPDATE/DELETE. Cela soutient l'hypothèse d'un schéma interne fermé ; ne pas ajouter de policies par réflexe. Les 5 fonctions SECURITY DEFINER visibles aux utilisateurs authentifiés restent à examiner individuellement.

### Après fusion
Le build Workers de CASH ZONE sur le commit main est réussi. Les contrôles Supabase Preview du commit main sont encore en cours ; aucun déploiement ou migration de production n'a été lancé.

### Résultat CI Supabase Preview après fusion

Le contrôle GitHub App `Supabase Preview` sur les commits `main` après fusion (#434 et #435) échoue avec le message : `Remote migration versions not found in local migrations directory.`

Distinction importante :
- Sur le projet de production CASH ZONE connecté au contrôle SQL, les 68 versions distantes ont toutes un fichier local correspondant ; 6 fichiers locaux ne sont pas encore appliqués à distance.
- Le check Supabase Preview pointe vers un projet de preview séparé. La connexion disponible n'autorise pas la lecture de ce projet de preview, donc ses versions divergentes ne peuvent pas être identifiées dans cette session.
- Ne pas utiliser `migration repair`, ne pas supprimer/renommer des fichiers et ne pas appliquer de migration pour contourner ce check. Il faut d'abord obtenir l'inventaire exact des versions de ce projet preview, puis réconcilier la branche et rejouer le plan.
- Le build, les validations, le smoke test et le scan de secrets du dépôt principal sont réussis. L'échec Preview reste ouvert et ne constitue pas une preuve d'échec de la base de production.
