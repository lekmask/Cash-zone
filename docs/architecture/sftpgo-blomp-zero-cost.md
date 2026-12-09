# SFTPGo + Blomp — dossier de faisabilité zéro euro

Date de référence : 2026-12-09  
Projet : CASH ZONE / Memory Cloud  
État : conception et vérifications documentaires uniquement — aucun serveur installé

## 1. Ce qui est techniquement possible

- Blomp annonce un espace gratuit de 40 Go à l'inscription, extensible par parrainage selon ses conditions.
- Blomp publie les API objet S3 et OpenStack Swift et répertorie SFTPGo comme solution « Server / Web » adossée à Blomp.
- SFTPGo Open Source fournit les protocoles SFTP, FTP/S, WebDAV et un backend objet compatible S3.
- Le backend S3 de SFTPGo accepte un endpoint personnalisé, un bucket préexistant, des clés d'accès, une région, l'adressage path-style et un préfixe de clés pour isoler les répertoires d'un utilisateur.

Sources de référence :
- https://www.blomp.com/
- https://docs.sftpgo.com/
- https://docs.sftpgo.com/Enterprise/s3/
- https://docs.sftpgo.com/Enterprise/s3-compatible-services/

## 2. Paramètres Blomp à valider dans un environnement de test

| Paramètre | Valeur de départ | État |
|---|---|---|
| Backend | S3 compatible | Documenté, non testé par SFTPGo dans CASH ZONE |
| Endpoint | `https://storage.blomp.com` | Déjà utilisé par l'adaptateur S3 CASH ZONE |
| Région | `us-east-1` | Valeur actuelle du projet |
| Path-style | Activé | Valeur actuelle de l'adaptateur S3 ; compatibilité SFTPGo à tester |
| Bucket | Bucket de test dédié, déjà créé par OWNER | Non fourni / non vérifié |
| Key prefix | `cash-zone-sftpgo-test/<owner-scope>/` | Exemple seulement, ne pas utiliser en production |
| Credentials | Clés S3 limitées au bucket de test | Aucun secret fourni ou stocké dans Git |

Le bucket doit exister avant la configuration SFTPGo. La compatibilité générale S3 ne remplace pas un test réel de listing, upload, download, suppression de test et vérification d'intégrité.

## 3. Garde-fous indispensables

1. **SFTP uniquement pour le premier prototype.** Ne pas activer FTP en clair. FTPS ne sera envisagé que si un besoin distinct est démontré.
2. **Isolation totale.** Utiliser un bucket de test séparé. À défaut, un préfixe dédié n'est acceptable que si les clés S3 sont effectivement limitées à ce préfixe.
3. **Aucun accès à la racine.** Aucun utilisateur SFTPGo ne doit accéder aux espaces `OWNER`, `IA_MEMORY`, `BACKUP`, `AGENTS_IA` ou aux archives de production.
4. **Compatibilité du chiffrement.** Memory Cloud chiffre les contenus avec le format applicatif AES-GCM de CASH ZONE avant l'envoi S3. Un accès SFTPGo direct ne doit pas exposer ces objets chiffrés comme des fichiers ordinaires ni les remplacer par des fichiers en clair. Un pont de chiffrement séparé, audité et testé est nécessaire avant toute intégration avec les données existantes.
5. **Secrets hors Git.** Clés S3, clés SSH privées, mots de passe et clés de chiffrement doivent être injectés côté serveur depuis un coffre ou des variables secrètes. Aucun secret réel dans les fichiers de configuration versionnés.
6. **Persistance locale.** SFTPGo a besoin d'un espace local pour ses données de configuration, ses clés d'hôte et les fichiers temporaires, sauf configuration spécifique des memory pipes. Une base SQLite intégrée peut éviter un serveur SQL distinct, mais son fichier doit rester persistant.
7. **Journalisation et limitation.** Activer les journaux d'accès, limites de connexions, protection contre les tentatives répétées, quotas et séparation des utilisateurs. L'interface d'administration ne doit pas être exposée publiquement.

## 4. Le vrai blocage zéro euro : l'hôte

SFTPGo Open Source ne facture pas de licence logicielle, mais le processus serveur doit tourner quelque part. Le candidat d'hébergement doit satisfaire toutes les conditions ci-dessous en même temps :

- instance persistante, sans arrêt ou mise en veille qui coupe les transferts ;
- volume local persistant pour configuration, clés d'hôte et temporaires ;
- accès TCP entrant sur le port SFTP (habituellement 22) depuis les clients standards ;
- sortie HTTPS vers Blomp ;
- DNS stable, TLS pour l'administration Web et mises à jour de sécurité ;
- limites suffisantes de CPU, RAM, stockage local et trafic ;
- aucun paiement, carte bancaire obligatoire, essai payant, recharge automatique ou dépassement facturable.

Un quota gratuit HTTP/serverless ne prouve pas la disponibilité d'un port TCP SFTP standard. Cloud Run, par exemple, a des seuils gratuits mais facture l'usage au-delà de ces seuils ; il n'est donc pas approuvé comme hôte permanent garanti à zéro euro. Les offres de tunnel gratuites qui excluent le TCP brut ne résolvent pas le problème.

**Décision actuelle : aucun hôte gratuit permanent n'est validé.** Ne pas lancer un déploiement, même de test, tant qu'un fournisseur et ses limites ne sont pas prouvés sans engagement financier. Un ordinateur personnel toujours allumé pourrait être une option seulement si OWNER le possède déjà, accepte la maintenance et autorise explicitement l'exposition réseau ; ce n'est pas présumé.

## 5. Parcours de test isolé — futur, non exécuté

1. Identifier un hôte admissible et vérifier ses conditions tarifaires sans créer de ressource.
2. Obtenir l'accord OWNER sur cet hôte et sur le bucket de test.
3. Installer l'édition Open Source de SFTPGo, sans toucher à Supabase ni aux comptes Blomp existants.
4. Créer un utilisateur SFTP de test limité à un préfixe de test ; authentification par clé SSH.
5. Tester listing, petit upload, download, checksum, renommage (copie/suppression), transfert interrompu et reprise.
6. Vérifier les journaux, les limites de connexion et l'impossibilité de sortir du préfixe.
7. Détruire uniquement les objets de test après preuve et accord explicite ; ne jamais supprimer de données existantes.
8. Produire un rapport de test et un plan de restauration. L'activation reste une décision OWNER distincte.

## 6. Éléments qui restent bloqués

- fournisseur d'hébergement persistant gratuit : non identifié ;
- ports TCP entrants standards : non démontrés ;
- bucket de test et identifiants à portée limitée : non fournis ;
- SFTPGo configuré et démarré : non ;
- transfert Blomp réel depuis SFTPGo : non ;
- pont avec le chiffrement applicatif CASH ZONE : non développé ;
- restauration et validation iPhone : non testées.

Aucune écriture Blomp ou Supabase, aucun déploiement et aucune dépense n'ont été effectués dans le cadre de ce dossier.
