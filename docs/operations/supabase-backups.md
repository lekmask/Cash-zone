# CASH ZONE — sauvegardes Supabase hors site

## Architecture choisie

- **Production** : le projet Supabase existant reste la base active.
- **Tests de migrations** : branche Git GitHub + Supabase local jetable dans GitHub Actions. Le workflow de migrations reconstruit déjà une base isolée et rejoue les migrations sans toucher à la production.
- **Sauvegarde indépendante** : export logique quotidien, chiffré avec age avant transfert vers un bucket privé Cloudflare R2.
- **Restauration** : procédure manuelle et vérifiée vers un environnement vide/staging. Aucune restauration automatique vers la production.

Une branche Supabase managée n'est pas activée par défaut : elle est facturée à l'heure. Le tarif actuellement retourné pour l'organisation du projet est de **0,01344 USD/heure**, soit environ **9,81 USD pour 730 heures** si elle reste active en continu. Ne la créer qu'après accord explicite sur ce coût. Les branches Supabase ne copient pas les données de production par défaut.

## Couverture et limites

L'export logique contient les rôles, le schéma et les données Postgres exportables par la CLI Supabase. Il doit être testé en restauration avant d'être considéré comme fiable.

Il ne sauvegarde pas à lui seul :
- les fichiers binaires des buckets Supabase Storage ;
- les secrets des Edge Functions et fournisseurs OAuth/SMTP ;
- les paramètres DNS, le bot Telegram et les clés API ;
- les configurations externes des partenaires.

Le code des Edge Functions est versionné dans GitHub. Les fichiers Storage nécessitent une deuxième tâche de sauvegarde dédiée, avec une clé Storage strictement limitée et un contrôle de cohérence.

## Activation du backup R2

Le workflow `.github/workflows/supabase-offsite-backup.yml` est volontairement inactif tant que la variable `CZ_BACKUP_ENABLED` n'est pas égale à `true`. Il ne s'exécute que sur `main`, jamais sur une pull request, et ne publie que des archives chiffrées.

### 1. Créer un bucket privé

Dans Cloudflare Dashboard > R2 Object Storage :
1. Activer R2 si l'écran le demande.
2. Créer un bucket privé, par exemple `cash-zone-backups`.
3. Ne pas activer l'accès public ni un domaine public.
4. Créer un jeton S3 limité à ce bucket avec les droits nécessaires à l'écriture et à la lecture des objets. Conserver la clé secrète hors du dépôt.
5. Définir une règle de cycle de vie pour supprimer les objets après 30 jours, après avoir validé qu'une restauration récente est possible.

Le palier gratuit R2 comprend actuellement 10 GB-mois de stockage standard, 1 million d'opérations de classe A et 10 millions de classe B. Au-delà, le stockage standard est annoncé à 0,015 USD/GB-mois et les opérations sont facturées. Vérifier la page tarifaire avant activation.

### 2. Créer une clé de chiffrement hors ligne

Sur un ordinateur de confiance disposant de l'outil age :
```sh
age-keygen -o cash-zone-backup-key.txt
age-keygen -y cash-zone-backup-key.txt
```

- Conserver le fichier privé `cash-zone-backup-key.txt` hors ligne, dans un gestionnaire de secrets ou un support chiffré.
- Copier uniquement le destinataire public `age1...` dans la variable GitHub `CZ_BACKUP_AGE_RECIPIENT`.
- Ne jamais envoyer la clé privée dans GitHub, Supabase, Cloudflare ou ChatGPT.

### 3. Ajouter les paramètres GitHub

Dans GitHub > Settings > Secrets and variables > Actions :

**Variables**
- `CZ_BACKUP_ENABLED` = `false` au départ ;
- `R2_ACCOUNT_ID` = identifiant du compte Cloudflare ;
- `R2_BUCKET` = nom du bucket privé ;
- `CZ_BACKUP_AGE_RECIPIENT` = destinataire public age.

**Secrets**
- `CZ_BACKUP_DATABASE_URL` = URI PostgreSQL du pooler Supabase, avec le mot de passe DB ;
- `R2_ACCESS_KEY_ID` ;
- `R2_SECRET_ACCESS_KEY`.

Ne pas utiliser la clé `service_role` comme mot de passe de base. Ne jamais mettre une URI DB ou une clé dans un fichier du dépôt, un log, une variable `VITE_*` ou une conversation.

Après configuration, lancer manuellement le workflow avec la variable encore à `false` ne fera rien. Passer `CZ_BACKUP_ENABLED` à `true` uniquement après ajout des paramètres et vérification de leur portée, puis lancer une première exécution manuelle. Vérifier que les deux objets (.age et .sha256) apparaissent dans le bucket.

## Restaurer une archive (staging uniquement)

Télécharger l'archive et son fichier SHA-256 depuis le bucket, puis vérifier le checksum :

```sh
sha256sum -c cash-zone-postgres-....tar.gz.age.sha256
age --decrypt --identity cash-zone-backup-key.txt cash-zone-postgres-....tar.gz.age > backup.tar.gz
mkdir restore && tar -xzf backup.tar.gz -C restore
```

Restaurer d'abord dans une base de test vide et compatible. Suivre la procédure Supabase officielle de restauration et examiner les éventuelles incompatibilités de version/extensions. Ne jamais exécuter une restauration en production comme simple test.

Les dumps Supabase sont exportés avec `supabase db dump` (et non `pg_dump` brut) pour appliquer les filtres propres à la plateforme. L'ordre des fichiers est roles, schema, puis data. Vérifier les tables clés, les politiques RLS, les fonctions, les triggers et les comptes de test avant toute décision de bascule.

## Branche Supabase : alternative sans coût récurrent

La branche Supabase managée est facultative et coûte actuellement 0,01344 USD/heure pour la taille Micro retournée. Pour rester sans nouveau coût :
- utiliser des branches GitHub pour isoler les modifications ;
- exécuter les migrations sur le Supabase local jetable dans GitHub Actions ;
- ne fusionner qu'après réussite du replay complet et des assertions ;
- conserver la production protégée par les verrous de migration existants.

Le workflow de test local est la solution de branchement retenue tant qu'aucun budget de branche Supabase managée n'est approuvé.

## Sources officielles

- [Supabase — Backups](https://supabase.com/docs/guides/platform/backups)
- [Supabase — Restore platform project to self-hosted](https://supabase.com/docs/guides/self-hosting/restore-from-platform)
- [Supabase — Branching](https://supabase.com/docs/guides/deployment/branching)
- [Supabase — Branching usage and costs](https://supabase.com/docs/guides/platform/manage-your-usage/branching)
- [Cloudflare R2 — S3 API](https://developers.cloudflare.com/r2/get-started/s3/)
- [Cloudflare R2 — Pricing](https://developers.cloudflare.com/r2/pricing/)
