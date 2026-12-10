# CASH ZONE — état réel, blocages et plan d'exécution

Date du relevé : 10 décembre 2026.  
Périmètre : lecture seule de Supabase distant, lecture du dépôt GitHub et inventaire Cloudflare.  
Branche de travail : `integration/cash-zone-finalisation`.  
Aucune migration distante, modification de données, activation d'agent, modification de secret, fusion ou publication n'a été effectuée.

## 1. Résumé exécutif

CASH ZONE possède déjà des composants de backend et des fonctions déployées, mais plusieurs systèmes restent configurés sans être opérationnels de bout en bout. Le blocage principal mesuré est l'orchestration : la mission centrale est encore REQUESTED, ses deux messages restent QUEUED, et les deux agents obligatoires du worker ne sont pas ACTIVE dans le registre. Aucun déclencheur Cron Cloudflare n'est présent sur les Workers inspectés.

La base de prédiction est installée mais vide. La mémoire Blomp est également vide côté index Supabase. Il ne faut donc annoncer ni historique prédictif, ni calibration, ni synchronisation mémoire effective.

## 2. Contremaître, file et agents

### Données observées dans Supabase

- Mission `f76b445e-53e9-46dc-b3f0-492ef7f3a98d` : `REQUESTED`, tentative 0/3, aucun worker, aucun bail, aucune date de démarrage, aucun code d'erreur.
- Deux messages liés à cette mission : tous deux `QUEUED`, sans `processed_at` et sans code d'erreur. Ils datent du 4 décembre 2026.
- Registre : 57 entrées, dont 4 `ACTIVE`, 50 `CONFIGURED`, 3 `PLANNED`.
- `automation` est `PLANNED`; `owner-control-agent` est `CONFIGURED`. Le worker exige que les deux soient `enabled=true` et `runtime_status='ACTIVE'` avant inspection et réservation.
- Les quatre entrées déclarées ACTIVE dans le registre sont `ci-runner`, `pr-reviewer`, `release-validator` et `security-sentinel`. Leur présence dans le registre ne prouve pas qu'un processus travaille actuellement. Cette divergence doit être revue par OWNER avant toute activation supplémentaire.

### Code et déploiement

- La fonction Supabase `owner-agent-worker` est déployée ACTIVE (version 7).
- `owner-control-agent` est déployée ACTIVE (version 26).
- `owner-agent-scheduler` n'apparaît pas dans l'inventaire des Edge Functions déployées.
- L'inventaire Cloudflare ne contient que les Workers `cash-zone` et `spring-forest-a369`.
- Les schedules Cron des deux Workers sont vides.
- La version déployée du worker (`owner-agent-worker` v7) n'est pas alignée sur le code de la branche. La version distante utilise `hasAal2`, n'inclut pas les contrôles de statut `automation` et `owner-control-agent`, ne renouvelle pas le bail avec `owner_agent_heartbeat_task`, et appelle l'inspecteur avant son contrôle de permission Automation. Le code de la branche ajoute ces contrôles et les exécute avant inspection/réservation.
- Les Edge Functions `owner-agent-command`, `owner-agent-runtime` et `owner-agent-scheduler` existent dans la branche, mais ne sont pas présentes dans l'inventaire des fonctions déployées. La source de `owner-agent-command` contient le pont `bridge_messages` qui traite les messages `TASK/MESSAGE` en attente ; ce point d'entrée absent du déploiement explique pourquoi le circuit de messages ne peut pas être considéré comme raccordé. Le worker déployé ne lit pas directement `owner_agent_messages`.
- Le code source du scheduler exige un mandat signé, les deux flags serveur d'activation, un fournisseur IA explicitement sans dépense, les permissions et les deux statuts ACTIVE. Il échoue volontairement en mode fermé si un contrôle manque.

