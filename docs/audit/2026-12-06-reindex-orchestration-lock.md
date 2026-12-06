# Audit complet et réindexation — BLOMP / CASH ZONE
Date du contrôle : 6 décembre 2026  
Mode : inventaire GitHub + Supabase, contrôles PostgreSQL en lecture seule, puis verrouillage ciblé de l'organisation CASH ZONE.

## Résumé exécutif

- Les dépôts et bases BLOMP et CASH ZONE restent distincts.
- La PR BLOMP #13 (spécification passerelle/stockage/orchestration) est maintenant fusionnée dans `main`.
- Le registre BLOMP `blump_private.agents` et ses assistants sont déjà verrouillés par les privilèges PostgreSQL : aucune écriture pour `anon`, `authenticated` ou `service_role`.
- Le registre canonique CASH ZONE était modifiable par des chemins serveur `service_role` malgré l'absence de droits directs des utilisateurs. Le verrouillage a été appliqué et vérifié dans la migration `20261205234948_freeze_ai_orchestration_structure`.
- Les données du registre ont été conservées à l'identique : 56 agents, 618 grants et 27 liens d'assistants.
- Aucun compte fournisseur Blomp n'est connecté dans les deux projets ; aucun test réel de stockage ne peut encore être déclaré réussi.
- Aucun déploiement d'interface, aucune fusion GitHub de cette branche et aucune modification des wallets/transactions CASH ZONE n'ont été faits.

## 1. Réindexation des dépôts

| Élément | Dépôt | Entrées de l'arbre GitHub |
|---|---|---:|
| Socle BLOMP (nom historique du dépôt conservé) | `lekmask/CENTRAL-BLUMP` | 46 |
| CASH ZONE | `lekmask/Cash-zone` | 393 |

La PR #13 BLOMP est fusionnée : https://github.com/lekmask/CENTRAL-BLUMP/pull/13

Livrables de suivi en brouillon :
- PR CASH ZONE #331 — migration de verrouillage, rapport de réindexation et test SQL : https://github.com/lekmask/Cash-zone/pull/331
- PR BLOMP #14 — validateur Ed25519 du protocole passerelle et 11 tests locaux : https://github.com/lekmask/CENTRAL-BLUMP/pull/14

PR BLOMP toujours ouvertes en brouillon lors du contrôle :
- #12 — exigence AAL2 pour l'assistant central
- #11 — audit stockage fail-closed et écritures de métadonnées
- #10 — garde-fous de file et approbations
- #9 — contrat d'exemption d'approbation
- #8 — socle runtime des agents
- #7 — accès OWNER live
- #5 — politique fail-closed

Elles restent séparées ; aucune n'a été fusionnée dans le cadre de cet audit.

## 2. Réindexation Supabase BLOMP

Projet : `central-blump` — région `eu-west-3`.

### Registre d'orchestration

| Table | Lignes |
|---|---:|
| `blump_private.agents` | 7 |
| `blump_private.agent_assistants` | 7 |
| `blump_private.tasks` | 0 |
| `blump_private.owner_approvals` | 0 |
| `blump_private.audit_events` | 3 |

Agents trouvés (tous au statut `planned`) :
- `central-director` — IA centrale
- `blump-ia-liaison` — liaison inter-systèmes
- `storage-manager` — gestion multi-comptes
- `file-manager` — fichiers
- `memory-manager` — mémoire
- `backup-manager` — sauvegardes/restauration
- `security-auditor` — sécurité/audit

Les sept assistants associés sont présents et au statut `planned`.

### Stockage et passerelle

| Élément | Lignes |
|---|---:|
| `blump_private.storage_accounts` | 0 |
| `blump_private.storage_routes` | 0 |
| `blump_private.file_objects` | 0 |
| `blump_private.integration_messages` | 0 |
| `blump_private.backup_jobs` | 0 |
| `blump_private.transfer_jobs` | 0 |
| `vault.secrets` | 0 |

