# Décision d’architecture — Blomp et FTP/SFTP

Date : 2026-12-09  
Périmètre : CASH ZONE Memory Cloud uniquement  
Statut : décision technique provisoire, passerelle non déployée

## Faits établis

- La documentation publique de Blomp annonce les API de stockage objet S3 et OpenStack Swift.
- Le code CASH ZONE actuellement présent sur `main` utilise le SDK AWS S3 compatible avec Blomp (`https://storage.blomp.com`).
- La documentation Blomp présente SFTPGo comme un serveur de transfert auto-hébergé pouvant utiliser Blomp comme stockage sous-jacent. Cela ne signifie pas que Blomp fournit un serveur FTP/SFTP natif.
- Le projet ne contient pas, à ce stade, de passerelle SFTPGo configurée et validée pour CASH ZONE.

## Conséquence

L'exigence OWNER « accéder aux fichiers via FTP/SFTP » ne peut pas être déclarée satisfaite par le seul endpoint Blomp. Il faut une passerelle distincte (par exemple SFTPGo) entre les clients FTP/SFTP et le stockage objet Blomp. Cette passerelle implique un hôte persistant, des ports et une gestion de secrets. Aucun hébergement gratuit permanent n'est garanti par la documentation Blomp.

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