**Diagnostic :** la file n'est pas bloquée par une simple erreur isolée de message. Il existe une dérive de parité entre code local et code déployé, et le scheduler n'est pas raccordé à un déclencheur Cloudflare. La version distante du worker ne contient pas encore tous les garde-fous présents sur la branche. Ne pas déployer cette correction en production sans les gates OWNER, mais traiter cette dérive comme un P0 de préparation et de validation isolée. Ne pas modifier le statut des tâches ni activer les agents en production pour faire disparaître artificiellement les messages en attente.

## 3. Base de prédiction et données de référence

- La table `prediction_runs` existe et contient 0 ligne.
- `prediction_agent_usage` contient 0 ligne.
- Le registre TinyFish ne contient aucun dataset.
- La fonction `prediction-agent` est déployée ACTIVE (version 20).
- Le code actuel traite la météo via Open-Meteo et enregistre `source_data`, `prediction_text` et `citations`.
- Le domaine Sport retourne explicitement `503 SPORT_DATA_SOURCE_NOT_CONNECTED` tant qu'une source officielle ou licenciée n'est pas raccordée.
- Aucun `actual_outcome` n'est enregistré ; aucune mesure de précision n'est donc calculable.

### Travail préparé

Les fonctions pures `prediction-evaluation.ts` et `prediction-evaluation.test.ts` ont été ajoutées. Elles calculent, sur des dates réellement rapprochées, les erreurs absolues moyennes des températures minimales/maximales et le score de Brier des probabilités de précipitation. Elles ne récupèrent aucune donnée et n'écrivent rien. Les tests ont été ajoutés au workflow qualité.

Ces métriques ne seront significatives qu'après collecte de prévisions datées et d'observations réelles indépendantes. Ne pas créer de fausses lignes d'entraînement, ne pas remplir artificiellement la base et ne pas afficher de taux de réussite avant évaluation suffisante.

## 4. Mémoire Blomp et multi-stockage

Relevé des tables de métadonnées Supabase :
- comptes de stockage : 0 ;
- objets : 0 ;
- routes : 0 ;
- enregistrements mémoire IA : 0 ;
- journaux de comptes : 0 ;
- réglages mémoire : aucune ligne.

Les fonctions `blomp-account-manager` (v2), `memory-cloud` (v2) et `ai-memory` (v3) sont déployées ACTIVE. Cela prouve leur présence comme fonctions, pas qu'un compte Blomp est configuré, que les secrets existent, ni qu'un upload/restauration a réussi. Le contenu réel de Blomp n'a pas été inventorié dans cette opération.

### Durcissement préparé sur la branche

La migration multi-protocole a été renforcée pour :
- garder Blomp S3 comme fournisseur existant ;
- autoriser uniquement les identifiants fournisseur `blomp_s3`, `sftp` et `ftps` ;
- exiger une empreinte de clé hôte SHA-256 pour SFTP ;
- refuser FTP non chiffré ;
- imposer des ports et chemins distants contrôlés ;
- lier chaque objet et chaque entrée d'audit au compte de stockage du même fournisseur par clés étrangères composites ;
- distinguer l'unicité des objets par compte, tout en préservant les anciennes références Blomp sans compte ;
- conserver les secrets dans Vault (aucune colonne de mot de passe/clé privée ajoutée) et les tables de métadonnées accessibles uniquement au service côté serveur.

Les tests pgTAP couvrent maintenant 15 assertions structurelles. Ils n'ont pas encore été exécutés.

## 5. Sécurité et santé Supabase

Dernier relevé des Advisors obtenu en lecture seule :
- Sécurité : 27 tables RLS sans policy (niveau INFO), 35 fonctions SECURITY DEFINER exécutables par authenticated (WARN), protection contre les mots de passe compromis désactivée (WARN).
- Performance : 13 clés étrangères sans index (INFO), 50 tables sans clé primaire (INFO), 20 index inutilisés (INFO), 17 tables avec plusieurs policies permissives (WARN).
- Health : aucun finding renvoyé.

