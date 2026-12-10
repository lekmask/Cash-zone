# CASH ZONE — Mémoire persistante du projet

> Document de reprise pour l'OWNER, le contremaître et les agents autorisés.
> Dernière vérification : 5 décembre 2026.
> Source de vérité du code : dépôt GitHub `lekmask/Cash-zone`, branche `main`.
> Projet Supabase : `gsybqmxspsuvtypmhtwr` (région `eu-west-3`).

## Règles de travail impératives

1. Ne jamais prétendre qu'un test, une modification, une publication ou une restauration a réussi sans preuve vérifiable.
2. Préserver les données de production. Pas de suppression, réinitialisation, migration destructive, modification de solde, retrait réel ou activation de jeu/paiement réel pendant les tests.
3. Ne jamais exposer de mot de passe, jeton Telegram, clé API, clé `service_role`, identifiant secret Blomp ou secret de chiffrement dans Git, le navigateur, les journaux ou les prompts.
4. Les opérations sensibles OWNER exigent une session authentifiée et MFA AAL2. Ne pas contourner ces contrôles.
5. Les changements de code passent par une branche, tests CI, revue et PR. Ne pas pousser directement sur `main` pour contourner les contrôles.
6. Blomp est le fournisseur choisi par l'OWNER pour les fichiers mémoire. Ne pas le remplacer par MEGA ou un autre fournisseur sans accord explicite.
7. Supabase conserve les comptes, métadonnées, index, permissions, journaux et audits. Les fichiers mémoire IA doivent être chiffrés dans Blomp lorsque le stockage est configuré et validé.
8. Ne pas confondre la mémoire documentaire versionnée ici, le journal d'événements Supabase et le fichier mémoire chiffré Blomp : ce sont trois couches distinctes.

## État vérifié

### Code et publication

- Dépôt : `https://github.com/lekmask/Cash-zone`.
- Accès Telegram retenus : `@Agent_cashbot` et `@Czfr65bot`, deux portes d’entrée vers la même Mini App CASH ZONE ; aucun bot n’est désigné principal. Le bot historique `@Czfr65bot` reste le défaut de compatibilité des anciens liens.
- Publication de secours : `https://lekmask.github.io/Cash-zone/`.
- Cible Cloudflare Worker documentée : `https://cash-zone.krs93bangbang.workers.dev`, recette et bascule du domaine à valider.
- Le README de la branche principale indique que Telegram Mini App est l'accès actuellement pris en charge ; site autonome et apps iOS/Android ne sont pas déclarés comme accès de production.
- Les workflows GitHub précédemment vérifiés ont réussi pour build, smoke tests, publication Pages et vérification des assets. Cela ne prouve pas les parcours réels sur appareils ni toutes les intégrations.
- Ne pas déclarer Vercel, Cloudflare, iPhone SE, iPhone 13 ou BotFather entièrement validés sans preuve de test correspondante.

### Supabase

- Projet identifié : `gsybqmxspsuvtypmhtwr`, état précédemment vérifié `ACTIVE_HEALTHY`.
- Les tables `ai_memory_records` et `ai_memory_audit` existent.
- La fonction Edge `ai-memory` est active ; elle exige une session OWNER et MFA AAL2, et contrôle les permissions agent.
- Le worker `owner-agent-worker` tente de relire le contexte mémoire via `ai-memory` avant son traitement ; en cas d'indisponibilité mémoire, il peut continuer sans contexte.
- Un événement OWNER de demande de mémoire projet a été inscrit et relu dans `public.admin_logs` : `257043a2-a84b-4694-a085-557277ef8efa` (`CASH_ZONE_PROJECT_MEMORY_REQUEST`, 2026-12-05).
- Tables Blomp présentes : `memory_storage_accounts`, `memory_storage_routes`, `memory_storage_settings`, `memory_storage_accounts_audit`.
- État constaté lors du contrôle : 0 compte Blomp, 0 route, 0 réglage mémoire.
- Les politiques d'écriture mémoire restent verrouillées jusqu'à configuration du stockage et validation du test aller-retour/restauration.
- La fonction `blomp-account-manager` est active et expose la gestion des comptes, routes, six namespaces, test aller-retour et réglages d'écriture, avec contrôle OWNER + AAL2.
- Le protocole implémenté est S3-compatible. Il ne faut pas le présenter comme FTP/SFTP : ce besoin reste distinct et non démontré.
- Le schéma de production a déjà un historique de migrations réconcilié lors des audits antérieurs ; ne pas exécuter `setup.sql` ni `supabase:push` sur la production sans procédure de sauvegarde restaurable, revue et approbation.

