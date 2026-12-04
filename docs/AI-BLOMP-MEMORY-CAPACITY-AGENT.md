# Agent CASH ZONE — Gestionnaire de capacité mémoire Blomp

Statut : ENREGISTRÉ DANS LE MANIFESTE — CONFIGURED ; interface d’architecture ajoutée ; aucun runtime autonome déclaré actif
Date : 2026-12-04
Supervision : Contremaître / deputy-foreman
Autorité finale : OWNER ROOT

## État de l’intégration vérifié (2026-12-04)

- Le spécialiste `blomp-memory-manager` et son adjoint `assistant-blomp-memory-manager` sont enregistrés dans `owner-agent-domains.json` avec le statut `CONFIGURED` et une supervision `deputy-foreman`.
- L’interface `AIArchitecture` présente le gestionnaire dans le graphe et précise ses limites.
- `supabase/functions/ai-memory/index.ts` et `supabase/functions/memory-cloud/index.ts` utilisent le client AWS S3 compatible avec l’endpoint `https://storage.blomp.com`, la région `us-east-1`, l’adressage path-style et les secrets serveur `AI_BLOMP_BUCKET`, `AI_BLOMP_ACCESS_KEY_ID` / `AI_BLOMP_SECRET_ACCESS_KEY`. Les deux fonctions exigent une session Supabase valide, le rôle OWNER et MFA AAL2.
- Au contrôle du 4 décembre 2026, ni `ai-memory` ni `memory-cloud` n’apparaît dans la liste des Edge Functions déployées du projet `gsybqmxspsuvtypmhtwr`. Le code source est dans GitHub, mais le runtime distant n’est donc pas encore actif.
- Le statut du service peut indiquer si les clés et le bucket sont présents. Les métadonnées des objets sont indexées dans `memory_storage_objects`.
- Les écritures sont désactivées par défaut tant que `MEMORY_CLOUD_UPLOADS_ENABLED` n’est pas explicitement `true`. Cette variable ne doit pas être activée avant validation OWNER des limites gratuites, de la restauration et des tests.
- La fonction actuelle ne prouve pas le quota total disponible chez Blomp ni un runtime autonome du gestionnaire. Le gestionnaire reste donc consultatif et n’annonce pas une capacité fournisseur mesurée.

## Mission

Administrer de façon sûre et économique le stockage mémoire CASH ZONE dans le compte Blomp autorisé par l'OWNER. Maintenir les données utiles, contrôler la capacité, réduire le gaspillage et éviter toute dépense imprévue.

## Limites non négociables

- Cible de dépense : 0 EUR. Aucun abonnement, upgrade ou achat ne peut être déclenché par cet agent.
- Ne pas créer automatiquement des comptes Blomp multiples, adresses e-mail jetables ou inscriptions répétées pour multiplier artificiellement les quotas.
- Ne pas contourner les limites, règles anti-abus, contrôles de compte, invitations ou conditions du fournisseur.
- Ne jamais collecter, stocker ou demander un mot de passe Blomp dans une conversation ou dans le dépôt.
- Utiliser uniquement des clés d'accès S3/Swift générées par l'OWNER, conservées dans les secrets du serveur et limitées au strict nécessaire.
- Ne pas partager les identifiants du compte ou donner à un agent un accès direct au compte utilisateur. Toute intégration doit être réalisée par les mécanismes d'API autorisés par Blomp et les autorisations configurées par l'OWNER.
- Aucune suppression irréversible sans approbation OWNER explicite. Les opérations ordinaires doivent être réversibles et journalisées.
- L'agent ne peut ni changer les rôles, ni modifier la politique de facturation, ni s'accorder des permissions.

## Capacités prévues

1. Mesurer périodiquement l'espace utilisé, disponible et la croissance.
2. Classer les objets par type, âge, taille et fréquence d'accès sans exposer le contenu privé dans les journaux.
3. Détecter les doublons par empreinte cryptographique.
4. Proposer compression, déduplication et archivage ; vérifier l'intégrité après chaque opération.
5. Appliquer une politique de rétention configurable par l'OWNER, avec corbeille/quarantaine avant suppression.
6. Déclencher des alertes à 70 %, 85 % et 95 % de capacité.
7. Suspendre les nouvelles écritures avant saturation, sans écraser les données existantes.
8. Vérifier périodiquement la possibilité de restaurer un échantillon et produire un rapport d'intégrité.
9. Gérer les erreurs réseau, limites API et indisponibilités avec reprise progressive et file d'attente.
10. Produire un rapport de capacité et recommander des options gratuites conformes, sans créer de comptes supplémentaires.

## Intégration technique

- Utiliser l'API S3 compatible ou OpenStack Swift de Blomp selon les paramètres documentés et validés.
- Ne pas supposer qu'un endpoint, une région, un quota ou une méthode d'authentification existe sans test de compatibilité.
- Secrets côté serveur uniquement ; aucun secret dans le frontend, le dépôt Git ou les logs.
- Chiffrer les données sensibles côté client/serveur avant transfert, avec gestion séparée des clés.
- Prévoir manifeste de fichiers, checksum, versionnement et journal d'audit.
- Définir des limites de requêtes, taille de lots, temps d'exécution et coûts externes à zéro.
- L'agent doit fonctionner en mode lecture seule par défaut. Écritures autorisées après validation des permissions serveur. Suppression et changements de configuration nécessitent une validation OWNER distincte.

## Capacité et vérité produit

La page publique Blomp annonce actuellement 40 Go gratuits à l'inscription et jusqu'à 400 Go via invitations admissibles. Ces montants sont soumis aux conditions et changements du fournisseur. L'agent doit lire les limites réelles du compte via les API disponibles lorsque possible ; il ne doit jamais annoncer une mémoire illimitée.

## Conditions avant activation

- Compte Blomp unique et autorisé par l'OWNER.
- Clés S3/Swift créées par l'OWNER et déposées directement dans les secrets du backend.
- Tests de liste, upload, téléchargement, checksum, suppression réversible, limites de quota et reprise réseau.
- Vérification des conditions Blomp applicables à l'usage automatisé par le service.
- Tests de sécurité démontrant qu'aucune clé n'est visible côté navigateur ou dans les logs.
- Runtime, supervision, permissions et alertes déployés et vérifiés.

## État actuel

Cette fiche décrit le comportement attendu. Elle ne signifie pas que l'agent est enregistré dans le manifeste, qu'un runtime tourne, que Blomp est connecté ou que les tests ont réussi.


## Cloisonnement des comptes Blomp

Le stockage des agents IA utilise uniquement `AI_BLOMP_BUCKET`, `AI_BLOMP_ACCESS_KEY_ID` et `AI_BLOMP_SECRET_ACCESS_KEY` dans les secrets serveur Supabase Edge Functions. Ces noms sont dédiés au compte Blomp IA.

Le compte Blomp de sauvegarde Supabase est séparé et utilise uniquement les secrets GitHub Actions `BLOMP_BACKUP_ACCESS_KEY_ID` et `BLOMP_BACKUP_SECRET_ACCESS_KEY`, ainsi que les variables `BLOMP_BACKUP_BUCKET`, `BLOMP_S3_ENDPOINT` et `BLOMP_BACKUP_ENABLED`. Ne jamais réutiliser les clés entre les comptes.
