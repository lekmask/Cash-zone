# CASH ZONE — sauvegardes Supabase hors site

## Option sans nouveau fournisseur : GitHub Actions Artifacts (recommandée en dépannage)

Le dépôt CASH ZONE est public. Le workflow `.github/workflows/supabase-free-artifact-backup.yml` fournit une alternative qui ne demande ni Cloudflare R2, ni bucket, ni clé S3 :
- export logique Supabase à la demande, chiffré avec `age` avant tout upload ;
- archive et checksum stockés dans les artefacts GitHub Actions ;
- rétention courte de 7 jours ;
- plafond de sécurité de 50 MiB par archive : si la sauvegarde dépasse ce seuil, le workflow échoue au lieu d'envoyer un fichier plus gros ;
- activation explicite uniquement avec `CZ_FREE_BACKUP_ENABLED=true`.

**Limites à connaître :** le quota GitHub Free affiché pour les artefacts Actions est de 500 MB pour le compte. La rétention des artefacts est limitée par les réglages du dépôt et par le plan. Les artefacts sont temporaires : cette solution est une roue de secours gratuite à court terme, pas une archive longue durée ni une sauvegarde indépendante idéale. Le dépôt étant public, les artefacts peuvent être accessibles aux personnes ayant accès au dépôt ; le chiffrement age est donc obligatoire. Le plafond de 50 MiB par archive laisse une marge pour sept sauvegardes quotidiennes, mais les autres artefacts du dépôt consomment aussi le quota. Surveiller l'utilisation dans GitHub Settings > Billing / Usage et ne pas autoriser de dépassement payant.

### Activation de l'option GitHub gratuite

Dans GitHub > Settings > Secrets and variables > Actions :
- **Variable** `CZ_FREE_BACKUP_ENABLED` = `true` ;
- **Variable** `CZ_BACKUP_AGE_RECIPIENT` = destinataire public `age1...` ;
- **Secret** `CZ_BACKUP_DATABASE_URL` = URI PostgreSQL du pooler Supabase.

La clé privée age doit rester hors ligne. Ne pas la mettre dans GitHub, Supabase, le dépôt ou cette conversation. Pour désactiver, remettre `CZ_FREE_BACKUP_ENABLED` à `false`. Le workflow est manuel uniquement (workflow_dispatch), inactif par défaut et n'a encore effectué aucune sauvegarde réelle. Aucun déclenchement planifié n'est conservé.

### Récupération d'un artefact

Dans GitHub > Actions > workflow **CASH ZONE - Free encrypted Supabase backup (GitHub artifact)** > exécution réussie > Artifacts, télécharger le ZIP contenant les fichiers `.age` et `.sha256`. Vérifier le checksum, puis déchiffrer avec la clé privée age hors ligne. Tester la restauration uniquement dans une base de staging vide, jamais directement en production.

---

## Option Blomp S3 (stockage externe prioritaire, formule gratuite)

Le workflow `.github/workflows/supabase-blomp-backup.yml` ajoute une cible Blomp distincte du stockage de mémoire IA :
- export logique Supabase quotidien ;
- chiffrement `age` avant tout transfert ;
- dépôt de l'archive chiffrée et de son checksum SHA-256 dans Blomp via S3 ;
- activation explicite uniquement avec `BLOMP_BACKUP_ENABLED=true` ;
- aucune restauration automatique et aucune suppression automatique d'anciennes archives.

Blomp annonce une offre gratuite de **40 Go**, extensible jusqu'à **400 Go** via des invitations admissibles. Les offres payantes commencent au-delà de l'offre gratuite ; ne jamais déclencher une mise à niveau automatique. Les conditions et quotas peuvent changer. Le compte gratuit peut être soumis à des conditions d'activité/connexion : vérifier les conditions dans le tableau de bord. Sources : [Blomp officiel](https://www.blomp.com/) et [Blomp — stockage et tarifs](https://www.blomp.com/cloud-storage/).

### Séparation du compte de sauvegarde

Il est possible de connecter un compte Blomp distinct déjà détenu et autorisé par l'OWNER, pour isoler les sauvegardes des objets mémoire IA. Ne pas créer de comptes multiples ou jetables pour contourner les limites de l'offre gratuite ou les règles du fournisseur. Ne pas partager les identifiants du compte : créer des clés S3 dédiées si Blomp le permet, et les conserver uniquement dans les secrets GitHub.

### Configuration nécessaire

Dans GitHub > Settings > Secrets and variables > Actions, créer :

