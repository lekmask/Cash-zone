# CASH ZONE — audit Contremaître, scheduler, sécurité et Blomp

Date de contrôle : 2026-12-10  
Périmètre : branche `integration/cash-zone-finalisation` et vérifications Supabase en lecture seule.  
Décision : **préparation uniquement — aucun agent activé, aucun Cron actif, aucun déploiement ou changement de production.**

## 1. Contremaître et dispatch

État de référence observé dans Supabase :
- `automation` : `enabled=true`, `runtime_status=PLANNED`.
- `owner-control-agent` : `enabled=true`, `runtime_status=CONFIGURED`.
- La mission P0 `f76b445e-53e9-46dc-b3f0-492ef7f3a98d` reste `REQUESTED`.
- Aucun bail/lease n'est à considérer comme acquis ; ne pas relancer, cloner, annuler ou simuler cette mission.
- Les Edge Functions `owner-agent-command`, `owner-agent-runtime` et `owner-agent-scheduler` sont absentes de l'inventaire distant au contrôle.
- `owner-agent-worker` v7 et `owner-control-agent` v26 sont présents ; leurs versions distantes ne prouvent pas que le code de la branche est déployé.

Le code de la branche applique déjà les contrôles suivants :
- authentification OWNER et AAL2 pour les commandes interactives ;
- signature HMAC et protection anti-rejeu pour les invocations planifiées ;
- vérification des permissions `workflow.run` et `models.select` ;
- vérification explicite de l'état `ACTIVE` de l'Automation et du Contremaître avant écriture du journal ou réservation d'une tâche ;
- inspection d'architecture avant réservation ;
- catégories de tâches allowlistées et traitement IA consultatif, sans outils de modification ;
- garde-fou de fournisseur IA gratuit et sans dépense confirmée.

Ces contrôles sont des barrières de sécurité, pas une preuve de fonctionnement en production. L'activation des deux agents demeure interdite sans approbation OWNER explicite.

## 2. Correction de sûreté du scheduler

Les deux configurations Wrangler contenaient un bloc `[triggers]` avec des Cron (`*/5` pour la passerelle runtime, `*/15` pour le scheduler). Or le runbook exige que les Cron restent désactivés tant que les migrations, fonctions, secrets, permissions, fournisseur zéro dépense et canary ne sont pas validés.

Corrections apportées sur cette branche :
- suppression des blocs Cron des deux fichiers Wrangler ;
- conservation des handlers `scheduled()` dans le code : ils restent préparés, mais ne sont pas déclenchés automatiquement par un déploiement de ces configurations ;
- renforcement de `scripts/owner-scheduler-policy-check.mjs` pour échouer si l'un des deux fichiers Wrangler réintroduit un bloc Cron.

Un Cron ne pourra être ajouté qu'au cours d'une opération de release distincte, après approbation OWNER et validation de toutes les étapes du runbook. La suppression des Cron dans le dépôt ne modifie pas un Worker Cloudflare déjà déployé ; l'inventaire distant doit être recontrôlé avant toute release.

## 3. Blomp — compatibilité réelle des protocoles

Le code CASH ZONE actuel utilise l'API compatible S3 de Blomp :
- endpoint `https://storage.blomp.com`, région `us-east-1` ;
- SDK AWS S3 (`PutObject`, `GetObject`, `DeleteObject`) ;
- chiffrement applicatif AES-256-GCM avant transfert ;
- clés d'objets rattachées au compte et au chemin ;
- métadonnées et identifiants de comptes dans Supabase ; secrets dans le coffre prévu ;
- écritures/suppressions conditionnées par les drapeaux OWNER et une validation aller-retour.

L'exigence utilisateur reste Blomp FTP/SFTP. Les pages officielles Blomp consultées annoncent S3 et OpenStack Swift comme interfaces de stockage ; elles ne documentent pas un endpoint FTP/SFTP natif. Blomp répertorie SFTPGo parmi les logiciels pouvant exposer un serveur SFTP/FTP/WebDAV adossé au stockage S3. Cela implique un serveur passerelle distinct, à héberger et maintenir.

Sources :
- https://www.blomp.com/
- https://www.blomp.com/cloud-storage/

Conséquence : ne pas renommer l'intégration S3 actuelle en « FTP/SFTP » et ne pas prétendre que l'exigence FTP/SFTP est satisfaite. Un service SFTPGo auto-hébergé nécessiterait un hôte permanent, une gestion de clés SSH, une supervision et une surface réseau supplémentaire. Aucun hôte gratuit permanent n'est actuellement approuvé ou identifié ; un service payant ou un essai payant est exclu par la politique zéro euro.

