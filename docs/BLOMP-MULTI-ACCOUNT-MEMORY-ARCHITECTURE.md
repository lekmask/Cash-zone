# Gestionnaire Blomp multi-comptes et mémoire persistante

Date : 5 décembre 2026  
Projet : CASH ZONE CLOUD

## Objectif

Blomp sert uniquement de stockage de fichiers. Supabase reste la base opérationnelle pour les comptes, les portefeuilles, les transactions, les permissions et les index de mémoire. Les Edge Functions exécutent la logique serveur. Aucun secret Blomp ne doit être envoyé dans le code React, le stockage local du navigateur ou une conversation.

## Gestion des comptes

- Ajouter autant de comptes Blomp que nécessaire, sans plafond logiciel arbitraire.
- Chaque entrée représente un accès S3 Blomp et un bucket existant.
- L'endpoint est fixé à `https://storage.blomp.com`, région `us-east-1`.
- Les Access Key ID, Secret Access Key et clé de chiffrement AES-256 par compte sont générés ou transmis côté serveur puis chiffrés dans Supabase Vault.
- Chaque objet est chiffré en AES-256-GCM avant transfert vers Blomp. L'IV aléatoire et l'identité du compte sont authentifiés ; un objet déplacé vers un autre compte ou modifié ne se déchiffre pas.
- Le déchiffrement se fait uniquement dans les Edge Functions autorisées. Le navigateur ne reçoit que le fichier déchiffré demandé par l'OWNER.
- La base applicative ne conserve que l'identifiant du secret Vault et les métadonnées du compte.
- Les rôles `anon` et `authenticated` ne peuvent pas lire les secrets déchiffrés. Les wrappers SQL Vault sont réservés à `service_role`.
- L'interface ne reçoit jamais les clés enregistrées.
- La désactivation d'un compte ne supprime ni les objets ni les identifiants chiffrés.

## Espaces logiques

Chaque espace peut être routé vers un compte principal différent. Un même compte peut être affecté à plusieurs espaces.

1. `IA_MEMORY` : souvenirs privés des agents IA et assistants.
2. `BACKUP` : sauvegardes chiffrées et points de restauration.
3. `DEVELOPMENT` : sources, prototypes et artefacts.
4. `AGENTS_IA` : définitions, assistants et journaux d'agents.
5. `OWNER` : documents et configuration OWNER.
6. `DATA_ARCHIVES` : archives et exports.

Les routes secondaires restent enregistrées pour permettre un changement de compte principal. Le routage actif utilise une seule route principale par espace.

## Sécurité et activation

- Chaque action du gestionnaire exige un utilisateur authentifié, le rôle OWNER et le niveau MFA AAL2.
- Les métadonnées et les routes sont privées à l'API ; seuls les Edge Functions avec `service_role` y accèdent.
- Les identifiants et les clés de chiffrement sont stockés dans Supabase Vault, pas dans les tables applicatives.
- Chaque compte doit réussir un test S3 chiffré de type aller-retour : écriture d'un fichier témoin AES-256-GCM, lecture, déchiffrement/comparaison, puis suppression.
- Chaque espace doit avoir un compte principal actif et testé avant activation des écritures.
- Un changement de route ou la désactivation d'un compte reverrouille automatiquement les écritures jusqu'à nouvelle validation.
- Les transferts de fichiers sont proxifiés par l'Edge Function pour éviter de dépendre de la configuration CORS du bucket.
- Le chiffrement des objets ne dépend pas d'une option SSE propre au fournisseur Blomp ; il est effectué dans le service CASH ZONE.
- Limite provisoire des fichiers Memory Cloud : 4 Mio par fichier ; la mémoire IA est limitée à 64 Kio par entrée.
- Les écritures et suppressions restent désactivées tant que l'OWNER n'a pas terminé la configuration et l'activation dans l'interface.

## Mémoire IA

- Les contenus sont stockés dans Blomp ; Supabase conserve l'index, les métadonnées et l'audit.
- Chaque agent IA spécialisé possède un espace mémoire privé, y compris ses assistants dédiés.
- Les opérations de lecture/écriture sont contrôlées par les permissions `memory.read.own` et `memory.write.own`.
- Les mémoires partagées exigent une validation OWNER explicite.
- L'interface de mémoire charge le registre des agents IA autorisés à utiliser la mémoire, au lieu d'une liste fixe de six agents (agents IA spécialisés, assistants et agent d'automatisation autorisé).
- Les autres agents déterministes ne reçoivent pas automatiquement des droits de mémoire IA ; seul l'agent d'automatisation explicitement autorisé possède les permissions mémoire nécessaires au worker.

## État de livraison

- Les tables de métadonnées mémoire existantes (`memory_storage_objects`, `memory_storage_audit`, `ai_memory_records`, `ai_memory_audit`) sont déjà présentes en production et vides.
- Schéma multi-comptes et fonctions Vault : migration `20261205010637` appliquée à Supabase production le 5 décembre 2026 ; tables de comptes, routes et paramètres créées, encore vides.
- Gestionnaire OWNER : Edge Function `blomp-account-manager` v2 active ; interface intégrée dans la branche de publication. Les parcours réels restent à tester avec un compte Blomp de test.
- Edge Functions actives : `ai-memory` v3, `blomp-account-manager` v2, `memory-cloud` v2 et `owner-agent-worker` v7, toutes avec JWT obligatoire.
- Comptes Blomp : aucun identifiant demandé ni enregistré dans cette étape.
- Activation des écritures : désactivée par défaut.
- Migration de production déjà appliquée : ne pas la rejouer. Tests CI requis avant publication du frontend ; les sources locales doivent rester alignées sur les fonctions déjà actives.
