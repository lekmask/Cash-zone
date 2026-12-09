# CASH ZONE — architecture multi-stockage Blomp + FTP/SFTP

Date : 2026-12-10  
Statut : décision d'architecture approuvée par OWNER dans la conversation ; conception uniquement.  
Périmètre : branche `integration/cash-zone-finalisation`. Aucun déploiement, aucune migration distante, aucun compte ni secret ajouté.

## Décision

Conserver Blomp et prendre en charge les deux catégories de stockages complémentaires :
1. services FTP/SFTP gratuits, uniquement après vérification de leur gratuité réelle, de leurs limites, de leur stabilité et de leurs conditions d'utilisation ;
2. serveurs personnels ou déjà possédés par OWNER.

Blomp reste un fournisseur de premier rang. Son accès S3/Swift natif reste l'adaptateur préféré côté backend lorsque cette interface est disponible. L'accès FTP/SFTP est une interface complémentaire, pas une conversion artificielle de l'API Blomp en FTP.

Les fournisseurs payants sont désactivés par défaut et ne peuvent pas être provisionnés, testés avec facturation, ni sélectionnés sans autorisation OWNER distincte.

## Architecture cible

Un registre multi-fournisseurs unique alimente le gestionnaire OWNER et les services Memory Cloud. Le registre conserve les métadonnées et l'état ; les secrets restent dans le coffre serveur. Les iPhone SE et iPhone 13 ne reçoivent jamais d'identifiants de stockage et ne se connectent jamais directement à Supabase, Blomp ou un serveur FTP/SFTP.

Types de fournisseurs :
- `blomp_s3` : Blomp S3 (implémentation actuelle) ;
- `blomp_swift` : Blomp Swift, à confirmer par tests de compatibilité avant support déclaré ;
- `sftp` : serveur SFTP personnel ou gratuit ;
- `ftp_tls` : FTPS explicite uniquement si nécessaire et compatible ;
- `ftp_legacy` : FTP non chiffré, désactivé par défaut et interdit pour les secrets ou données sensibles.

Ne pas confondre FTP, FTPS et SFTP. SFTP fonctionne sur SSH et nécessite une vérification stricte de clé d'hôte. FTPS utilise TLS. FTP classique ne chiffre pas les identifiants ni le contenu.

## Modèle de données proposé

Introduire un modèle générique de fournisseurs sans casser les tables existantes :
- `memory_storage_accounts.provider` : identifiant stable du fournisseur ;
- `protocol` : `s3`, `swift`, `sftp`, `ftps` ou `ftp` ;
- `endpoint`, `region`, `bucket/container`, `remote_root` ;
- `vault_secret_id` : référence opaque vers le coffre, jamais un secret en clair ;
- `status` : `PENDING`, `ACTIVE`, `DISABLED`, `ERROR` ;
- état de vérification de connexion et de round-trip, dates et compteurs de santé ;
- `memory_storage_routes` conserve le routage primaire par namespace, avec stratégie de secours explicitement configurée.

La migration doit d'abord examiner les colonnes, contraintes CHECK, index, RPC, RLS et fonctions dépendantes déjà présentes. Préserver `provider='blomp_s3'` pour tous les objets historiques. Pas de réécriture ni de migration de données lors de l'ajout du schéma générique.

## Contrat d'adaptateur

Définir un contrat backend commun, par exemple :
- `testConnection()` : authentification + accès au répertoire/bucket ;
- `putEncryptedObject(key, bytes)` ;
- `getEncryptedObject(key)` ;
- `deleteObject(key)` ;
- `statObject(key)` ;
- `listObjects(prefix, cursor)` si le fournisseur le permet ;
- `close()`.

L'adaptateur ne reçoit que des octets déjà chiffrés AES-256-GCM. La logique de chiffrement, les règles de namespace, l'indexation, l'audit et l'autorisation restent communes. Les capacités propres à chaque fournisseur sont annoncées explicitement ; ne pas simuler une opération absente.

## Sécurité obligatoire

- SFTP : validation stricte de l'empreinte/clé d'hôte, jamais de mode "trust all".
- FTPS : validation du certificat TLS ; refuser les connexions en clair.
- FTP : désactivé par défaut, avertissement visible et refus pour les données sensibles.
- Secrets et clés uniquement dans le coffre côté serveur ; aucune valeur dans le frontend, les journaux ou les réponses API.
- AAL2 pour les opérations OWNER de gestion des comptes, changements de routes et politiques d'écriture.
- Limiter chaque fournisseur à son répertoire racine ; normaliser et valider les chemins contre traversal/symlinks.
- Chiffrer avant transfert ; TLS/SSH protège aussi le transport.
- Vérifier les tailles, sommes de contrôle, version et intégrité après upload/download.
- Idempotence, journal d'audit sans secrets, limites de débit et timeout.
- Un serveur défaillant ne devient jamais primaire automatiquement sans règle et approbation explicites.
- Désactivation d'un compte ne supprime aucun fichier distant ; suppression de données exige une confirmation séparée.