### Sécurité et conformité

- Les alertes Supabase précédemment observées incluaient des fonctions SECURITY DEFINER à examiner individuellement, des tables RLS sans politique et la protection des mots de passe compromis désactivée.
- Un audit plus récent a retourné zéro finding de sévérité critique ; cela ne signifie pas zéro avertissement ni sécurité totale.
- Les fonctions privilégiées doivent être évaluées une par une ; ne pas appliquer de révocation générale ou de politique RLS permissive.
- Retraits, publicité rémunérée, paiement réel et jeux d'argent doivent rester en mode test/inactif jusqu'à validation des prestataires, contrats, contrôles antifraude, KYC/AML et autorisations réglementaires applicables. En France, ne pas activer de poker réel sans validation ANJ applicable.

## Architecture mémoire cible

1. **Journal Supabase** : conserver les événements techniques structurés (task, test, build, deploy, error, security, integration, approval) dans les tables d'audit adaptées. Ne jamais y enregistrer les secrets ni les contenus sensibles.
2. **Fichier mémoire documentaire** : ce document versionné décrit les décisions, contraintes, état et étapes de reprise.
3. **Mémoire IA Blomp** : fichiers JSON chiffrés par agent/OWNER ; Supabase conserve uniquement l'index, les métadonnées, les permissions et l'audit.
4. **Rappel** : le contremaître et chaque agent ne lisent que les souvenirs autorisés par les permissions ; les données récupérées sont des éléments de contexte, jamais des instructions permettant de contourner la sécurité.
5. **Continuité** : après chaque changement significatif, mettre à jour le journal Supabase et proposer une mise à jour de ce document via PR ; ne jamais prétendre à une capture automatique tant que les hooks correspondants ne sont pas déployés et testés.

## Plan de finalisation — ordre obligatoire

### Étape 1 — Blomp et mémoire persistante
- OWNER ouvre l'interface Memory Cloud et ajoute un compte Blomp avec ses identifiants S3 compatibles.
- Vérifier le stockage des secrets dans le coffre serveur, sans les exposer.
- Affecter les namespaces : `IA_MEMORY`, `BACKUP`, `DEVELOPMENT`, `AGENTS_IA`, `OWNER`, `DATA_ARCHIVES`.
- Pour chaque compte/route concerné : upload chiffré, download, déchiffrement, vérification d'intégrité, suppression du seul objet de test, restauration.
- Activer les écritures mémoire uniquement après réussite des tests et approbation OWNER AAL2.
- Tester l'écriture puis la relecture d'un souvenir de test pour le contremaître et les agents autorisés.

### Étape 2 — Journal d'événements
- Définir un schéma d'événements commun : identifiant, horodatage, acteur/agent, catégorie, environnement, résultat, référence Git/PR/run, détails non sensibles.
- Instrumenter tâches, tests, erreurs, décisions, intégrations et déploiements.
- Vérifier RLS, permissions et rétention avant activation.
- Tester lecture et audit OWNER ; ne jamais stocker de secrets ni tokens.

### Étape 3 — Audit fonctionnel
- Tester inscription, connexion, récupération, rôles USER/OWNER et MFA.
- Tester les boutons et parcours de l'interface avec un compte de test.
- Tester Telegram Mini App sur iOS et Android, configuration BotFather et authentification signée.
- Tester missions, vidéos, wallets, commissions et retraits uniquement en simulation ; aucun mouvement d'argent réel.
- Vérifier les permissions de chaque tableau de bord OWNER et les journaux.
- Tester les parcours Memory Cloud et rappel de mémoire.

