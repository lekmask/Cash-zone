# CASH ZONE — Carte du projet et source de vérité

Dernier relevé technique et livraison vérifiés : **5 décembre 2026**  
Périmètre produit validé : **5 décembre 2026** — [addendum de référence](./PERIMETRE-VALIDÉ-2026-12-05.md)  
Dépôt canonique : `lekmask/Cash-zone`  
Branche de production : `main`

## 1. Une seule source de vérité

| Domaine | Ressource canonique | État vérifié |
|---|---|---|
| Code | [GitHub — lekmask/Cash-zone](https://github.com/lekmask/Cash-zone), branche `main` | Dépôt public, branche principale active |
| Base, Auth et fonctions serveur | Supabase `cash-zone`, `gsybqmxspsuvtypmhtwr`, région `eu-west-3` | `ACTIVE_HEALTHY`, PostgreSQL 17 |
| Publication de secours | [GitHub Pages](https://lekmask.github.io/Cash-zone/) | Workflow de publication configuré |
| Worker | [Cloudflare Worker](https://cash-zone.krs93bangbang.workers.dev) | Script `cash-zone` présent, sous-domaine Workers activé, déploiement enregistré le 4 décembre |
| Telegram | [@Agent_cashbot](https://t.me/Agent_cashbot) + [@Czfr65bot](https://t.me/Czfr65bot) | Deux bots officiels validés par OWNER avec rôles distincts ; routage multi-bot serveur et vérification BotFather non réalisés |
| Partenaires et prestataires | [Registre des intégrations](./integrations/README.md) | Source de vérité des fournisseurs et de leurs états |

Les anciennes URL Bolt, les branches Git et les archives ZIP ne sont pas des environnements de production supplémentaires. Ne pas créer de deuxième base ou de deuxième dépôt pour contourner une erreur.

### Registre Telegram — décision OWNER du 9 décembre 2026

- Décision explicite : **les deux bots sont conservés comme bots officiels CASH ZONE, avec des rôles distincts**.
- Bot principal pour les nouveaux accès et la Mini App : @Agent_cashbot.
- Bot de compatibilité / continuité pour les utilisateurs et liens existants : @Czfr65bot.
- Les deux bots doivent ouvrir la même application CASH ZONE et résoudre vers le même compte utilisateur ; ne pas créer un compte, portefeuille ou identité séparés par bot.
- État technique : le code actuel de telegram-auth lit un seul secret serveur TELEGRAM_BOT_TOKEN. Le routage serveur multi-bot est préparé sur `integration/cash-zone-finalisation` : allowlist stricte, secret dédié par bot, validation HMAC avec le token correspondant et refus des bots inconnus. La branche n'est pas fusionnée ni déployée ; la présence des secrets serveur et la configuration BotFather restent à vérifier séparément. L'authentification multi-bot n'est **pas déclarée opérationnelle en production**.
- Aucun token, secret, réglage BotFather, compte Telegram ou déploiement n'a été modifié par cette décision.
- La suite doit implémenter un routage serveur strict entre identifiants de bot et secrets dédiés, avec validation HMAC indépendante par bot, refus par défaut des bots inconnus et tests de non-duplication de compte. Ne jamais placer un token dans le frontend, Git ou les journaux.

## 2. Déploiement et hébergement

- GitHub Pages reste l'adresse publique de secours connue : `https://lekmask.github.io/Cash-zone/`.
- Cloudflare possède un Worker `cash-zone`, avec le sous-domaine Workers activé et plusieurs déploiements. Les réglages lus exposent un tableau de bindings vide et aucun domaine personnalisé n'est attaché.
- L'existence du Worker ne prouve pas que le build Cloudflare possède les variables publiques Supabase attendues, ni que l'authentification, les callbacks Telegram et les parcours métier ont été testés sur cette URL.
- Aucun domaine personnalisé n'a été confirmé. La bascule Cloudflare comme adresse principale reste donc une porte de livraison, pas une action réputée terminée.
- Le compte Cloudflare connecté ne force pas actuellement l'authentification à deux facteurs au niveau du compte. À corriger par le propriétaire avant les opérations d'administration sensibles.

## 3. Supabase : état réel en lecture seule

| Contrôle | Résultat |
|---|---:|
| État du projet | `ACTIVE_HEALTHY` |
| Version PostgreSQL | 17 |
| Tables du schéma public | 45 |
| Tables avec RLS activé | 45 / 45 |
| Migrations distantes | 35 |
| Fichiers SQL locaux | 40 |
| Fichiers locaux non reliés à une version distante | 5 |
| Edge Functions actives | 10 |
| Avis critiques dans le contrôle Supabase | 0 |

### Migrations : verrou maintenu

Le snapshot `supabase/migrations/remote-history.json` est actualisé avec l'historique distant observé le 5 décembre, y compris Blomp multi-comptes et les deux migrations de cette livraison. Il décrit les versions et leurs fichiers source ; il ne constitue pas une comparaison cryptographique du SQL.

Les quatre fichiers présents dans le dépôt mais absents de l'historique distant observé restent volontairement en attente :

1. `20261203080000_owner_research_worker.sql`
2. `20261203120000_offerwall_gg_rewards.sql`
3. `20261204170000_owner_rpc_require_aal2.sql`
4. `20261204193000_owner_agent_scheduler_run_ledger.sql`

Les migrations de stockage mémoire Blomp et Realtime sont déjà reliées à leurs versions distantes dans `remote-history.json`. Les révisions RLS, search_path, quota privé et validation de catalogue remplacées ou dupliquées ont été archivées hors de `supabase/migrations`.

La migration distante `20261204035149_owner_telegram_identity_link` est reliée au fichier local `20261204040000_011_owner_telegram_identity.sql` par un alias explicite. Ce décalage de nommage n'autorise pas à renommer ou rejouer une migration déjà appliquée.

**Interdiction de livraison automatique :** ne pas exécuter `supabase db push`, `npm run supabase:push` ou `npm run supabase:deploy` tant que les quatre sources en attente n'ont pas été examinées, testées sur une base isolée, rapprochées du schéma distant et couvertes par une sauvegarde restaurable. Ne pas supprimer ni marquer manuellement des versions pour faire disparaître l'écart.

### Fonctions serveur actives

Les quinze fonctions observées actives au 5 décembre sont :

- `owner-control-agent` v26
- `blomp-account-manager` v2
- `prediction-agent` v20
- `owner-agent-worker` v7
- `telegram-auth` v20
- `private-chat` v23
- `ayet-rewards` v15
- `integration-control-agent` v17
- `link-owner-telegram` v6
- `ai-memory` v3
- `ai-permission-control` v6
- `user-assistant` v3
- `owner-architecture-config` v1
- `owner-architecture-inspector` v10
- `memory-cloud` v2

Une fonction active n'est pas la preuve que ses secrets, comptes fournisseur, quotas et scénarios de bout en bout sont configurés.

### Données à préserver

Les relevés ont confirmé des profils, portefeuilles, transactions et réglages existants. Toute intervention future doit préserver les comptes, soldes, transactions, historiques, identités OWNER et paramètres métier. Aucune opération de nettoyage ou de réinitialisation de la base n'est autorisée par ce plan.

## 4. État fonctionnel et intégrations

Consulter le [registre détaillé des partenaires et prestataires](./integrations/README.md). En résumé :

| Domaine | Présence | État réel |
|---|---|---|
| Authentification e-mail | Frontend et Supabase Auth | URL de retour, SMTP et protection contre les mots de passe compromis à confirmer |
| Telegram | `telegram-auth` v19 et `link-owner-telegram` v6 actifs | Une association OWNER est enregistrée ; l’URL Mini App BotFather et le compte cible restent à confirmer |
| AYET | Fonction `ayet-rewards` v11 active | Compte éditeur, secrets, adslots et test callback non confirmés ; zéro événement observé |
| Offerwall.GG | Composant frontend et migration locale | Fonction distante absente ; migration non enregistrée à distance ; non opérationnel |
| Publicités / PPC | Emplacements visuels de démonstration | Désactivés ; aucun partenaire confirmé |
| Cartes cadeaux | Parcours UI et OWNER retirés lors de la livraison | Tables, RPC et migrations conservés ; zéro catalogue, carte et commande au relevé |
| Retraits / paiements | Modèle de demandes et garde-fous présents | Aucun prestataire de paiement ou de virement confirmé |
| Poker | Adaptateur et paramètres présents | `not_configured`, sandbox ; argent réel, KYC et wallet réel désactivés |
| IA | `private-chat` v21, `user-assistant` v1 et `prediction-agent` v20 actifs | Assistant utilisateur séparé ; fournisseur IA gratuit à confirmer côté secrets ; météo Open-Meteo active, sport bloqué sans source autorisée |
| Mémoire Cloud / Blomp | `memory-cloud` v2, `ai-memory` v3 et `blomp-account-manager` v2 actifs | Comptes Blomp, secrets et tests de stockage aller-retour à confirmer avant activation des écritures |
| Google / Apple OAuth | Boutons conditionnels | Identifiants et fournisseurs Supabase non confirmés |
| E-mail transactionnel | Messagerie interne présente | SMTP externe non confirmé |
| iOS / Android | Hors périmètre validé le 5 décembre | Aucun projet natif à conserver ou publier ; le responsive mobile Telegram reste maintenu |
| Google Cloud | Terraform et procédures d'audit présents | Provisionnement et exécution en production non confirmés |

## 5. Espace OWNER et agents

- Relevé du 9 décembre 2026 : voir [Readiness du Contremaître et de l'orchestration](./audit/OWNER-ORCHESTRATION-READINESS-2026-12-09.md). La mission P0 est toujours bloquée par les statuts `PLANNED` / `CONFIGURED`, le worker est déployé en v7 et les fonctions runtime/scheduler ainsi que leurs tables de registre ne sont pas présentes dans l'inventaire Supabase. Aucun agent n'a été activé.

- Le registre serveur contient 56 rôles, 618 attributions de permissions et 27 liens principal/adjoint.
- Le registre des spécialistes actifs `owner_agent_specialists` contient zéro entrée.
- Le Contremaître `owner-control-agent` est actif. Le worker `owner-agent-worker` est déployé, mais son rôle d'automatisation reste bloqué tant que le rôle correspondant n'est pas activé selon les contrôles OWNER.
- Les 56 rôles configurés ne signifient pas 56 processus autonomes exécutant des tâches. Les spécialistes restent consultatifs tant que leurs outils et autorisations d'exécution ne sont pas effectivement connectés.
- La table `owner_telegram_links` contient une association ; l'identité, la cible BotFather et le fonctionnement réel de la Mini App doivent encore être vérifiés de bout en bout.
- Les opérations de secrets et de synchronisation sensibles gardent leurs exigences de session OWNER et MFA AAL2. Aucun contournement de sécurité n'est prévu.

## 6. Alertes de sécurité Supabase à traiter

Le contrôle du 5 décembre ne remonte pas d'alerte critique dans l'avis sécurité, mais conserve les avertissements suivants :

- protection contre les mots de passe compromis désactivée ;
- 33 fonctions `SECURITY DEFINER` exécutables par des utilisateurs authentifiés, à examiner individuellement ;
- 25 tables avec RLS activé et sans politique explicite (accès potentiellement réservé aux fonctions de service ; vérifier chaque table) ;
- 5 alertes de performance RLS à revalider dans l'avis performance.

RLS est activé sur les 57 tables publiques observées. Cela ne remplace pas l'audit des fonctions privilégiées et des politiques. Ne pas révoquer en bloc les droits : vérifier chaque fonction et chaque parcours avant correction.

## 7. Branches et demandes de fusion

`main` est la seule branche de référence. Les demandes de fusion ouvertes ne sont pas toutes des livraisons prêtes :

- PR #108 : moteur IA multi-fournisseurs, conflit de fusion ; nécessite rebase, revue de sécurité, tests et déploiement serveur séparé.
- PR #104 : plafond de concurrence OWNER, conflit de fusion ; migrations et activation à valider séparément.
- PR #131 : studio d'architecture interactif, stockage local et permissions descriptives ; ce n'est pas un runtime d'agents connecté.
- PR #32 et #35 : anciennes consolidations de `development`, conflits et migrations historiques ; ne pas fusionner en bloc.
- PR #22 : ancienne variante Offerwall, différente de l'intégration actuelle ; ne pas superposer sans réconciliation.
- PR #31 : ancien chantier de gestion sécurisée des intégrations ; les éléments principaux sont déjà présents dans `main`, éviter le doublon.

Les documents de conception et les fonctions utiles doivent être repris proprement dans des PR ciblées, jamais importés en bloc depuis des branches anciennes. Les branches et archives sont conservées tant que leur contenu n'a pas été comparé.

## 8. Ordre de livraison

1. Réconcilier les cinq migrations locales et tester le schéma sur un environnement isolé.
2. Corriger les avertissements de sécurité par petites migrations ciblées, après tests.
3. Confirmer les comptes et contrats partenaires, puis les secrets serveur via les parcours sécurisés OWNER.
4. Tester chaque callback avec des événements de test sans crédit réel, puis rapprocher les événements avec les tableaux de bord fournisseurs.
5. Tester l'authentification, le parcours Telegram, les portefeuilles, missions, roue, parrainage, cadeaux et retraits avec des comptes de test.
6. Finaliser les tests iPhone/Android et les contrôles de publication Cloudflare / Pages.
7. N'activer les paiements, retraits monétaires et jeux d'argent qu'après validation juridique, contractuelle, KYC/AML et des prestataires autorisés.

**Règle de fin :** un écran, une table, une fonction déployée ou un nom de partenaire ne suffit pas à déclarer une fonctionnalité opérationnelle. Il faut une configuration confirmée, un test de bout en bout réussi et une preuve de rapprochement.


## 9. Livraison fonctionnelle du 5 décembre 2026

**Commit de production :** `2ba7e11062100fced0c1aa05a75e66c638754ddf`  
**PR de livraison :** [#234](https://github.com/lekmask/Cash-zone/pull/234) — fusionnée.

### Vérifications de livraison

- Contrôles qualité sur `main` : succès.
- Build Vite de production : succès.
- Contrôles UX, navigation, accessibilité et sécurité des portefeuilles : succès.
- Publication GitHub Pages et vérification des fichiers publiés : succès.
- Fonctions Supabase `user-assistant` v1 et `prediction-agent` v20 : actives, JWT obligatoire.
- Migrations Supabase : quotas assistant utilisateur et historique des prévisions appliqués.
- Relevé de conservation après migration : 2 profils, 3 portefeuilles et 4 transactions ; aucune de ces données n'a été modifiée par la livraison.

### Fonctionnalités retirées ou conservées

- Les écrans, états et actions d'achat des cartes cadeaux ont été retirés de `src/App.jsx` et du panel OWNER.
- Les tables `gift_catalogs`, `gift_cards`, `gift_orders`, leurs RPC et leurs migrations restent dans la base et dans le dépôt. Aucune suppression physique n'a été faite.
- Le responsive mobile et le client web nécessaires à Telegram restent en place. Aucun projet natif iOS/Android n'a été ajouté.
- L'application Web autonome reste en attente ; GitHub Pages sert ici l'interface web hébergeant le client de la Mini App, et ne constitue pas une décision de lancer une seconde application autonome.

### État réel des modules IA

- Assistant utilisateur : endpoint séparé, authentification, contrôle du rôle `USER` et quota de 15 messages par jour. L'endpoint est déployé ; la configuration d'un fournisseur IA gratuit et de ses secrets serveur doit encore être confirmée pour garantir des réponses LLM. En l'absence de configuration, le service répond proprement qu'il n'est pas prêt.
- Assistant OWNER : endpoint privé existant conservé, avec contrôle OWNER et MFA AAL2.
- Pronostics météo : prévisions Open-Meteo sur trois jours, traitement côté serveur, citations de la source et sauvegarde des analyses dans `prediction_runs`.
- Pronostics sportifs : volontairement bloqués jusqu'à raccordement et validation d'une source sportive officielle ou licenciée. Aucun résultat n'est simulé.
- L'historique des prévisions est stocké pour permettre une évaluation ultérieure ; le processus de rapprochement automatique avec les résultats réels reste à construire.

### Points de production non déclarés comme terminés

- Configuration BotFather / URL Mini App de `@Czfr65bot` non modifiée ni vérifiée dans cette livraison.
- Configuration des secrets du fournisseur IA non inspectée.
- Poker en argent réel et autres jeux de casino restent désactivés tant que les autorisations, contrôles territoriaux, KYC/AML, jeu responsable et contrats fournisseurs ne sont pas validés.
- Les intégrations publicitaires et PPC ne sont pas considérées comme actives sans compte partenaire, secrets, callbacks vérifiés et événements rapprochés.
- Les avertissements Supabase préexistants sur les fonctions `SECURITY DEFINER`, les tables internes sans politiques RLS et la protection des mots de passe compromis restent à traiter individuellement. Aucun privilège global n'a été révoqué.

Cette section décrit les éléments effectivement fusionnés, déployés ou observés ; elle ne certifie pas les parcours de paiement, les partenaires, les secrets externes ou les connexions BotFather non vérifiés.


## Architecture inter-projets et synchronisation multi-appareils

Le projet comprend deux backends Supabase distincts : CASH ZONE (`gsybqmxspsuvtypmhtwr`) pour l'application utilisateur et CENTRAL BLUMP (`mudinaanjnmzsnqeqfvo`) pour le stockage, la mémoire et les agents propres à Blump. Les bases, identités, rôles, secrets et données restent séparés. Leur communication passe uniquement par une passerelle Supabase explicitement autorisée et journalisée ; les agents CASH ZONE ne sont pas hébergés dans CENTRAL BLUMP.

Les deux téléphones utilisent le même compte CASH ZONE, avec une session propre à chaque appareil. Les données métier résident côté serveur. La synchronisation instantanée de chaque écran n'est pas déclarée opérationnelle avant une recette réelle A→B et B→A. La procédure complète est documentée dans [ARCHITECTURE-CASH-ZONE-CENTRAL-BLUMP.md](./ARCHITECTURE-CASH-ZONE-CENTRAL-BLUMP.md).

Au relevé du 5 décembre 2026, les deux projets Supabase sont `ACTIVE_HEALTHY`, la publication GitHub Pages de CASH ZONE est réussie, et la configuration BotFather ainsi que les tests Telegram et multi-appareils restent à confirmer. Le Worker Cloudflare existant demeure préservé.


## 10. Architecture Live OWNER — éditeur cloud (5 décembre 2026)

**PR #249** a publié le premier éditeur graphique de l'inventaire OWNER ; **PR #252** ajoute sa synchronisation cloud et la séparation explicite entre Blomp et CENTRAL BLUMP.

- Commit de production : `a92149046b28fb94f77ae22a97793c1fd40cba10`.
- [Contrôles qualité main](https://github.com/lekmask/Cash-zone/actions/runs/47540274539) : succès.
- [Publication GitHub Pages](https://github.com/lekmask/Cash-zone/actions/runs/47540274544) : succès, build et vérification des assets publiés.
- Supabase CASH ZONE : migration distante `20261205160854_owner_architecture_live_config` appliquée.
- Tables `owner_architecture_configs` et `owner_architecture_config_revisions` : RLS activée ; aucun droit SELECT pour `anon` ou `authenticated` ; accès réservé au rôle serveur.
- Fonction `owner-architecture-config` v1 : active avec JWT obligatoire ; vérifie la session, le rôle OWNER, l'appartenance à l'espace OWNER et le niveau AAL2. Les sauvegardes sont versionnées avec contrôle de concurrence et historique borné à 50 révisions.
- L'éditeur charge et enregistre les métadonnées de l'architecture dans Supabase, détecte les conflits entre appareils et laisse OWNER choisir quelle version conserver. Les valeurs de secrets sont exclues des champs et des exports.
- Telegram est un **accès** à l'application, pas un service de stockage. Le client Telegram utilise la même application publiée ; la configuration BotFather reste à confirmer.
- Blomp FTP/S3 est réservé aux fichiers et mémoires. CENTRAL BLUMP est un projet distinct et le système désigné par OWNER pour la gestion des secrets ; aucune fusion de bases ni accès direct entre les deux projets.
- Écart à traiter : le gestionnaire de comptes Blomp de CASH ZONE conserve encore ses identifiants techniques et sa clé de chiffrement dans Supabase Vault pour amorcer l'accès Blomp. La passerelle de gestion des secrets CENTRAL BLUMP n'est pas encore implémentée ni testée de bout en bout.

**Recette restante avant de déclarer l'éditeur totalement opérationnel :** ouvrir l'espace OWNER avec une session AAL2 sur les deux appareils, enregistrer une modification depuis l'iPhone SE, la relire sur l'iPhone 13, puis effectuer le test inverse et vérifier le traitement d'un conflit. Le pipeline et le backend cloud sont déployés ; ce test physique n'a pas été réalisé depuis GitHub/Supabase.

## 11. Relevé actualisé après les livraisons Realtime — 5 décembre 2026

Cette section supersède les anciens nombres de tables, migrations et fonctions indiqués plus haut. Relevé effectué en lecture seule après fusion des PR #263 et #264.

### CASH ZONE — état observé

- Supabase `cash-zone` : `ACTIVE_HEALTHY`, PostgreSQL 17.
- Schéma `public` : **61 tables**, RLS activé sur **61/61**.
- Historique distant : **59 migrations**. Dépôt : **63 fichiers SQL** après archivage de cinq doublons strictement identiques et de deux révisions locales supersédées par des migrations canoniques distantes. Le snapshot `supabase/migrations/remote-history.json` correspond aux 59 versions observées et conserve l'alias de la migration Realtime distante `20261205165504` vers `20261205190000_enable_rls_scoped_realtime_sync.sql`. Quatre fichiers SQL locaux restent sans correspondance distante ou alias explicite ; ils doivent être revus individuellement et ne doivent pas être poussés automatiquement. Les sources archivées sont conservées intégralement dans `docs/audit/`, hors du dossier des migrations.
- Edge Functions : **15 actives** au relevé.
- Contrôles Supabase : avertissements sur la protection des mots de passe compromis désactivée, 35 fonctions `SECURITY DEFINER` appelables par `authenticated` et 17 tables avec plusieurs politiques permissives. Les contrôles sécurité, performance et santé ont répondu. Les fonctions OWNER échantillonnées vérifient `is_owner()`, qui impose l'identité OWNER et le niveau AAL2 ; les fonctions non OWNER doivent rester examinées individuellement. Aucun changement de privilèges n'est autorisé sur la seule base de l'avertissement agrégé.
- Le schéma de sauvegarde `cashzone_backup_20261204_01` contient 50 tables avec RLS désactivé, mais les contrôles SQL confirment l'absence de privilège USAGE du schéma pour `anon` et `authenticated` et zéro privilège de table pour ces rôles. Ces tables ne sont donc pas accessibles via ces rôles dans l'état vérifié. Ne pas appliquer automatiquement le SQL de remédiation générique : cela pourrait verrouiller l'accès des outils de restauration.


- Identité OWNER CASH ZONE : 1 profil OWNER, 1 espace OWNER, 1 liaison Telegram et 1 compte Telegram sont enregistrés ; les contrôles de jointure confirment qu'ils pointent vers la même identité Auth. Cela confirme le lien en base, mais ne valide pas encore la configuration BotFather ni le lancement réel de la Mini App.

### Synchronisation multi-appareils

- PR [#263](https://github.com/lekmask/Cash-zone/pull/263) : publication Realtime des tables ciblées fusionnée.
- PR [#264](https://github.com/lekmask/Cash-zone/pull/264) : abonnements client filtrés par l'identifiant du compte connecté fusionnés.
- La migration distante `20261205165504` est présente dans l'historique Supabase. Les tests de recette physiques A→B et B→A sur deux téléphones, avec deux sessions de test isolées, restent à effectuer avant de déclarer la synchronisation complète.

### CENTRAL BLUMP — état observé

- Projet Supabase dédié `mudinaanjnmzsnqeqfvo` : `ACTIVE_HEALTHY`, distinct de CASH ZONE.
- Schéma privé `blump_private` : agents, assistants, stockage, tâches, audits, invitations et approbations présents ; RLS activé sur les tables applicatives inspectées.
- **7 agents** et **7 assistants** sont enregistrés ; les 7 agents sont au statut `planned`, donc aucun n'est déclaré opérationnel.
- Une invitation OWNER est en attente, mais **0 adhésion OWNER active** est enregistrée. Le propriétaire doit se connecter avec l'adresse e-mail confirmée qui correspond à l'invitation et réclamer l'accès via le parcours prévu ; ne pas créer une adhésion manuellement.
- **0 compte de stockage**, **0 fichier** et **0 tâche** de stockage enregistrés. Aucun compte Blomp n'est connecté ou vérifié.
- Les fonctions Edge `central-assistant` et `claim-owner-invite` sont déployées. L'assistant exige une adhésion OWNER active et des secrets serveur de fournisseur IA conformes à la politique zéro dépense ; leur configuration n'a pas été vérifiée.
- L'interface générale CENTRAL BLUMP reste principalement en mode démonstration local. Seul le panneau de discussion utilise déjà le backend Supabase lorsqu'un OWNER est autorisé et que le fournisseur IA est configuré.

### Garde-fous inchangés

Aucune donnée de production, aucun profil, solde, portefeuille, transaction, invitation, secret, compte fournisseur ou migration n'a été modifié pendant ce relevé. Ne pas pousser de migration, activer les paiements, démarrer les écritures Blomp ou activer le poker réel avant les revues et recettes dédiées.
