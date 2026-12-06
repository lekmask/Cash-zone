# Audit du centre mémoire séparé — Supabase central-blump — 2026-12-06

## Périmètre

Projet Supabase séparé : `central-blump` / `mudinaanjnmzsnqeqfvo`, région `eu-west-3`. Audit de catalogue, migrations, grants, compteurs de lignes et advisors uniquement. Aucun secret ni contenu de mémoire lu; aucune écriture.

## État observé

- 9 migrations appliquées, dernière version `20261205170448` (`central_blomp_vault_storage`).
- 17 tables applicatives : 15 dans `blump_private`, 2 tables de conversation dans `public`.
- 7 agents enregistrés.
- 0 appartenance OWNER.
- 0 compte de stockage configuré.
- 0 route de stockage.
- 0 objet fichier.
- 0 transfert.
- 0 tâche.
- 0 approbation OWNER.

## Cloisonnement

Le schéma `blump_private` est inaccessible aux rôles `anon` et `authenticated` au niveau USAGE; `service_role` a USAGE. Les tables privées ont RLS activé et aucune policy, ce qui correspond à une surface fermée côté Data API. Les advisors signalent 15 tables RLS sans policy (INFO), ainsi que 5 fonctions SECURITY DEFINER du schéma public exécutables par `authenticated`; aucune n'est exécutable par `anon`. Les cinq fonctions fixent `search_path = ''`.

Cette configuration réduit l'accès direct aux données privées, mais les fonctions RPC publiques doivent être examinées individuellement pour confirmer les contrôles d'identité OWNER, la portée des conversations, l'exposition des prompts d'agents et les limites de contenu.

## Conclusion Blomp / Memory Cloud

Le projet central séparé est bien présent, avec une architecture privée et 7 agents préconfigurés, mais il n'est pas encore opérationnel comme coffre mémoire : aucun compte Blomp, route, objet ou transfert n'est enregistré. Aucun round-trip réel n'est prouvé. Les métadonnées de colonnes incluent un identifiant de secret Vault, un horodatage de vérification et un horodatage round-trip; ces valeurs n'ont pas été lues, et aucun secret n'a été consulté.

La décision protocolaire reste à prendre côté OWNER : Blomp natif S3/Swift, ou une passerelle SFTPGo distincte pour conserver l'accès FTP/SFTP demandé. Le fournisseur Blomp n'est pas remplacé.

## Statut

- Audit catalogue/grants : TERMINÉ en lecture seule.
- Provisionnement compte Blomp : NON CONFIGURÉ.
- Route de stockage : ABSENTE.
- Transfert / round-trip : NON TESTÉ.
- Test de restauration : NON TESTÉ.
- Données et secrets : NON MODIFIÉS / NON LUS.