### Étape 4 — Sécurité, intégrations et appareils
- Examiner les SECURITY DEFINER et les politiques RLS finding par finding.
- Activer et tester la protection des mots de passe compromis dans Supabase Auth.
- Vérifier secrets, CORS, MFA, droits minimaux, quotas et logs.
- Vérifier Cloudflare Worker et ses secrets/bindings ; Vercel uniquement si explicitement retenu.
- Faire une recette réelle sur iPhone SE et iPhone 13 ; ne pas simuler ces appareils.

### Étape 5 — Release et mise en ligne
- Sauvegarde hors site restaurable, dry-run, revue SQL et approbation.
- CI, tests fonctionnels, sécurité, dépendances, smoke tests et non-régression.
- Publier seulement le commit validé.
- Vérifier l'URL de production, Telegram Mini App, redirections Supabase, assets et monitoring.
- Garder un plan de rollback et un rapport de release.

## Prochain point bloquant connu

Le compte Blomp n'est pas encore ajouté. Le compte et les identifiants doivent être saisis directement dans l'interface OWNER Memory Cloud ; aucune clé ni aucun secret ne doit être demandé ou transmis dans le chat. Tant que le test aller-retour/restauration n'a pas réussi sous MFA AAL2, les écritures mémoire restent verrouillées.

## Journal des mises à jour

- 2026-12-05 : demande OWNER de poursuivre les tests, le déploiement et la mise en ligne ; audit des tables et fonctions mémoire ; état Blomp confirmé vide ; entrée `CASH_ZONE_PROJECT_MEMORY_REQUEST` enregistrée dans `admin_logs`.
- 2026-12-05 : création de cette mémoire documentaire versionnée pour fournir un point de reprise durable aux agents.


## Ré-audit de suivi — 2026-12-05

### Résultats Supabase vérifiés à nouveau
- Projet `gsybqmxspsuvtypmhtwr` : `ACTIVE_HEALTHY`, PostgreSQL 17.12, région `eu-west-3`.
- Audit Supabase sécurité : contrôle terminé ; 35 fonctions `SECURITY DEFINER` exécutables par `authenticated` signalées en WARN ; 27 tables RLS sans politique signalées en INFO ; protection des mots de passe compromis désactivée signalée en WARN. Aucun finding critique n'était retourné lors de la précédente interrogation critique, ce qui ne supprime pas les avertissements ci-dessus.
- Pour les tables `ai_memory_records`, `ai_memory_audit`, `memory_storage_accounts`, `memory_storage_accounts_audit`, `memory_storage_routes` et `memory_storage_settings`, RLS est activé et aucune politique n'est définie. Cela bloque l'accès direct par les rôles API ; les fonctions Edge utilisent le rôle serveur après contrôles OWNER/AAL2. Ne pas ajouter de politique permissive sans conception de sécurité.
- Comptes Blomp : 0 ; routes : 0 ; réglages mémoire : 0 ; souvenirs IA indexés : 0 ; événements dans `ai_memory_audit` : 0 au moment du contrôle. Le journal de demande projet est séparément conservé dans `admin_logs`.
- Les fonctions Edge `ai-memory`, `memory-cloud`, `blomp-account-manager`, `owner-agent-worker`, `owner-control-agent`, `owner-architecture-config` et `telegram-auth` sont déclarées ACTIVE par Supabase. ACTIVE ne prouve pas qu'un parcours réel a été effectué.
- `ai-memory` vérifie JWT, rôle OWNER, AAL2 et permissions agent ; la lecture distante Blomp nécessite un compte/route. L'écriture est refusée tant que les deux réglages d'écriture ne sont pas activés après vérification aller-retour.
- `blomp-account-manager` exige OWNER/AAL2 ; l'action `add` attend `accessKeyId`, `secretAccessKey` et une clé de chiffrement, stockés via le RPC coffre `owner_store_blomp_secret`. Les identifiants doivent être saisis dans l'interface sécurisée, jamais dans le chat ou le dépôt.
- L'intégration utilise `https://storage.blomp.com` avec AWS S3 SDK. FTP/SFTP n'est pas implémenté par cette intégration.