Les tables RLS sans policy peuvent être volontairement protégées par absence de grants client ; ce finding ne prouve pas à lui seul une exposition. Les fonctions SECURITY DEFINER et les policies permissives nécessitent une revue fonction par fonction. Aucun changement de privilège n'a été effectué.

Références de remédiation Supabase :
- RLS : https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy
- SECURITY DEFINER : https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable
- Policies permissives : https://supabase.com/docs/guides/database/database-linter?lint=0006_multiple_permissive_policies
- Mots de passe compromis : https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

## 6. Migrations et intégration continue

- L'historique Supabase distant contient 62 versions.
- Le snapshot de parité du dépôt documente 13 migrations locales en attente avant l'ajout multi-protocole. La nouvelle migration porte le total à 14 fichiers SQL en attente de revue/replay isolé.
- `20261204170000_owner_rpc_require_aal2.sql` reste notamment absent de l'historique distant observé.
- Le workflow `.github/workflows/supabase-local-replay.yml` rejoue les migrations et tests pgTAP sur une pile Supabase jetable.
- Le workflow Qualité #5383 a été créé pour le dernier commit de cette préparation et était encore en file d'attente au dernier contrôle ; aucune conclusion verte n'est disponible. Aucun replay SQL complet récent n'est visible. Le snapshot de migration indique qu'un replay antérieur a été annulé pendant le démarrage de la pile, avant le replay SQL et pgTAP.

**Limite importante :** le fichier `20261210010000_memory_cloud_multi_protocol_metadata.sql` a été ajouté via l'API GitHub, pas créé avec `supabase migration new`. Il reste provisoire et doit être régénéré/normalisé avec la CLI dans un environnement local avant toute fusion. Aucun replay local n'a été exécuté dans cette session. Ne pas déclarer la migration validée.

## 7. Plan de résolution ordonné

### P0 — Stabiliser l'orchestration sans activer la production
1. Créer une base locale jetable et rejouer les migrations en séquence ; résoudre les migrations manquantes ou divergentes avant toute nouvelle migration.
2. Exécuter tous les tests pgTAP, tests Deno et contrôles Node de la qualité ; conserver logs et SHA des commits.
3. Comparer intégralement les sources déployées et celles de la branche pour `owner-agent-worker`, `owner-control-agent`, l'inspecteur et les fonctions de commande/runtime ; vérifier l'ordre exact des gates AAL2, permission, statut, inspection, claim et heartbeat.
4. Reproduire le chemin worker manuellement en test avec un agent fictif/inactif, puis tester séparément chaque refus : registre absent, statut non ACTIVE, permission manquante, AAL2 absent, inspecteur indisponible, bail expiré, doublon de requête.
4. Revoir avec OWNER les quatre entrées ACTIVE du registre. Ne pas changer leur statut distant sans mandat explicite.
5. Implémenter et tester le scheduler Cloudflare dans un environnement isolé ; vérifier signature, anti-rejeu, quota gratuit, absence de cron production et arrêt d'urgence. Aucun Cron ne doit être ajouté en production maintenant.

### P1 — Rendre la mémoire vérifiable
1. Faire l'inventaire des secrets par présence/absence uniquement, sans révéler leur valeur.
2. Faire configurer un compte Blomp par OWNER, puis un test synthétique chiffré upload → readback → checksum → restore, avec audit.
3. Ne créer aucune route primaire avant preuve de restauration et activation explicite des écritures.
4. Tester SFTP/FTPS sur un serveur de test isolé, avec vérification de clé SSH/certificat TLS, permissions minimales, isolation owner, limites, reprise et tombstones.
5. Brancher les adaptateurs réels seulement après validation runtime et tests de compatibilité Deno ; l'interface d'adaptateur seule n'est pas un transport.

