# Décision d’architecture — Blomp et FTP/SFTP

Date : 2026-12-09  
Périmètre : CASH ZONE Memory Cloud uniquement  
Statut : décision technique provisoire, passerelle non déployée

## Faits établis

- Blomp annonce 40 Go gratuits au démarrage (jusqu'à 400 Go via parrainages) et expose les API S3 et OpenStack Swift.
- La page officielle Blomp répertorie SFTPGo dans la catégorie « serveur / web », avec SFTP, FTP et WebDAV adossés à Blomp.
- SFTPGo est un serveur logiciel distinct à héberger ; son édition Open Source prend en charge les stockages compatibles S3 et les préfixes de clés par utilisateur.
- Le code CASH ZONE actuellement présent sur `main` utilise le SDK AWS S3 compatible avec Blomp (`https://storage.blomp.com`).
- Le projet ne contient pas, à ce stade, de passerelle SFTPGo configurée et validée pour CASH ZONE.

## Conséquence

L'exigence OWNER « accéder aux fichiers via FTP/SFTP » peut être couverte par un serveur SFTPGo Open Source relié au backend S3 Blomp. Blomp ne fournit pas lui-même le serveur FTP/SFTP : SFTPGo doit tourner sur un hôte persistant, avec stockage local temporaire/persistant, accès réseau TCP et gestion de secrets. Aucun hôte gratuit permanent répondant à ces contraintes n'a été validé. Les quotas gratuits de stockage Blomp ne financent pas l'hébergement du serveur.

### Vérification documentaire complémentaire

La page officielle Blomp consultée le 9 décembre 2026 affiche 40 Go gratuits au départ (jusqu'à 400 Go via parrainage) et répertorie SFTPGo dans ses applications « Server / Web » avec stockage S3. Cela confirme que SFTPGo est un logiciel de passerelle compatible avec le stockage Blomp ; cela ne signifie pas que Blomp héberge ou fournit un serveur SFTP prêt à l'emploi. Les quotas de stockage gratuits restent distincts de l'hébergement du processus SFTPGo. La documentation SFTPGo décrit l'endpoint S3 personnalisé, le bucket préexistant, les identifiants et le préfixe par utilisateur. Sources : https://www.blomp.com/ ; https://docs.sftpgo.com/Enterprise/s3/ ; https://docs.sftpgo.com/Enterprise/s3-compatible-services/.

La voie retenue pour le futur prototype reste l'API S3 Blomp sur HTTPS (`https://storage.blomp.com`). Ne pas basculer vers un endpoint Swift alternatif sans validation de son transport TLS et de son authentification : aucune configuration Swift de production n'est approuvée.

## Garde-fous retenus

1. Ne pas remplacer silencieusement le choix OWNER par un autre fournisseur.
2. Ne pas prétendre que le S3 actuel est du FTP/SFTP.
3. Ne pas déployer ni configurer une passerelle, ni transmettre des identifiants, ni effectuer de transfert Blomp dans cette branche.
4. Garder les écritures Memory Cloud désactivées tant que l'architecture et la restauration n'ont pas été validées.
5. Conserver Supabase pour l'index, les métadonnées, les comptes et les routes ; les fichiers restent dans le stockage Blomp.
6. Zéro euro : aucun VPS, abonnement, service payant ou upgrade. Une passerelle ne sera admissible que si un hôte gratuit, persistant, compatible TCP et suffisamment sécurisé est prouvé.

## État de cette branche

Le code expose désormais les protocoles natifs annoncés par Blomp et marque explicitement la passerelle SFTPGo comme `NOT_CONFIGURED`. L'adaptateur de stockage existant reste S3 ; aucun adaptateur Swift ou serveur SFTP n'est prétendu implémenté. Le besoin FTP/SFTP reste donc bloqué en attente d'une solution d'hébergement gratuite vérifiable et de la validation OWNER.

## Critères d'acceptation avant activation

- Hôte SFTPGo persistant et gratuit démontré, sans carte bancaire ni upgrade.
- Accès FTP/SFTP limité aux identifiants de l'utilisateur et aux répertoires autorisés.
- Secrets uniquement côté serveur, rotation et révocation testées.
- Transfert aller-retour, intégrité, reprise, restauration et journaux testés avec un espace de test dédié.
- Aucun changement des données de production pendant les essais.


## Compatibilité et limites SFTPGo à prendre en compte

- Backend S3 compatible : endpoint `https://storage.blomp.com`, région `us-east-1`, adressage path-style à valider en test, bucket préexistant.
- Un préfixe de clés distinct doit être attribué à chaque utilisateur. Aucun utilisateur ne doit accéder à la racine du bucket ni aux préfixes internes CASH ZONE.
- Les objets Memory Cloud sont chiffrés applicativement avec un format AES-GCM propre à CASH ZONE. SFTPGo ne doit pas exposer ces objets comme des fichiers ordinaires ni écrire dans ces préfixes tant qu'un pont de chiffrement compatible n'est pas développé et audité.
- Les essais futurs doivent utiliser un bucket ou préfixe de test isolé, sans données personnelles et sans écriture sur les comptes de production.
- SFTPGo indique des limites de compatibilité S3 : renommage non atomique (copie puis suppression), absence de certaines opérations filesystem et répertoire local nécessaire pour les fichiers temporaires sauf configuration des memory pipes.

## Zéro euro : décision d'hébergement

Le logiciel SFTPGo Open Source est utilisable sans licence payante, mais cela ne rend pas gratuit l'hôte qui doit rester disponible. Un hébergement admissible doit démontrer simultanément : service persistant sans mise en veille, stockage local persistant, ports TCP entrants pour SFTP (et FTPS seulement si réellement requis), DNS/TLS, sorties HTTPS vers Blomp, absence de carte bancaire/upgrade/consommation facturable. Les quotas gratuits de plateformes HTTP/serverless ne prouvent pas ces propriétés. Cloud Run applique une facturation à l'usage au-delà des seuils gratuits et n'est donc pas retenu comme garantie de coût nul permanent.

Aucun fournisseur d'hébergement n'est approuvé à ce stade. Ne pas déployer SFTPGo sur Cloudflare Workers, Supabase Edge Functions, GitHub Actions ou un hébergement HTTP-only : ils ne constituent pas un serveur SFTP persistant directement accessible par les clients SFTP standards.

## Décision de sécurité

Même après identification d'un hôte gratuit, commencer par un compte SFTPGo isolé et un espace Blomp de test séparé. Interdire l'accès aux espaces OWNER, IA_MEMORY et BACKUP de production. Vérifier les permissions de préfixe, l'authentification par clé SSH, la rotation des secrets, les journaux, les transferts interrompus, les checksums et la restauration avant toute demande d'activation.
