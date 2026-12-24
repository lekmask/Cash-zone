# CASH ZONE — audit approfondi SECURITY DEFINER / RPC OWNER

Date : 2026-12-20  
Base : `main` à `6e68d9477d0630de3b600d863731e6099233b34d`  
Méthode : catalogues PostgreSQL live et sources SQL versionnées, lecture seule. Aucun RPC métier exécuté.

## Inventaire live

Dans le schéma `public` :
- 57 fonctions SECURITY DEFINER ;
- 35 exécutables par `authenticated` ;
- 0 exécutables par `anon` ;
- 57/57 ont un `search_path` explicitement fixé ;
- 13 utilisent `search_path = ''`.

Les 35 signalées par Advisor ne représentent donc pas toutes les fonctions SECURITY DEFINER, mais celles accessibles au rôle authenticated.

Dernier contrôle Supabase Security Advisor :
- aucun finding critique ;
- deux familles d'avertissements : protection contre les mots de passe compromis désactivée, et 35 fonctions SECURITY DEFINER exécutables par authenticated.
La seconde famille correspond aux RPC recensées ici ; elle ne prouve pas à elle seule une faille d'autorisation. La protection des mots de passe compromis reste un réglage Auth à traiter séparément, sans changement de configuration effectué pendant cet audit.

## Les 16 RPC ciblées AAL2

Les 16 signatures de `20261204170000_owner_rpc_require_aal2.sql` existent en production. 14 sont exécutables par authenticated ; `approve_mission` et `record_referral_commission` ne le sont pas.

Leurs définitions live utilisent `is_owner()` ou `is_privileged()`. Le helper live `is_owner()` vérifie le rôle OWNER et le claim JWT `aal2` ; `is_privileged()` délègue à `is_owner()`. Le contrôle AAL2 est donc déjà appliqué indirectement aux chemins OWNER examinés.

La migration locale standardise ces RPC sur `is_owner_aal2()`. Le test pgTAP actuel exige cette chaîne exacte et ne reconnaît pas la délégation sémantiquement équivalente via les helpers existants. Avant toute migration, comparer les 16 corps complets et aligner le test sur la propriété de sécurité attendue, plutôt que conclure à une absence de garde en production.

## Revue ciblée

### Portefeuilles et récompenses
- `convert_free_to_poker` : montant borné, deux portefeuilles de l'utilisateur verrouillés `FOR UPDATE`, écritures atomiques.
- `purchase_gift_card` : carte/catalogue/portefeuille verrouillés, catalogues limités à FREE/REWARD, coût et stock vérifiés.
- `request_withdrawal` : portefeuille REWARD verrouillé ; juridiction, revue juridique, âge et KYC vérifiés. La signature n'accepte pas de clé d'idempotence client : les demandes répétées restent possibles tant que le solde le permet.
- `spin_wheel` : verrou du portefeuille avant contrôle de limite quotidienne ; tirage via `extensions.gen_random_bytes`.
- `play_demo_slots` et `simulate_poker_deposit` marquent explicitement leurs opérations comme simulations, sans paiement réel.
- `record_referral_commission` : accès privilégié et contrôle d'une référence déjà existante ; vérifier contrainte unique et concurrence avant d'affirmer une idempotence robuste.

### Missions et messagerie
- `submit_mission` lie l'auteur à `auth.uid()` et protège les missions APPROVED. Le JSON `p_evidence` n'a pas de taille maximale explicite dans le corps SQL.
- `cashzone_send_message` contrôle l'identité, le destinataire et la longueur, mais aucun rate-limit n'est visible dans le RPC.
- `cashzone_mark_message_read` ne touche que les messages dont `recipient_id = auth.uid()`.
- `cashzone_ensure_mailbox` utilise un advisory lock ; ajouter un test de collisions concurrentes et vérifier l'unicité effective du handle.

### Administration
Les RPC OWNER consultées délèguent aux helpers AAL2 et journalisent les modifications. Tests manquants à couvrir : AAL1, non-OWNER AAL2, non authentifié, UUID d'un autre utilisateur, double soumission et paramètres malformés. `owner_adjust_wallet` mérite en particulier une idempotence de commande côté gateway avant exposition à des actions répétables. `owner_set_user_suspended` modifie `auth.users.banned_until` et doit avoir des tests dédiés de suspension/réactivation.

## Cinq migrations locales-only à réconcilier

Inventaire Supabase précédent : 73 fichiers SQL locaux / 68 versions distantes :
1. `20261203080000_owner_research_worker.sql`
2. `20261203120000_offerwall_gg_rewards.sql`
3. `20261204170000_owner_rpc_require_aal2.sql`
4. `20261205280000_reconcile_agent_manifest_registry.sql`
5. `20261206010000_ayet_chargeback_idempotency.sql`

Préconditions :
- Research worker : tests de leases expirés, worker usurpé, propriétaire croisé, dépendances et rapport idempotent.
- Offerwall : garder les crédits live bloqués. Le `main` actuel renvoie 503 pour les callbacks live, car le HMAC documenté ne couvre pas `status` et `test`. Ne pas réactiver avant confirmation indépendante du fournisseur.
- OWNER/AAL2 : comparer les 16 corps et corriger le test structurel pour vérifier la garantie, pas une implémentation textuelle unique.
- Agent manifest : vérifier que le gel runtime est préservé et qu'aucun grant service_role n'est introduit.
- AYET : changement de clé primaire et colonnes de récupération ; exiger sauvegarde vérifiée et rapprochement des callbacks fournisseur avant application.

## Tests exigés avant validation

1. pgTAP AAL1/AAL2/non-OWNER/anon pour chacune des 16 RPC et vérification des EXECUTE grants.
2. Tests concurrents sur retrait, ajustement OWNER, commission, soumission mission et génération de handle.
3. Tests de taille pour `p_evidence`, callbacks et messages.
4. Tests de propriété inter-utilisateur par substitution d'UUID.
5. Non-régression Offerwall : aucun crédit live tant que le statut et le mode test/live ne sont pas authentifiés.
6. Replay des cinq migrations dans une base locale/staging jetable restaurée, jamais directement en production.

## Décision

Aucune révocation globale EXECUTE, modification live, écriture de portefeuille, migration distante ou publication n'est justifiée par cet audit. Les corrections candidates sont : borne de `p_evidence`, rate-limit messagerie, idempotence des commandes financières OWNER, tests de concurrence commissions/handles et alignement pgTAP AAL2.

Rapport préparatoire. Toute migration distante, fusion ou publication de production requiert une validation OWNER distincte.