### P1 — Constituer une base de prédiction mesurable
1. Enregistrer des prévisions météo avec date, lieu, source, horizon et données brutes.
2. Récupérer ultérieurement des observations historiques/constatées depuis une source de référence compatible avec le budget zéro euro.
3. Écrire `actual_outcome` uniquement après observation réelle et lier l'évaluation à l'identifiant de la prévision.
4. Calculer MAE et Brier par horizon, zone et saison ; afficher les tailles d'échantillon et les intervalles d'incertitude.
5. Garder les prédictions sportives désactivées tant qu'une source officielle/licenciée et ses conditions d'utilisation ne sont pas validées.

### P2 — Produit et recette
1. Vérifier les parcours Auth, profil et provisionnement des trois portefeuilles sur base isolée.
2. Finaliser les tests Offerwall/AYET en mode callback simulé, idempotence et chargeback, sans mouvement financier réel.
3. Vérifier le verrou de publication, la validation AAL2 et l'appairage des deux téléphones.
4. Effectuer les recettes iPhone SE et iPhone 13 séparément avec preuves MOB horodatées.
5. N'envisager la préproduction qu'après revue OWNER et checklist de rollback ; production reste gelée.

## 8. État de livraison

- Préparé sur branche : contrat stockage, tests contrat, migration provisoire, tests pgTAP, helper d'évaluation météo et tests.
- Observé à distance : file bloquée par garde-fous, registre agents, fonctions déployées, Cron absent, bases mémoire/prédiction vides, findings Advisors.
- Non exécuté : replay SQL complet, tests Deno/pgTAP, compilation, validation physique des deux iPhone.
- Non autorisé/non réalisé : écriture Supabase distante, activation agents, configuration secrets, création de Cron, déploiement, merge, changement de `main`, transactions ou écritures mémoire.

Cette fiche est un relevé de preuves à l'instant de l'audit, pas une déclaration de mise en service.

### Résultat CI observé après ce relevé

- Workflow Qualité #5383 sur le commit `a2f869c52847c86e6627f432362601f6a9711156` : **échec** à l'étape `test:owner-runtime`. Les contrôles précédents ont réussi, dont les tests gratuits IA, le contrôle du scheduler signé, les catégories de tâches, le registre spécialistes, la politique prédiction et l'ordre des permissions du worker.
- Cause précise : `scripts/owner-runtime-policy-check.mjs` attendait encore un ancien Cron `*/5` dans le fichier Wrangler, alors que le Cron a été retiré intentionnellement. Le contrôle a été corrigé sur la branche pour vérifier l'absence de Cron et la présence du commentaire de gate OWNER.
- Le test de correction n'a pas encore de run GitHub associé visible ; il ne faut donc pas le considérer comme passé.
- Workflow de replay Supabase jetable #111 : `npm ci`, vérification du mapping des migrations et version CLI ont réussi. Le démarrage de la pile locale était encore en cours au dernier relevé ; le replay SQL et pgTAP n'avaient pas commencé.

## 9. Portefeuilles — second blocage métier P0

Relevé Supabase agrégé, sans exposer d'identifiant ni de solde :
- 2 profils : 1 OWNER possède exactement les trois portefeuilles `FREE`, `POKER`, `REWARD` ; 1 USER ne possède aucun portefeuille.
- Les deux profils et comptes Auth ont été créés le même jour (1er et 2 décembre 2026).
- Le trigger `auth.users.on_auth_user_created` pointe actuellement vers `public.handle_new_user`. Sa définition distante actuelle crée le profil puis les trois portefeuilles à zéro avec `ON CONFLICT DO NOTHING`.
- La migration de réparation historique `017_repair_existing_accounts` insérait également les portefeuilles manquants à son exécution, mais elle ne constitue pas un mécanisme de réparation continu pour un profil créé ultérieurement ou inséré hors du trigger.
- Cause exacte de l'absence sur ce profil : non établie. La requête de logs Supabase a échoué côté service de logs ; aucune cause n'est inventée.
- La RPC distante `convert_free_to_poker` vérifie déjà que le portefeuille POKER existe avant la première mise à jour ; `owner_adjust_wallet` refuse également un portefeuille absent. Le risque de débit sans portefeuille crédité est donc protégé par les définitions observées.