**Variables**
- `BLOMP_BACKUP_ENABLED` = `false` au départ ;
- `BLOMP_S3_ENDPOINT` = endpoint HTTPS S3 indiqué dans le tableau de bord Blomp (le dépôt utilise déjà `https://storage.blomp.com` pour la mémoire IA, mais confirmer l'endpoint de ce compte) ;
- `BLOMP_BACKUP_BUCKET` = bucket/container de sauvegarde attribué au compte ;
- `CZ_BACKUP_AGE_RECIPIENT` = destinataire public `age1...`.

**Secrets**
- `BLOMP_BACKUP_ACCESS_KEY_ID` = clé S3 dédiée ;
- `BLOMP_BACKUP_SECRET_ACCESS_KEY` = secret S3 dédié ;
- `CZ_BACKUP_DATABASE_URL` = URI PostgreSQL du pooler Supabase.

Le workflow est manuel uniquement (workflow_dispatch), désactivé tant que `BLOMP_BACKUP_ENABLED` n'est pas `true`, et ne s'exécute que sur `main`, jamais sur une pull request. Il chiffre avant upload et utilise l'adressage S3 path-style. Le premier lancement devra valider un upload, le téléchargement, le checksum et une restauration sur staging. La compatibilité S3 réelle du compte doit être vérifiée : la présence d'une API S3 compatible ne garantit pas que toutes les opérations AWS soient prises en charge.

**Ne colle aucune clé ici.** Ajoute-les directement dans les paramètres Secrets GitHub. Si tu ne possèdes pas encore de compte Blomp séparé, crée-le uniquement si cela respecte les conditions du fournisseur ; ne multiplie pas les comptes pour gonfler le quota.

### Récupération et restauration

Télécharger les objets `.age` et `.sha256` depuis Blomp, vérifier le checksum, déchiffrer avec la clé privée age conservée hors ligne, puis restaurer uniquement dans une base de staging vide. Faire un test de restauration avant de considérer la sauvegarde comme fiable.

---

## Architecture générale

- **Production** : le projet Supabase existant reste la base active.
- **Tests de migrations** : branche Git GitHub + Supabase local jetable dans GitHub Actions. Le workflow de migrations reconstruit déjà une base isolée et rejoue les migrations sans toucher à la production.
- **Sauvegarde indépendante** : export logique manuel chiffré avec age vers Blomp S3 (offre gratuite, sous réserve de quota/conditions), avec GitHub Actions Artifacts comme secours court terme ; Cloudflare R2 reste facultatif.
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

## Option Cloudflare R2 (facultative)

Le workflow `.github/workflows/supabase-offsite-backup.yml` est manuel uniquement (workflow_dispatch) et reste volontairement inactif tant que la variable `CZ_BACKUP_ENABLED` n'est pas égale à `true`. Il ne s'exécute que sur `main`, jamais sur une pull request, et ne publie que des archives chiffrées.

R2 n'est pas requis : Blomp S3 est la cible externe envisagée, et GitHub Artifacts reste un secours court terme. Ne pas activer R2 ni configurer des identifiants de paiement pour débloquer les sauvegardes.

## Clé de chiffrement hors ligne

Sur un ordinateur de confiance disposant de l'outil age :
```sh
age-keygen -o cash-zone-backup-key.txt
age-keygen -y cash-zone-backup-key.txt
```

- Conserver le fichier privé `cash-zone-backup-key.txt` hors ligne, dans un gestionnaire de secrets ou un support chiffré.
- Copier uniquement le destinataire public `age1...` dans la variable GitHub `CZ_BACKUP_AGE_RECIPIENT`.
- Ne jamais envoyer la clé privée dans GitHub, Supabase, Cloudflare ou ChatGPT.

## Restaurer une archive (staging uniquement)

Télécharger l'archive et son fichier SHA-256, puis vérifier le checksum :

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

- [GitHub — Actions usage limits](https://docs.github.com/en/actions/reference/limits)
- [GitHub — Artifact retention settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository)
- [Supabase — Backups](https://supabase.com/docs/guides/platform/backups)
- [Supabase — Restore platform project to self-hosted](https://supabase.com/docs/guides/self-hosting/restore-from-platform)
- [Supabase — Branching](https://supabase.com/docs/guides/deployment/branching)
- [Supabase — Branching usage and costs](https://supabase.com/docs/guides/platform/manage-your-usage/branching)
- [Cloudflare R2 — S3 API](https://developers.cloudflare.com/r2/get-started/s3/)
- [Cloudflare R2 — Pricing](https://developers.cloudflare.com/r2/pricing/)\n- [Blomp — site officiel et offre gratuite](https://www.blomp.com/)\n- [Blomp — stockage et tarifs](https://www.blomp.com/cloud-storage/)


## Séparation stricte des deux comptes Blomp

Les fonctions IA utilisent exclusivement les variables et secrets serveur préfixés `AI_BLOMP_` :
- Secrets Edge Functions : `AI_BLOMP_ACCESS_KEY_ID`, `AI_BLOMP_SECRET_ACCESS_KEY`.
- Secret/bucket Edge Functions : `AI_BLOMP_BUCKET`.

Le workflow de sauvegarde Supabase utilise exclusivement les paramètres GitHub Actions `BLOMP_BACKUP_ACCESS_KEY_ID`, `BLOMP_BACKUP_SECRET_ACCESS_KEY`, `BLOMP_BACKUP_BUCKET`, `BLOMP_S3_ENDPOINT` et `BLOMP_BACKUP_ENABLED`. Il ne réutilise aucun identifiant du compte IA. Le destinataire age et l'URI PostgreSQL sont des paramètres propres au pipeline de sauvegarde.

Ne configure pas les identifiants IA dans GitHub Actions, ni les identifiants de sauvegarde dans les secrets Edge Functions. Les deux comptes et buckets doivent être distincts. Les deux intégrations restent désactivées tant que les identifiants propres à chaque compte n'ont pas été ajoutés et testés. Aucun secret ne doit être commité.
