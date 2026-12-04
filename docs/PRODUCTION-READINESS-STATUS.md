# CASH ZONE — état de préparation production

Dernière mise à jour : 3 décembre 2026

Ce document sépare les vérifications réellement effectuées des intégrations qui restent à confirmer. Un build réussi ou une page publiée ne prouve pas que les services distants sont opérationnels.

## État vérifié dans le dépôt

- Dépôt de référence : `lekmask/Cash-zone`, branche `main`.
- Cible Supabase déclarée par le dépôt : `gsybqmxspsuvtypmhtwr`. Cette identité déclarée ne prouve pas, à elle seule, que toutes les variables de production pointent vers ce projet.
- Publication de secours : GitHub Pages, https://lekmask.github.io/Cash-zone/.
- Cible Cloudflare Worker documentée : https://cash-zone.krs93bangbang.workers.dev ; recette et bascule du domaine à valider.
- Les derniers contrôles GitHub Actions consultés pour la branche principale ont terminé avec succès : build, contrôles UX/navigation, vérifications de configuration et préparation/publication Pages.
- Ces contrôles CI ne valident pas une connexion réelle à Supabase, l'exécution des Edge Functions, les tâches autonomes ni les transferts Blomp.

## Historique des migrations : point de blocage

Le snapshot local `supabase/migrations/remote-history.json` consulté le 2 décembre 2026 contient 26 versions. Le dépôt contient maintenant 34 fichiers SQL de migration. Les huit fichiers ci-dessous ne figurent pas dans ce snapshot :

1. `20261202234000_owner_agent_atomic_task_leases.sql`
2. `20261202234500_add_foreign_key_indexes.sql`
3. `20261202235000_owner_architecture_inspector.sql`
4. `20261203030000_memory_cloud_storage.sql`
5. `20261203032600_031_cash_zone_mail.sql`
6. `20261203040000_owner_agent_runtime_settings.sql`
7. `20261203050000_ai_agent_governance.sql`
8. `20261203070000_ai_memory_blomp.sql`

**Interprétation :** il s'agit d'un écart entre le snapshot du dépôt et les fichiers actuels. Cela ne démontre ni que ces migrations sont absentes de la base distante, ni qu'elles y sont appliquées. La base réelle n'a pas été comparée en lecture seule lors de cette vérification.

Un contrôle Supabase Preview a précédemment échoué avec `Remote migration versions not found in local migrations directory.`. Ne pas contourner cette erreur en supprimant des historiques ou en marquant manuellement des migrations comme appliquées.

## Mémoire Blomp

L'intégration Blomp est présente dans le code, avec les secrets attendus côté serveur :

- `AI_BLOMP_ACCESS_KEY_ID`
- `AI_BLOMP_SECRET_ACCESS_KEY`
- `AI_BLOMP_BUCKET`

Ces trois secrets sont réservés au compte Blomp IA et doivent être ajoutés directement dans Supabase Edge Functions → Secrets. Les fonctions `ai-memory` et `memory-cloud` sont présentes dans le dépôt, mais absentes de la liste des Edge Functions déployées lors du contrôle du 4 décembre 2026. Elles ne sont donc pas encore opérationnelles.

Les écritures mémoire et les uploads cloud doivent rester désactivés tant que les secrets ne sont pas confirmés dans l'environnement Supabase, que les quotas ne sont pas contrôlés et qu'un test d'écriture puis de restauration n'a pas réussi. Ne jamais placer ces secrets dans le frontend, le dépôt ou une conversation.

La présence du code et des variables attendues ne constitue pas une preuve de transfert ou de restauration réussie. Le contenu mémoire doit rester privé par défaut ; tout partage doit nécessiter l'approbation OWNER prévue par l'application.

## Procédure obligatoire avant une release backend

1. Confirmer le projet Supabase réellement utilisé par chaque environnement (production et éventuel preview/staging) à partir des tableaux de bord et de la configuration de déploiement.
2. Effectuer une comparaison strictement en lecture seule des historiques distants et locaux, puis expliquer chaque version divergente.
3. Produire une sauvegarde restaurable et vérifier la procédure de restauration.
4. Relire les migrations SQL et leurs effets sur les données, les politiques RLS, les fonctions et les index.
5. Exécuter les migrations sur une base de test représentative et valider les Edge Functions.
6. Vérifier les secrets serveur et les permissions OWNER/MFA sans les exposer.
7. Tester réellement une écriture Blomp, la lecture, la suppression contrôlée et la restauration d'un objet de test.
8. Obtenir l'approbation OWNER avant toute écriture ou migration sur la production.

## Ce qui ne doit pas être fait

- Ne pas lancer `npm run supabase:push` ou `npm run supabase:deploy` tant que les écarts d'historique ne sont pas réconciliés.
- Ne pas exécuter `supabase/setup.sql` sur une base CASH ZONE existante.
- Ne pas fusionner automatiquement une base Preview dans la production : déterminer d'abord si Preview est un environnement de recette.
- Ne pas copier aveuglément `auth.users`, les rôles, les portefeuilles ou les soldes.
- Ne pas activer les agents, les écritures mémoire ou les fournisseurs IA payants sur la seule base d'un build frontend réussi.

## Portée de cette mise à jour

Cette note améliore la traçabilité et empêche de confondre publication du frontend et disponibilité réelle du backend. Elle ne modifie aucune base Supabase, aucun secret, aucun compte, aucun objet Blomp et aucun réglage de production.


### Cloisonnement Blomp (décembre 2026)

Le stockage IA utilise les secrets Edge Functions `AI_BLOMP_ACCESS_KEY_ID`, `AI_BLOMP_SECRET_ACCESS_KEY` et `AI_BLOMP_BUCKET`. Les sauvegardes PostgreSQL utilisent des secrets GitHub Actions distincts `BLOMP_BACKUP_ACCESS_KEY_ID`, `BLOMP_BACKUP_SECRET_ACCESS_KEY` et la variable `BLOMP_BACKUP_BUCKET`. Ne jamais réutiliser les clés entre comptes.