### Correction préparée

Le test pgTAP `supabase/tests/owner_rpc_aal2.sql` passe de 22 à 24 assertions et vérifie maintenant qu'un nouvel utilisateur Auth reçoit exactement les trois portefeuilles à solde zéro. Le test s'exécute dans la base locale jetable uniquement.

### Réparation existante — interdite à ce stade

Ne pas créer automatiquement les trois lignes pour le profil existant. Préparer d'abord une prévisualisation OWNER AAL2, puis un parcours de réparation idempotent et audité, qui n'insère que les types manquants à zéro, exclut les comptes protégés, ne modifie aucun solde ni transaction et exige un motif. Cette opération attend une autorisation OWNER explicite et un replay isolé réussi.

### Résultat complet du replay #111

Le replay SQL de la pile Supabase jetable a terminé avec succès : toutes les migrations locales, y compris la migration multi-protocole, ont été appliquées à la base jetable. Le job a ensuite exécuté 225 assertions pgTAP ; 2 tests existants ont échoué :
1. `memory_cloud_storage.sql` test 9 attendait encore une contrainte UNIQUE classique, remplacée intentionnellement par deux index uniques partiels qui distinguent les objets liés à un compte et les anciennes lignes Blomp sans compte.
2. `p0_owner_security_regressions.sql` test 3 attendait `auth.role()`, alors que la RPC de commission utilise le rôle vérifié depuis `auth.jwt()`.

Corrections préparées sur la branche :
- `memory_cloud_storage.sql` vérifie maintenant les deux index uniques par compte.
- `p0_owner_security_regressions.sql` vérifie le rôle issu du JWT, cohérent avec le contrat testé dans `owner_rpc_aal2.sql`.

Ces corrections ne sont pas encore rejouées ; les deux tests ne sont donc pas déclarés verts. Le replay a bien validé la syntaxe/application de la migration, mais pas la suite pgTAP entière.

Le test d'inscription `owner_rpc_aal2.sql` a aussi été étendu à 24 assertions pour vérifier les trois portefeuilles à zéro lors d'une nouvelle inscription ; cette version étendue n'a pas encore été exécutée.

### Résultat qualité #5396 et correction suivante

Le contrôle qualité a dépassé les tests Node, le test de politique du worker, le contrôle du scheduler dormant et le type-check des Edge Functions. Il a ensuite échoué pendant le type-check des tests Deno : le faux adaptateur de `storage-adapter.test.ts` déclarait `getEncryptedObject()` et `listObjects()` sans les paramètres exigés par l'interface, alors que les tests les appelaient avec des arguments.

Correction préparée dans `storage-adapter.test.ts` : les signatures du faux adaptateur acceptent maintenant `_key`, `_prefix` et le curseur optionnel. Cette correction n'a pas encore de run CI vert associé. Les tests Deno du helper de prédiction n'ont pas été exécutés dans ce run, car l'erreur de type a arrêté la commande avant leur exécution.


## 10. Addendum de validation — 10 décembre 2026, après les contrôles #5399 et #123

Ce bloc actualise les statuts CI et replay SQL des sections précédentes. Les observations Supabase de production et les blocages d'orchestration décrits plus haut restent inchangés tant qu'un nouvel audit distant ne les contredit pas.

### Validation du commit courant

- Commit contrôlé : `7657c50e9586b95cd16893c019083857a5817550` (`test: tolerate floating point rounding in weather Brier score`).
- Workflow Qualité #5399 : **SUCCESS**. Les étapes rapportées incluent Deno, type-check OWNER Edge Functions, tests OWNER AAL2/Telegram, memory scope, partner callbacks, baseline Supabase CLI/migrations, manifest, audit npm, build, navigation dashboard et garde-fous UX/accessibilité.
- Replay SQL jetable #123 : **SUCCESS** sur le même commit. Le démarrage de la pile, le replay de toutes les migrations, les assertions pgTAP de sécurité/schéma, la vérification de l'historique local et le nettoyage de la pile sont tous terminés avec succès.
- Replay SQL #122 : **SUCCESS** sur le commit précédent `54fd9b7165113e08dbad599fb40653ba195b59db`. Le résultat #123 est la validation de référence la plus récente.
- Le test de tolérance flottante du score de Brier a été corrigé pour comparer avec une tolérance numérique `1e-12`; le contrôle Deno du commit #5399 est réussi.
- Comparaison GitHub au moment de l'addendum : `integration/cash-zone-finalisation` est à 157 commits devant `main`, 0 derrière. Aucun merge n'a été effectué.

