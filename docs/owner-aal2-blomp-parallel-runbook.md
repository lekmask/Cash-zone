# CASH ZONE — chantier parallèle OWNER AAL2 + Blomp

Date : 2026-12-06  
Branche isolée : `work/owner-aal2-blomp-parallel-20261206`  
Base : `main`

## Garde-fous communs

- Aucun merge, déploiement, Cron distant, db push, migration de production, création de compte Blomp ou transfert de fichier pendant ce chantier.
- Les secrets ne sont jamais affichés, copiés dans Git, journalisés ou retournés à l'interface.
- Les tests de stockage doivent utiliser un préfixe/objet témoin dédié, puis vérifier téléchargement, déchiffrement, SHA-256 et suppression du seul témoin.
- Les terminaux iPhone SE et iPhone 13 restent des clients de commande ; ils ne sont pas des dépendances du runtime.

## Chantier A — mandat explicite de planification OWNER+AAL2

### État observé

- Le code de l'Edge Function `owner-agent-scheduler` existe dans le dépôt `main`, avec vérification HMAC et registre anti-rejeu.
- Cette fonction n'apparaît pas dans l'inventaire des Edge Functions déployées du projet Supabase interrogé.
- Le schéma de production interrogé expose `owner_agent_runtime_settings`, mais aucune table `owner_agent_scheduler_runs` n'a été trouvée dans les colonnes consultées. La migration/ledger du scheduler n'est donc pas démontrée comme appliquée.
- Les permissions `automation.workflow.run` et `owner-control-agent.models.select` sont des autorisations d'agent, pas un consentement explicite et révocable de l'OWNER.
- L'existence d'un Cron Trigger Cloudflare actif n'a pas été prouvée par les vérifications disponibles.

### Conception requise avant activation

Créer un mandat distinct, scoped et révocable, sans utiliser un simple flag d'agent comme preuve de consentement.

Champs minimum proposés :
- identifiant UUID et `owner_id`;
- `status` limité à `ACTIVE`, `REVOKED`, `EXPIRED`;
- scopes autorisés, initialement uniquement `automation.workflow.run` et le traitement consultatif OWNER ;
- date de création, date d'expiration obligatoire, date de révocation ;
- preuve d'authentification AAL2 au moment de la création (niveau, horodatage, identifiant de session si disponible), sans stocker de code MFA ni de token ;
- créateur OWNER et motif/confirmation explicite ;
- version de politique et identifiant d'idempotence.

### Règles d'application

1. Créer et révoquer un mandat uniquement via une action serveur authentifiée, OWNER vérifié depuis les données fiables, AAL2 vérifié côté serveur et confirmation explicite.
2. Refuser les mandats sans expiration ; durée courte configurable et plafond dur côté serveur.
3. À chaque invocation scheduler, vérifier à nouveau l'état, l'expiration, le propriétaire, le scope et la version de politique. HMAC prouve l'origine de l'appel machine, pas le consentement OWNER.
4. Révocation et expiration doivent bloquer la prochaine invocation, même si le secret HMAC reste valide.
5. Le scheduler reste consultatif : aucun paiement, retrait, solde, jeu, modification de droits ou migration.
6. Journaliser création, refus, révocation, expiration et invocation avec identifiants non sensibles.
7. Le registre anti-rejeu et le bail de tâche doivent être atomiques ; aucune réservation de tâche si mandat absent/invalide.
8. Ne pas traiter l'AAL2 historique comme une session utilisateur permanente : AAL2 est exigé pour créer/révoquer le mandat ; le scheduler machine est ensuite limité par ce mandat signé/stocké et sa durée.

### Matrice de tests bloquante

- OWNER sans AAL2 : création refusée.
- Non-OWNER avec AAL2 : création refusée.
- OWNER+AAL2 : création valide, scope minimal et expiration imposée.
- Scope supplémentaire/non autorisé : refus.
- Mandat expiré/révoqué : invocation refusée avant toute réservation.
- HMAC absent/altéré/ancien/rejoué : refus.
- Deux invocations concurrentes : une seule réservation/lease.
- Mandat absent ou base indisponible : fail closed, aucune tâche réservée.
- Audit sans token, secret, contenu personnel ni code MFA.
- Tests Deno, Node, pgTAP sur base jetable, type-check et build.