Décision technique en attente avant implémentation :
1. conserver Blomp comme fournisseur et autoriser explicitement son API native S3 ou Swift pour le backend serveur ; ou
2. maintenir l'exigence stricte FTP/SFTP et fournir/autoriser un hôte SFTPGo auto-hébergé permanent, sans coût et sous contrôle OWNER.

Aucun protocole ou fournisseur de remplacement n'est choisi à la place de l'utilisateur. Aucune clé Blomp n'a été lue, ajoutée, modifiée ou testée. Aucun fichier mémoire n'a été transféré.

## 4. Sécurité des fonctions OWNER et des données

Garde-fous conservés :
- ne pas exposer `service_role`, les clés Blomp, les secrets HMAC ou les jetons ;
- pas de mutation des rôles, permissions, statuts d'agents, soldes ou tâches de production ;
- les RPC OWNER sensibles doivent conserver leur contrôle AAL2 ; les fonctions backend de comptabilité doivent être réservées au rôle serveur ;
- les fonctions `SECURITY DEFINER` doivent être examinées individuellement pour `search_path`, identité appelante, grants EXECUTE et contrôle des paramètres ;
- les politiques RLS permissives multiples doivent être examinées en tenant compte de la sémantique OR de PostgreSQL, et non supprimées en bloc ;
- une table RLS sans policy n'est pas automatiquement exposée : vérifier aussi les grants Data API et les rôles effectifs ;
- toute correction de permissions ou migration reste soumise à une revue de régression et à une autorisation distincte pour la production.

Les migrations de production observées s'arrêtent à `20261206000122`. Les migrations de la branche qui étendent le runtime et le verrouillage de claim ne doivent pas être appliquées à distance dans le cadre de ce travail.

## 5. Ordre de release — aucune étape implicite

1. Revue des migrations en attente, diffées par rapport au schéma distant et tests de sécurité.
2. Approbation OWNER explicite des migrations de production.
3. Déploiement et vérification des Edge Functions manquantes, avec comparaison des empreintes de code.
4. Configuration et vérification des secrets par écran sécurisé, sans jamais les afficher.
5. Validation du fournisseur IA zéro dépense, sans fallback payant.
6. Approbation OWNER distincte pour les deux statuts d'agents.
7. Canary neuf, inoffensif et en lecture seule ; ne jamais utiliser la mission P0 existante comme test.
8. Approbation OWNER distincte pour créer les Cron ; seulement après les contrôles précédents.
9. Validation manuelle sur iPhone SE et iPhone 13, sans accès direct des téléphones à Supabase.

## 6. État de ce travail

Réalisé dans la branche :
- retrait des Cron des deux configurations Wrangler ;
- test statique renforcé contre leur réintroduction ;
- audit documenté du dispatch, des barrières d'activation et de la compatibilité Blomp.

À vérifier avant de déclarer les corrections testées :
- résultat CI sur le nouveau commit ;
- contrôle du diff final et du statut de la branche ;
- éventuelle divergence entre les configurations du dépôt et les Workers Cloudflare distants.

Non réalisé :
- aucun déploiement Edge Function ou Worker ;
- aucune migration distante ;
- aucune activation d'agent ou de Cron ;
- aucun secret modifié ou affiché ;
- aucun appel d'IA programmé ;
- aucun accès ou transfert Blomp ;
- aucun test physique sur les téléphones.

**Statut final : PRÉPARATION SÛRE EN COURS — BLOQUÉ POUR ACTIVATION/PRODUCTION.**


## 7. Résultats SQL de sécurité — instantané distant du 2026-12-10

Contrôles SQL en lecture seule sur le schéma `public` :
- 55 fonctions `SECURITY DEFINER` ;
- 0 de ces fonctions exécutables par `anon` ;
- 35 exécutables par `authenticated` ;
- 61 tables avec RLS activé ;
- 27 tables RLS sans policy, mais **0** de ces 27 tables ne possède de grant direct SELECT/INSERT/UPDATE/DELETE à `anon` ou `authenticated` dans le contrôle effectué ;
- 21 tables ont plusieurs policies permissives. Cela mérite une revue des prédicats, car les policies permissives sont combinées en OR ; ce seul décompte ne prouve pas une exposition.