Liens de preuve :
- Qualité #5399 : https://github.com/lekmask/Cash-zone/actions/runs/48436998068
- Replay SQL #123 : https://github.com/lekmask/Cash-zone/actions/runs/48436997978
- Commit validé : https://github.com/lekmask/Cash-zone/commit/7657c50e9586b95cd16893c019083857a5817550
- Comparaison de branche : https://github.com/lekmask/Cash-zone/compare/main...integration/cash-zone-finalisation

### Ce que ces validations prouvent — et ne prouvent pas

Elles prouvent que le contrôle qualité automatisé et le replay complet des migrations/tests de base sur une pile locale jetable réussissent pour le commit indiqué. Elles ne prouvent pas que les Edge Functions divergentes sont déployées, que la file OWNER est traitée, que le scheduler est actif, qu'un compte Blomp/SFTP/FTPS est configuré, que les wallets du profil existant sont réparés, ni que les parcours iPhone SE/iPhone 13 sont validés.

### Blocages toujours ouverts

1. **P0 orchestration** : la mission `f76b445e-53e9-46dc-b3f0-492ef7f3a98d` était encore REQUESTED et ses deux messages QUEUED au dernier relevé Supabase du 10 décembre. Le worker distant v7 diverge du code de branche ; le scheduler et les fonctions command/runtime ne figurent pas dans l'inventaire de déploiement. Refaire un relevé avant toute nouvelle conclusion.
2. **P0 portefeuille utilisateur** : un profil USER observé ne possède aucun portefeuille. La cause n'est pas établie. Aucun portefeuille n'a été créé et aucun solde/transaction n'a été modifié.
3. **Mémoire multi-stockage** : aucun compte, objet, route ou enregistrement mémoire n'était présent dans l'index Supabase au relevé. Aucun test réel Blomp/SFTP/FTPS upload → readback → checksum → restore n'a été exécuté.
4. **Migration** : le replay confirme son application et les assertions locales sur la branche ; la migration reste soumise à revue et normalisation du processus de création avant fusion.
5. **Recette produit** : aucune preuve de validation physique récente sur iPhone SE ou iPhone 13 n'est disponible.

### Garde-fous inchangés

Aucune écriture Supabase distante, migration de production, activation d'agent, création de Cron, configuration de secret, opération financière, déploiement, fusion ou modification de `main` n'a été effectuée. La branche d'intégration reste non publiée. Toute activation ou opération sensible continue d'exiger une autorisation OWNER explicite.


## 11. Contrôle de suivi en lecture seule — 10 décembre 2026

Contrôle complémentaire effectué après les validations CI #5399 et replay SQL #123. Les observations suivantes ont été relues directement sur le projet Supabase `cash-zone` (projet actif, région eu-west-3) :