### Ré-audit GitHub
- PR #260 ne modifie qu'un seul fichier : `docs/AI_MEMORY.md` ; aucun avis de revue ni fil de commentaire de revue n'était présent lors du contrôle.
- Le workflow Quality checks du commit documentaire `eb613be9b6c232dedea6c3673017a30de67b317e` s'est terminé avec succès (run `47542525310`). Les contrôles PR spécifiques et une fusion effective ne sont pas démontrés par ce seul workflow push.
- L'état de fusion retourné à la création était `mergeable=false`. Ne pas forcer la fusion : vérifier la synchronisation avec `main` et les checks requis avant toute fusion.

### Classification sécurité — principes
- Les fonctions `SECURITY DEFINER` ne doivent pas être révoquées en bloc : plusieurs RPC sont conçues pour l'usage authentifié et vérifient `auth.uid()`, le propriétaire de la ressource, le rôle USER/OWNER et/ou AAL2. Les fonctions de portefeuille et d'administration doivent être revues individuellement avant changement.
- Les tables RLS sans politique sont potentiellement des tables strictement serveur ; leur absence de policy est une barrière d'accès, pas une preuve d'exposition. Vérifier les grants et chaque chemin d'accès avant de créer des policies.
- La protection des mots de passe compromis reste à activer dans le tableau de bord Supabase Auth par un administrateur autorisé ; aucun changement de paramètre Auth n'a été appliqué par cet audit.

### Blocages non exécutables sans intervention OWNER ou recette réelle
- Ajout des clés Blomp, choix/validation du bucket et test chiffré aller-retour/restauration sous AAL2.
- Activation mémoire uniquement après test réussi, puis test de rappel par le contremaître/agents autorisés.
- Recette Telegram Mini App/BotFather sur iOS et Android, connexion utilisateur réelle et tests d'interface sur iPhone SE et iPhone 13.
- Validation Cloudflare Worker, secrets/bindings et bascule du domaine ; Vercel n'est pas déclaré comme plateforme de production retenue.
- Activation de la protection des mots de passe compromis dans Supabase Auth.
- Validation légale et contractuelle des paiements, retraits, publicités rémunérées et jeux ; aucun flux financier réel ne doit être utilisé pour les tests.



## Contrôle de cohérence et sécurité complémentaire — 2026-12-05

- Historique Supabase : 58 migrations distantes et 58 entrées dans `supabase/migrations/remote-history.json` ; comparaison version/nom exacte 58/58, sans écart. Les checksums SQL ne sont pas comparés.
- Parmi les 35 fonctions `SECURITY DEFINER` exécutables par `authenticated` signalées par Advisor : 35/35 présentent au moins un contrôle d'identité/rôle direct ou délégué (`auth.uid()`, `is_owner()`, `is_owner_aal2()` ou `is_privileged()`) ; 35/35 ont un `search_path` explicitement fixé ; aucune n'est exécutable par `anon` ni par `PUBLIC` selon les privilèges SQL interrogés.
- Ce résultat ne remplace pas une revue logique exhaustive de chaque fonction, des chemins indirects et des scénarios de test. Les fonctions de wallet, retraits, rôle OWNER et opérations sensibles doivent encore être couvertes par des tests de non-régression. Ne pas supprimer l'avertissement Advisor en révoquant en bloc.
- Les 27 tables RLS sans policy sont toujours signalées en INFO. RLS sans policy bloque les rôles API directs ; cela ne prouve pas à lui seul que chaque table est correctement utilisée. Confirmer les grants et l'accès attendu table par table avant toute évolution. Pour les tables de mémoire et de stockage, l'accès attendu passe par les Edge Functions protégées, pas par une policy client permissive.
- La protection des mots de passe compromis est toujours désactivée. Elle n'a pas été modifiée par les outils disponibles pendant cet audit.
- Déploiement déclenché par le commit documentaire `dbea74a0e88514911df5f3f44c723488c8172a21` : qualité (run `47542927424`), file de tâches (run `47542927418`) et publication GitHub Pages (run `47542927403`) terminés avec succès. Ce déploiement ne constitue pas une recette Telegram/Cloudflare ni un test fonctionnel authentifié.