### Critères de sortie

Le mandat et ses tests doivent être revus dans une branche isolée ; la migration doit être générée avec Supabase CLI dans un environnement de développement, rejouée sur une base jetable et comparée au schéma distant avant toute demande d'application. L'activation Cron et le déploiement restent une étape ultérieure distincte, avec approbation OWNER explicite.

## Chantier B — préparation Blomp S3 et restauration

### État observé

- Les Edge Functions `memory-cloud` et `blomp-account-manager` sont déployées (version distante 2, JWT requis).
- Le code utilise le endpoint S3 Blomp et le runtime de chiffrement/déchiffrement côté serveur.
- Les tables `memory_storage_accounts`, `memory_storage_routes`, `memory_storage_settings` et `memory_storage_objects` existent.
- Le compte, les routes et les paramètres sont à confirmer par un inventaire ciblé OWNER ; aucun secret ne doit être lu.
- Les écritures sont conçues pour rester verrouillées jusqu'à validation des routes et du round-trip.
- Aucun vrai round-trip/restauration n'a été exécuté pendant cette préparation.

### Préconditions OWNER

1. Connexion au compte CASH ZONE OWNER et authentification AAL2.
2. Vérifier la disponibilité du compte Blomp et du bucket choisi ; ne pas demander de secret dans le chat.
3. Ajouter le compte depuis l'interface sécurisée prévue, qui transmet les identifiants directement au backend et les conserve dans le mécanisme serveur/Vault.
4. Vérifier le bucket et l'endpoint S3 sans afficher les identifiants.
5. Affecter explicitement les namespaces requis ; conserver `writes_enabled=false` et `ai_memory_writes_enabled=false`.
6. Vérifier que le compte est actif, que chaque route cible ce compte, et qu'aucune route ambiguë ou dupliquée n'existe.

### Recette témoin isolée

1. Générer un contenu synthétique sans donnée personnelle ni secret.
2. Chiffrer côté serveur avec AES-GCM et un identifiant/nonce frais.
3. Écrire un seul objet sous un préfixe de test unique, sans écraser un objet existant.
4. Télécharger le même objet depuis Blomp.
5. Déchiffrer côté serveur et comparer octet par octet au contenu synthétique d'origine.
6. Recalculer SHA-256 avant chiffrement et après restauration ; exiger une égalité stricte.
7. Tester l'échec contrôlé : mauvais checksum, objet absent, clé invalide, bucket inaccessible, expiration de mandat AAL2.
8. Supprimer uniquement l'objet témoin après preuve ; conserver le journal d'audit non sensible.
9. Effectuer une restauration dans un espace temporaire distinct et vérifier que l'inventaire et les métadonnées correspondent.
10. Maintenir les écritures mémoire IA désactivées tant que la recette complète et la revue OWNER ne sont pas terminées.

### Critères de sortie

Compte vérifié, routes complètes, écriture désactivée par défaut, round-trip chiffré confirmé, SHA-256 identique, restauration isolée réussie, suppression du seul témoin prouvée, audit non sensible disponible. Les tests iPhone SE/iPhone 13 sont une recette client distincte et ne remplacent pas la preuve serveur.

## Ordre de réalisation parallèle

- A1 : concevoir le mandat et vérifier le schéma/migrations dans une base jetable.
- A2 : implémenter les RPC/Edge Functions et les tests sans déploiement.
- B1 : finaliser l'écran et la procédure OWNER de configuration Blomp sans soumettre de secrets.
- B2 : exécuter le round-trip uniquement après configuration explicite du compte et autorisation OWNER.
- Gate commune : revue sécurité indépendante, CI complète, puis décision humaine séparée pour tout merge ou déploiement.

## Éléments non prouvés

Cron actif, mandat OWNER existant, migration du ledger scheduler appliquée, compte Blomp réellement configuré, transfert/restauration réelle, validation physique sur les deux iPhone.