Edge Functions BLOMP actives : `claim-owner-invite`, `blomp-storage-manager`, `central-assistant`. Aucune fonction `integration-gateway` n'est déployée.

État OWNER : 0 adhésion OWNER active et 1 invitation en attente. L'accès OWNER BLOMP n'est donc pas encore confirmé comme activé.

### Verrouillage déjà présent dans BLOMP

Contrôle direct des privilèges PostgreSQL :
- RLS activé sur `agents` et `agent_assistants`.
- INSERT/UPDATE/DELETE refusés pour `anon`, `authenticated` et `service_role`.
- Aucune policy RLS générique n'a été ajoutée ; ces tables privées ne sont pas directement accessibles via le Data API.
- Les modifications de la structure BLOMP nécessitent donc un changement contrôlé au niveau migration/administration, pas une action d'agent ou de navigateur.

### Sécurité BLOMP restante

- `blomp-storage-manager` déployée v1 : AAL2 et contrôle OWNER présents dans le code déployé.
- `central-assistant` déployée v3 : la vérification AAL2 n'est pas encore présente dans le code déployé ; la PR #12 la prépare, mais reste en brouillon.
- Les RPC d'assistant `append_blump_assistant_messages`, `get_blump_agent_prompt` et `get_or_create_blump_assistant_conversation` sont des `SECURITY DEFINER` exécutables par `authenticated` et n'exigent pas encore AAL2 dans la base ; la PR #12 propose le correctif.
- Les tables du schéma privé avec RLS sans policy restent inaccessibles aux rôles API selon les privilèges observés ; ne pas ajouter de policy générique.

## 3. Réindexation Supabase CASH ZONE

Projet : `cash-zone` — région `eu-west-3`.

61 tables publiques observées, toutes avec RLS activé. Données métier conservées : 2 profils, 3 wallets, 4 transactions, 8 lignes d'admin logs, 1 paramètre conformité et 1 configuration fournisseur poker.

### Registre et gouvernance

| Table | Lignes |
|---|---:|
| `ai_agent_registry` | 56 |
| `ai_permission_catalog` | 43 |
| `ai_agent_permission_grants` | 618 |
| `ai_agent_assistant_links` | 27 |
| `ai_permission_audit` | 3 |
| `owner_agent_specialists` | 0 (verrouillée en lecture seule) |
| `owner_architecture_configs` | 0 |
| `owner_architecture_config_revisions` | 0 |

Écart d'index à réconcilier : la documentation métier déclare 57 rôles, tandis que le registre Supabase courant contient 56 agents. Aucun rôle n'a été ajouté ou supprimé pour masquer cet écart.

### Stockage et mémoire CASH ZONE

Les tables `memory_storage_accounts`, `memory_storage_routes`, `memory_storage_objects`, `ai_memory_records` et leurs journaux sont présentes mais vides. Le gestionnaire Blomp CASH ZONE est actif côté Edge Function, mais aucun compte fournisseur n'est enregistré.

### Edge Functions

16 Edge Functions actives ont été recensées. Les fonctions avec `verify_jwt=false` incluent notamment `telegram-auth`, `ayet-rewards`, `link-owner-telegram` et `owner-architecture-inspector`. Certaines reposent sur des mécanismes d'authentification spécifiques (signature partenaire, initData Telegram ou contrôle applicatif) ; elles doivent être revues individuellement, sans conclure qu'elles sont vulnérables sur le seul indicateur `verify_jwt=false`.

L'endpoint `ai-permission-control` expose encore `server_enforced=false` dans son état : les grants sont un registre de gouvernance, mais cela ne prouve pas qu'un moteur d'exécution général applique ces permissions avant chaque outil. Les agents du contremaître actuellement décrits dans le code sont consultatifs/lecture seule.

### Vérification du fournisseur Blomp