Risque prioritaire confirmé : plusieurs RPC administratives OWNER en production utilisent encore `public.is_owner()` au lieu de `public.is_owner_aal2()`, tout en restant exécutables par `authenticated`. Les fonctions vérifiées comprennent notamment `owner_adjust_wallet`, `configure_wheel`, `owner_list_users`, `owner_list_withdrawals`, `owner_review_withdrawal`, `owner_set_user_role` et `owner_set_user_suspended`. Elles vérifient le rôle OWNER, mais l'instantané de leurs définitions ne montre pas de contrôle AAL2 interne. C'est précisément le durcissement prévu par `20261204170000_owner_rpc_require_aal2.sql`, migration absente de l'historique distant observé. **Ne pas appliquer cette migration sans revue finale et autorisation production distincte.**

Autres points à traiter séparément :
- `simulate_poker_deposit` est exécutable par `authenticated` et crédite un portefeuille POKER avec le type de transaction `SIMULATED_DEPOSIT`. Il est explicitement simulé, mais doit rester visiblement hors des flux de dépôt réel et ne jamais être présenté comme un paiement.
- `convert_free_to_poker`, `purchase_gift_card`, `request_withdrawal` et `spin_wheel` sont des opérations utilisateur à effets financiers internes ; elles doivent conserver les contrôles d'identité, de propriété, de juridiction, d'idempotence et de montants déjà présents, et recevoir des tests de régression dédiés.
- `record_referral_commission` n'est pas exécutable par `authenticated` ni `anon` dans l'instantané, mais sa définition distante consultée utilise encore `is_privileged()`. Le correctif de la migration AAL2 en attente remplace cette logique par une restriction explicite au rôle serveur ; vérifier ce point lors de la réconciliation.
- Les helpers de messagerie et d'assistant examinés incluent des contrôles d'identité/propriété ; leur exécution par `authenticated` n'est pas à elle seule une preuve de vulnérabilité.

Plan de correction sur la branche :
1. conserver la migration AAL2 déjà préparée et ses tests positifs/négatifs ;
2. ajouter des tests d'invocation non-OWNER, OWNER sans AAL2 et OWNER avec AAL2 pour chaque RPC privilégiée ;
3. comparer les définitions de toutes les fonctions et leurs grants avant/après migration sur une base jetable ;
4. examiner les 21 groupes de policies permissives avec leurs prédicats complets et les rôles visés ;
5. conserver les 27 tables sans policy fermées par grants, sauf besoin applicatif documenté et tests RLS ciblés.

Aucune de ces permissions, fonctions, policies ou données n'a été modifiée en production pendant cet audit.


## 8. Vérification des ressources distantes et du Memory Cloud

Cloudflare — inventaire consulté en lecture seule :
- seuls les Workers `cash-zone` et `spring-forest-a369` sont présents ;
- les scripts dédiés `cash-zone-owner-scheduler` et `cash-zone-owner-gateway` ne sont pas déployés ;
- les schedules Cron des deux Workers existants sont vides ;
- aucun secret ni aucune valeur de binding n'a été lu.

Supabase — comptages sans contenu utilisateur :
- `memory_storage_accounts` : 0 ;
- `memory_storage_routes` : 0 ;
- `memory_storage_objects` : 0 ;
- `ai_memory_records` : 0 ;
- `memory_storage_settings` : 0.

Les Edge Functions `blomp-account-manager` v2, `memory-cloud` v2 et `ai-memory` v3 figurent dans l'inventaire actif. Leur présence ne signifie pas qu'un compte Blomp est configuré, que le protocole demandé est pris en charge ou qu'un aller-retour a été testé. Aucun compte, route, objet ou souvenir n'est actuellement indexé dans ces tables.

**Conclusion mémoire :** le code serveur Blomp/S3 existe et des fonctions associées sont déployées, mais l'instance n'est pas configurée et aucune mémoire distante n'est stockée selon les tables contrôlées. La synchronisation iPhone SE / iPhone 13 n'est donc pas opérationnelle ou validée à ce stade.


## 9. Ajustement complémentaire de la migration AAL2

La migration de durcissement `20261204170000_owner_rpc_require_aal2.sql` utilisait `auth.role()` pour distinguer l'appel serveur de `record_referral_commission`. La branche remplace ce contrôle par la lecture du claim de rôle du JWT via `auth.jwt() ->> 'role'`, et le test pgTAP vérifie désormais ce claim ainsi que l'absence d'EXECUTE pour `anon` et `authenticated`.

Cette correction est uniquement dans le SQL et le test versionnés sur la branche. Elle n'a pas été appliquée à la base distante. Le replay complet et pgTAP du dernier commit restent à exécuter dans CI avant de considérer cette correction validée.