## Synchronisation et résilience

Un index logique commun identifie chaque objet et sa version. Éviter les doubles écritures silencieuses : utiliser un manifeste de réplication, des checksums, un état par destination et un journal de reprise. Une réplication vers un second serveur est opt-in, ne doit jamais être supposée active et ne doit pas consommer un quota ou service payant sans autorisation.

La restauration doit être testée avant d'autoriser les écritures mémoire. Les conflits de version doivent être conservés et signalés, jamais résolus par écrasement automatique. Les deux iPhone consultent la même mémoire logique via le backend autorisé.

## Parcours d'implémentation

1. Audit read-only du schéma existant et de tous les consommateurs de `memory_storage_accounts`, `memory_storage_objects`, `memory_storage_routes`.
2. Migration additive et rétrocompatible, tests SQL/RLS/RPC sur base jetable.
3. Contrat d'adaptateur et tests unitaires avec faux transport ; aucune connexion externe réelle.
4. Adaptateur SFTP avec vérification de clé d'hôte et stockage de secrets dans le coffre.
5. FTPS en option ; FTP non chiffré reste désactivé par défaut.
6. Gestionnaire OWNER : type de fournisseur, statut, test, quota/capacités, routage et audit.
7. Tests d'intégration sur serveur SFTP jetable ou serveur personnel explicitement autorisé, avec données synthétiques.
8. Tests de reprise, checksum, conflit, restauration et isolation entre comptes.
9. Validation iPhone SE puis iPhone 13 via l'interface sécurisée, sans accès direct au stockage.
10. Revue CI, revue sécurité et approbation OWNER avant toute étape de release.

## Critères d'acceptation

- Blomp S3 existant reste compatible et les objets historiques restent lisibles.
- Au moins un compte SFTP personnel et un fournisseur gratuit éligible peuvent être enregistrés et testés sans révéler de secret.
- Les clés d'hôte SSH et certificats TLS incorrects sont rejetés.
- Un utilisateur non-OWNER et un OWNER sans AAL2 ne peuvent pas gérer les comptes ni les routes.
- Les chemins ne peuvent pas sortir du répertoire autorisé.
- Les transferts ne stockent que des données chiffrées et vérifient l'intégrité.
- Un échec de réplication ne détruit ni la copie source ni l'index.
- Aucun service payant, Cron, agent ou écriture mémoire n'est activé implicitement.
- Synchronisation iPhone SE/iPhone 13 validée par preuves distinctes sur chaque appareil.

## État actuel vérifié

- Code actuel : gestionnaire multi-comptes Blomp S3 et runtime AWS S3.
- Code actuel : chiffrement applicatif AES-256-GCM.
- Code actuel : routes de stockage et index d'objets orientés Blomp.
- Non présent : registre générique de fournisseurs FTP/SFTP/FTPS.
- Non présent : adaptateur SFTP/FTPS.
- Non vérifié : aucun serveur gratuit ou personnel connecté.
- Non validé : aucune synchronisation physique entre les deux iPhone.
- Non autorisé : aucune migration distante, activation d'écriture, dépense ou déploiement.

**Conclusion : décision de conception actée ; implémentation multi-protocole à réaliser et à tester sur la branche avant toute release.**


## Vérification complémentaire du schéma distant (lecture seule)

Le schéma Supabase actuellement consulté confirme que la généralisation exige une migration ciblée :
- `memory_storage_accounts.provider` est actuellement contraint à `blomp_s3` uniquement ;
- `memory_storage_accounts.endpoint` est contraint à `https://storage.blomp.com` uniquement ;
- `region` est contraint à `us-east-1` ;
- `bucket` est obligatoire et soumis à un format S3 ;
- `memory_storage_objects.provider` est lui aussi contraint à `blomp_s3` ;
- les objets référencent le compte par la clé étrangère composite `(owner_id, storage_account_id)` ;
- les routes référencent également les comptes par cette clé composite.

Conséquence de conception : ne pas faire un simple ajout de valeurs au CHECK sans traiter les champs obligatoires spécifiques à S3. La migration devra être additive et introduire des champs protocolaires optionnels (par exemple `protocol`, `remote_root`, `host_key_fingerprint`, `port`, `capabilities`) tout en gardant `bucket`/endpoint/région compatibles pour les comptes Blomp existants. Les champs SFTP/FTPS ne doivent pas contenir de secrets. Le contrôle de clé d'hôte doit être stocké comme empreinte vérifiée, et les secrets de connexion uniquement dans le coffre.

Aucune modification de schéma n'a été exécutée à distance. Cette inspection SQL confirme les contraintes mais ne remplace pas un test de migration sur une base jetable ni une revue de tous les RPC et consommateurs.