Le site officiel Blomp confirme la prise en charge des protocoles S3 et OpenStack Swift et indique que les clés S3 se créent depuis la page de clés du tableau de bord. Il ne confirme pas, dans les pages publiques consultées, que l'endpoint `https://storage.blomp.com` utilisé par le code est l'endpoint exact à employer pour ce compte. La compatibilité protocolaire est donc confirmée, mais pas la configuration actuelle de l'adaptateur.

Références :
- Site officiel Blomp : https://www.blomp.com/
- Documentation communautaire rclone (non officielle) : https://github.com/blompuser/blomp-cloud-storage-docs

La documentation communautaire décrit également un accès Swift v2 via `https://authenticate.blomp.com` et le tenant `storage`, mais cette piste doit être validée sur les paramètres affichés dans le compte Blomp réel avant tout choix d'adaptateur. Aucun identifiant de démonstration ou mot de passe publié dans une documentation tierce ne doit être réutilisé.

## 4. Verrouillage serveur appliqué à CASH ZONE

Migrations appliquées : `20261205234948_freeze_ai_orchestration_structure`, `20261205235728_freeze_owner_specialist_roster` et `20261206000122_owner_architecture_inspector_readonly`.

Tables désormais en lecture seule pour les rôles API et `service_role` :
- `ai_agent_registry`
- `ai_agent_permission_grants`
- `ai_agent_assistant_links`
- `ai_permission_catalog`
- `owner_architecture_configs`
- `owner_architecture_config_revisions`
- `owner_agent_specialists` (registre secondaire des spécialistes)

Le RPC `owner_architecture_inspect` a été remplacé par une version strictement non mutante du roster : il lit les métadonnées et peut seulement ajouter un instantané d'audit dans `owner_architecture_snapshots`. Le rôle `service_role` n'a aucun DML direct sur cette table ; seul le RPC contrôlé peut y ajouter un instantané. Le registre `owner_agent_specialists` reste en lecture seule.

Le rôle `service_role` conserve SELECT pour les écrans de consultation et les audits, mais n'a plus INSERT/UPDATE/DELETE. Les fonctions serveur qui pouvaient réécrire l'organisation ont perdu EXECUTE pour `service_role` :
- `owner_save_architecture_config`
- `owner_sync_ai_agent_permissions`
- `owner_sync_ai_agent_permissions_base`

Résultat du contrôle post-migration :
- RLS toujours activé sur les sept tables.
- SELECT serveur : autorisé.
- INSERT/UPDATE/DELETE serveur : refusés.
- EXECUTE serveur sur les quatre RPC de modification/inspection : refusé.
- Droits d'écriture `anon` et `authenticated` : refusés.
- Comptages après migration : 56 agents, 618 grants, 27 liens, 0 config, 0 révision et 0 spécialiste dérivé — aucune ligne modifiée.

Cette protection s'applique aux chemins applicatifs/API et aux Edge Functions utilisant `service_role`. Un administrateur PostgreSQL ou une migration privilégiée peut techniquement modifier les privilèges ; toute évolution future doit donc passer par une PR et une migration approuvées par OWNER. Les écrans de consultation restent disponibles ; les fonctions de sauvegarde/synchronisation de la structure sont volontairement bloquées.

## 5. Sept étapes de progression — état

1. **Réexaminer les PR sécurité/runtime :** fait. #11 et #12 restent en brouillon ; #12 est nécessaire avant de déclarer l'accès assistant BLOMP protégé par AAL2.
2. **Préparer la passerelle isolée :** spécification fusionnée via PR #13 ; validateur Ed25519 et contrat v1 ajoutés en PR #14 ; l'Edge Function de passerelle n'existe pas encore.
3. **Préparer les tests de communication :** 11 tests unitaires locaux passent sur le validateur Ed25519 ; les tests automatisés bout-en-bout ne sont pas encore exécutables sans persistance des nonces, Edge Function et adaptateur CASH ZONE.
4. **Préparer le runtime d'agents et les audits croisés :** le socle est dans PR #8 et les garde-fous dans PR #10 ; les deux restent en brouillon. Les 7 agents BLOMP sont encore `planned`, aucune tâche n'est enregistrée.
5. **Vérifier les comptes Blomp existants :** inventaire terminé ; aucun compte fournisseur n'est enregistré dans BLOMP ou CASH ZONE. Les libellés historiques « Blomp IA » et « Blomp Sauvegardes » sont des destinations prévues, pas des connexions réelles.
6. **Préparer les tests réels Blomp :** protocole S3/AES-GCM/SHA-256/restauration défini ; Blomp annonce officiellement S3 et Swift, mais l'endpoint S3 présent dans le code reste à confirmer dans le compte. Test réel bloqué par l'absence de comptes et de secrets fournisseur configurés.
7. **Recette bout-en-bout :** non passée ; elle dépend de la passerelle, du runtime, de l'activation OWNER et des comptes Blomp testés.