- La mission `f76b445e-53e9-46dc-b3f0-492ef7f3a98d` est toujours `REQUESTED`, tentative 0/3, sans verrou, expiration de bail, date de démarrage ni code d'erreur.
- Les deux messages associés sont toujours `QUEUED`, sans traitement ni code d'erreur.
- Le registre reste à 57 entrées : 4 `ACTIVE`, 50 `CONFIGURED`, 3 `PLANNED`.
- Les deux gates sont toujours non activées dans le registre : `automation` est `PLANNED` et `owner-control-agent` est `CONFIGURED` (les deux lignes ont `enabled=true`, ce qui ne remplace pas le statut runtime ACTIVE).
- Les tables d'index mémoire restent vides : 0 compte, 0 objet, 0 route et 0 enregistrement mémoire.
- L'inventaire des Edge Functions compte 16 fonctions actives. `owner-agent-worker` est toujours v7 ; `owner-agent-scheduler`, `owner-agent-command` et `owner-agent-runtime` ne figurent toujours pas dans cet inventaire. `owner-architecture-config` apparaît maintenant en v1.
- Le code de la branche pour `owner-agent-worker` contrôle les statuts des deux gates et leurs permissions avant l'inspection, puis renouvelle le bail avant l'appel agent. Le code distant v7 ne contient pas cette même séquence de garde-fous. Aucun déploiement n'a été tenté.
- Les logs Edge consultés sur la fenêtre par défaut des dernières 24 heures ne montrent aucun HTTP 503. Cette absence récente ne démontre pas que les 503 historiques sont résolus ; elle ne remplace pas une reproduction contrôlée.
- Un appel GET 404 à `/functions/v1/offerwall-rewards` est apparu dans l'échantillon de logs. Il n'est pas attribué à un utilisateur ni traité comme incident applicatif sans corrélation supplémentaire.

### Décision opérationnelle

Les validations de code locales sont vertes, mais le blocage P0 d'orchestration demeure. Le worker ne doit pas être activé pour « vider » la file : les deux agents requis ne sont pas actifs, et aucune approbation OWNER de mise en service n'a été donnée. La suite sûre est de préparer un test d'intégration isolé qui simule les gates fermées, les refus de permissions, l'inspection, la perte de bail et l'idempotence, puis de faire une revue OWNER avant tout changement de statut ou déploiement.

Aucune écriture distante, aucun changement de statut d'agent/tâche/message, aucune configuration de secret, aucun Cron, aucune opération financière, aucun déploiement ni merge n'a été effectué pendant ce contrôle.


## 12. Validation complémentaire du commit de référence — 10 décembre 2026

Le commit `ed2109612db4ff608a7d7d7835ba27d678aaa5b2` a ensuite reçu les résultats suivants :

- Workflow Qualité #5402 : **SUCCESS**.
- Replay SQL jetable #126 : **SUCCESS**. Les étapes observées sont terminées : démarrage de la pile locale jetable, replay des migrations, assertions SQL/pgTAP, vérification de l'historique et nettoyage de l'environnement.
- Ces deux exécutions sont associées au commit `ed21096...`, et non au commit documentaire ultérieur `3d34507...`.
- Après le commit documentaire `3d34507eb2bfc5528fa8dd926d682759fcff17f7`, la comparaison actuelle de la branche donne **161 commits ahead, 0 behind** par rapport à `main`. Aucun merge n'a été effectué.
- Le commit `3d34507...` documente les limites réellement observées du multi-stockage : Blomp S3 possède un chemin de code avec AES-256-GCM et tests cryptographiques ; le contrat SFTP et son faux adaptateur ne constituent pas un transport SFTP réel ; aucun adaptateur FTPS réel n'a été confirmé.

Liens de preuve :
- Qualité #5402 : https://github.com/lekmask/Cash-zone/actions/runs/48438607224
- Replay SQL #126 : https://github.com/lekmask/Cash-zone/actions/runs/48438607223
- Commit testé : https://github.com/lekmask/Cash-zone/commit/ed2109612db4ff608a7d7d7835ba27d678aaa5b2
- Addendum stockage : https://github.com/lekmask/Cash-zone/commit/3d34507eb2bfc5528fa8dd926d682759fcff17f7

Ces résultats valident le code et les migrations du commit indiqué sur CI et base jetable. Ils ne valident ni la divergence du runtime Supabase distant, ni l'activation du Contremaître/scheduler, ni un transfert/restauration chez un fournisseur réel, ni les recettes iPhone. La décision reste **BLOCKED — preparation only**.