## 6. Revue des alertes de sécurité Supabase

### Fonctions SECURITY DEFINER

| Projet | Total | Exécutables par authenticated | Exécutables par anon | Sans search_path explicite |
|---|---:|---:|---:|---:|
| CASH ZONE | 55 | 35 | 0 | 0 |
| BLOMP | 5 | 5 | 0 | 0 |

Les fonctions observées ont un `search_path` défini. Cela ne suffit pas à valider leur logique : les 35 fonctions CASH ZONE et les 5 fonctions BLOMP accessibles à `authenticated` doivent être relues individuellement pour confirmer les contrôles d'identité, de propriétaire, de portée et d'entrée. Aucune révocation massive n'a été appliquée.

### RLS sans policy

- CASH ZONE : 27 tables signalées.
- BLOMP : 15 tables signalées, dont des tables du schéma privé `blump_private`.

RLS activé sans policy signifie refus par défaut pour les rôles soumis à RLS. Les tables privées BLOMP observées ne donnent pas de privilèges DML à `anon`, `authenticated` ou `service_role`. Ne pas ajouter de policy générique pour faire disparaître l'alerte.

### Autres alertes

- La protection Supabase Auth contre les mots de passe compromis est désactivée sur CASH ZONE. C'est à activer après validation de la politique de connexion et du parcours de récupération.
- Les quatre Edge Functions CASH ZONE avec `verify_jwt=false` ont des mécanismes spécifiques repérés dans le code : initData Telegram signé, HMAC partenaire, association OWNER AAL2, et clé CI dédiée/OWNER AAL2 pour l'inspecteur. L'inspecteur ne peut plus écrire dans le registre secondaire depuis le verrouillage.

## 7. Risques et suites

- Réconcilier les migrations BLOMP : 9 migrations sont appliquées en base, alors que le dépôt ne contient que 5 fichiers de migration et que plusieurs versions ne correspondent pas exactement. Ne pas appliquer de migration BLOMP avant réconciliation.
- Revoir individuellement les 35 fonctions `SECURITY DEFINER` de CASH ZONE exécutables par `authenticated`. Les fonctions ne doivent pas être révoquées en masse sans vérifier leurs contrats métier.
- Activer la protection des mots de passe compromis dans Supabase Auth CASH ZONE après validation de la configuration.
- Terminer la revue des fonctions sans JWT obligatoire par leur mécanisme d'authentification spécifique.
- Mettre à jour les fonctions Edge de consultation pour afficher clairement « structure verrouillée » au lieu de renvoyer une erreur générique lorsqu'une sauvegarde/synchronisation est demandée.
- Activer l'accès OWNER BLOMP via l'invitation en attente, puis valider AAL2.
- Réconcilier le compte de 57 rôles documentés avec les 56 entrées live sans créer ni supprimer de rôle sans décision OWNER.

## 8. Périmètre de sécurité

Cette opération n'a modifié aucun solde, portefeuille, transaction, profil, compte Telegram, données de missions, compte fournisseur Blomp, clé secrète, route de stockage ou fichier utilisateur. Aucun déploiement frontend, aucun merge de cette branche et aucun déploiement de la passerelle n'ont été effectués.
