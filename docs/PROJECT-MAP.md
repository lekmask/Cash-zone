# CASH ZONE — Carte du projet et source de vérité

Dernier audit : 2 décembre 2026  
Dépôt de référence : `lekmask/Cash-zone`  
Branche de production : `main`  
Branche de production : `main`

## 1. Règle principale : un seul projet CASH ZONE

| Rôle | Service | Ressource canonique | Identifiant / URL |
|---|---|---|---|
| Code source | GitHub | `lekmask/Cash-zone` | `main` |
| Base de données + Auth + Edge Functions | Supabase | `cash-zone` | `gsybqmxspsuvtypmhtwr` |
| Secours temporaire | GitHub Pages | site CASH ZONE | https://lekmask.github.io/Cash-zone/ |
| Hébergement cible | Cloudflare Workers + Static Assets | Worker `cash-zone` | https://cash-zone.krs93bangbang.workers.dev |

L'inventaire vérifié montre un projet Supabase actif, un Worker Cloudflare `cash-zone` et un dépôt GitHub de référence. Les anciens liens Bolt partagés dans les échanges sont considérés comme historiques tant qu'ils ne sont pas explicitement réactivés et vérifiés.

Ne pas créer de second projet Supabase pour contourner une erreur de connexion. Ne pas importer le même schéma dans un autre projet. Ne pas recopier le dépôt dans un nouveau dépôt pour poursuivre les travaux.

## 2. Déploiement : distinguer production et aperçu

- GitHub Pages reste le secours temporaire ; le workflow `.github/workflows/deploy-pages.yml` réussit encore ses contrôles et publications.
- Le Worker Cloudflare `cash-zone` existe. L'intégration Cloudflare Builds a généré une prévisualisation pour le commit `6e9d493f4fcc17ba1c926a151703264e12471ad9` : https://df8f2cc4-cash-zone.krs93bangbang.workers.dev.
- Cette prévisualisation n'est pas la production. Le test réel du chargement, du routage SPA, de la connexion et de Telegram reste à effectuer sur iPhone.
- Aucun domaine personnalisé n'est actuellement confirmé comme attaché au Worker.


## 3. Backend Supabase unique

- Projet : `cash-zone`, région Paris `eu-west-3`.
- PostgreSQL 17.
- Le dernier historique distant consulté contient 26 migrations appliquées. Le dépôt contient désormais 30 fichiers SQL : 26 versions correspondent au snapshot et 4 migrations nouvelles restent en attente de test et de revue. Aucune des quatre ne doit être appliquée en production à ce stade.
- 31 tables publiques ont été recensées ; RLS est activé sur les 31.
- Les données, profils, portefeuilles et historiques existants doivent être conservés.
- Les clés `publishable` / `anon` sont publiques et peuvent être utilisées dans le navigateur avec RLS. Les clés `service_role`, `sb_secret_`, jetons Telegram et clés API privées restent côté serveur uniquement.

### Authentification

Le client React utilise `src/supabase.js`. L'application utilise Supabase Auth pour l'inscription, la connexion, la restauration de session et la récupération du mot de passe. Les redirections d'authentification doivent utiliser l'origine courante de l'application (`window.location.origin`) ; ne pas injecter une URL locale fixe dans le build de production. Les routes privées et les vues OWNER sont filtrées dans `src/App.jsx`, mais les autorisations réelles doivent également être appliquées dans PostgreSQL et les Edge Functions.

Avant la recette complète, vérifier dans le Dashboard Supabase :
1. Site URL et Redirect URLs pour le domaine de production et localhost.
2. Confirmation e-mail et configuration SMTP.
3. Leaked Password Protection.
4. Le rôle OWNER du compte propriétaire, sans promotion automatique du premier compte inscrit.
5. Les politiques RLS et les fonctions SQL privilégiées.

Le fichier `supabase/config.jsonc` est une configuration locale versionnée ; il ne prouve pas à lui seul que les réglages du Dashboard distant sont identiques.

### Résultats sécurité à traiter
- Le contrôle Supabase signale que la protection contre les mots de passe compromis est désactivée : à activer dans le Dashboard après vérification de la configuration Auth.
- Le linter remonte 27 fonctions `SECURITY DEFINER` exécutables par `authenticated`. Ce signal est générique : les fonctions doivent rester accessibles uniquement si elles vérifient correctement `auth.uid()`, le rôle OWNER / privilégié et les ressources visées. Plusieurs fonctions OWNER vérifient explicitement `is_owner()`; les fonctions de quotas vérifient l'utilisateur authentifié. Ne pas révoquer en bloc les droits, car cela casserait des parcours légitimes. Une revue fonction par fonction reste nécessaire.
- Trois tables internes (`prediction_agent_usage`, `private_chat_usage`, `telegram_accounts`) ont RLS activé sans politique client. C'est cohérent avec un accès réservé aux fonctions serveur / service role ; vérifier que les clients n'ont pas besoin de les lire directement.
- Les 31 tables publiques recensées ont RLS activé.

## 4. Organisation du dépôt

| Chemin | Responsabilité |
|---|---|
| `src/App.jsx` | Interface et flux principaux de l'application |
| `src/main.jsx` | Point d'entrée React et Error Boundary |
| `src/style.css` | Styles de l'application |
| `src/supabase.js` | Client Supabase côté navigateur |
| `src/compliance.js` | Garde-fous de conformité |
| `src/pokerProvider.js` | Adaptateur poker, fournisseur réel non configuré |
| `supabase/migrations/` | Historique ordonné des changements de schéma |
| `supabase/functions/` | Logique serveur : Telegram, chat privé, pronostics |
| `docs/CAHIER-DES-CHARGES.md` | Spécification produit |
| `docs/PROJECT-MAP.md` | Cette carte et les règles de maintenance |
| `.github/workflows/` | Construction et publication |

La migration est la source d'historique du schéma. `supabase/setup.sql` est un script consolidé de préparation/réparation : ne pas le relancer sur la base de production sans analyser précisément ses effets. Ne pas exécuter deux fois des scripts d'initialisation au hasard.

## Memory Cloud — intégration en cours (PR #98)

- La branche `feature/memory-cloud-storage` ajoute une page OWNER accessible depuis Plus, une Edge Function `memory-cloud`, un inventaire de métadonnées et un journal d'audit.
- Blomp S3 utilise l'endpoint `https://storage.blomp.com`, la région `us-east-1`, l'adressage path-style et des URL présignées de courte durée. Les clés doivent rester dans les secrets Edge Functions.
- La migration `20261203030000_memory_cloud_storage.sql` est proposée dans la PR #98 et **n'a pas été appliquée** au projet Supabase.
- Décision propriétaire : Blomp S3 devient le fournisseur unique des fichiers et mémoires. FTP/SFTP est retiré de l’architecture cible. Supabase reste réservé à l’authentification, aux index et aux métadonnées. Les sauvegardes planifiées, la restauration versionnée, les quotas avancés et le chiffrement applicatif restent à implémenter.
- Ne pas fusionner ni déployer avant revue du code, build CI, validation des règles CORS Blomp, tests d'accès OWNER et vérification de la migration.

## 5. État fonctionnel constaté dans la documentation du dépôt

### Présent ou préparé
- Interface React/Vite responsive.
- Authentification e-mail/mot de passe et gestion de session.
- Profils, portefeuilles et historique de transactions.
- Missions, parrainages, catalogues cadeaux et espace OWNER.
- Roue configurable côté OWNER.
- Six Edge Functions actives : `owner-control-agent` (v16), `private-chat` (v16), `prediction-agent` (v14), `telegram-auth` (v12), `ayet-rewards` (v11) et `integration-control-agent` (v9). La fonction `integration-control-agent` a été corrigée pour vérifier le rôle OWNER du compte authentifié et son déploiement v9 est confirmé actif.
- RLS sur toutes les tables publiques recensées.

### Non opérationnel / désactivé tant que les intégrations ne sont pas validées
- Publicité rémunérée et paiement au clic.
- Paiements et retraits réels.
- Cartes cadeaux délivrées par un fournisseur réel.
- Poker en argent réel, KYC et wallet réel.
- Fournisseur poker WhiteCasino : candidat envisagé, non configuré.
- Google / Apple : ne pas afficher comme actifs sans identifiants OAuth configurés.
- Agent OWNER qui modifie le code automatiquement : non opérationnel. L'assistant peut analyser et préparer des demandes, mais aucun runner autorisé de modification/déploiement du dépôt n'est confirmé.

Les points de démonstration et simulations ne sont pas de l'argent et ne doivent pas être présentés comme des gains payables.

## 6. Archives, branches et anciens hébergements

Le dépôt contient trois archives ZIP (`cash-zone-complet.zip`, `cash-zone-site.zip`, `cash-zone-source.zip`). Elles peuvent contenir des versions historiques ou des copies du projet. Elles ne sont pas des applications actives. Les conserver jusqu'à comparaison de leur contenu avec `main`, puis décider séparément si elles doivent être déplacées vers une archive de sauvegarde ou supprimées.

Plusieurs branches de travail existent (owner agent, correctifs auth, CI, conformité, déploiement). Une branche n'est pas un projet séparé. Ne pas les supprimer en bloc : vérifier d'abord si leurs commits contiennent des fonctions non fusionnées. Après fusion et vérification, les branches temporaires terminées peuvent être supprimées individuellement.

Les anciennes URL Bolt et les anciennes URL de preview doivent être considérées comme historiques. Ne pas modifier leurs bases ou supprimer leurs ressources sans inventaire et preuve qu'elles ne contiennent aucune donnée à conserver.

## 7. Variables d'environnement

Variables publiques frontend :
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (préférée)
- `VITE_SUPABASE_ANON_KEY` (nom historique encore accepté par compatibilité)

Variables privées (serveur uniquement, selon les fonctions activées) :
- `SUPABASE_SERVICE_ROLE_KEY` ou clés secrètes Supabase équivalentes
- `TELEGRAM_BOT_TOKEN`
- `OPENAI_API_KEY`
- `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID` uniquement dans GitHub Actions Secrets, si le workflow Cloudflare les requiert

Ne jamais copier une valeur privée dans `VITE_*`, un fichier commité, une capture publique ou une conversation. Les secrets doivent être renouvelés s'ils ont été partagés.

## 8. Routine de travail anti-doublon

1. Toujours partir du dépôt `lekmask/Cash-zone`, branche `main`.
2. Créer une branche de travail courte à partir de `main`.
3. Faire les changements dans ce dépôt, sans recopier l'application.
4. Tester le build et les parcours concernés.
5. Ouvrir une Pull Request vers `main`.
6. Vérifier les tests, les permissions et le diff avant fusion.
7. Fusionner une seule fois ; supprimer la branche temporaire seulement après vérification.
8. Ne pas créer un projet Supabase ou un Worker supplémentaire pour un environnement de test sans décision documentée ; utiliser une branche de développement ou un environnement de prévisualisation isolé.
9. Ne jamais lancer une migration destructive ou modifier des soldes/utilisateurs sans sauvegarde et validation explicite.

## 9. État vérifié au 2 décembre 2026

- PR #43 est fusionnée dans `main` : commit `52e98f440493f83226f472d3918fe8d2362fdb35`.
- Cloudflare Workers Builds est actif sur `main`. Dernier build vérifié : succès ; déploiement Worker version 10 actif à 100 %.
- Production : https://cash-zone.krs93bangbang.workers.dev.
- Supabase : projet `cash-zone` actif et sain ; 26 migrations visibles dans l'historique distant. Les sources manquantes ont été restaurées dans le dépôt. Aucune nouvelle migration SQL n'a été exécutée pendant cette mise à jour ; ne pas relancer l'historique sans réconciliation des sources et de l'état distant.
- Six Edge Functions sont actives : `owner-control-agent` v16, `private-chat` v16, `prediction-agent` v14, `telegram-auth` v12, `ayet-rewards` v11 et `integration-control-agent` v9.
- Les deux comptes OWNER autorisés restent configurés. Ne pas modifier les rôles sans validation explicite.
- Contrôles Supabase : aucun problème critique signalé lors de cette vérification ; avertissements à traiter : protection contre les mots de passe compromis désactivée, 27 fonctions `SECURITY DEFINER` appelables par `authenticated`, 19 groupes de politiques RLS permissives multiples. Examiner les fonctions une par une ; ne pas révoquer les droits en bloc.
- Les journaux Auth du 2 décembre montrent qu'une demande de récupération a été redirigée vers `http://localhost:3000`, puis qu'un jeton à usage unique était introuvable. Une PR #44 corrige les redirections frontend en supprimant l'override `VITE_SITE_URL` au profit de l'origine courante. Elle doit passer les contrôles avant fusion et déploiement.
- Deux anciens contrôles Vercel apparaissent encore dans les statuts GitHub. Le nettoyage du projet Vercel et de l'application GitHub doit être vérifié séparément ; le code du dépôt et le déploiement principal sont désormais sur Cloudflare.
- La validation réelle de la connexion, de la récupération de compte, des deux accès OWNER, des parcours Web/iPhone et de Telegram reste à effectuer.

La compilation et le déploiement réussis ne signifient pas que tous les parcours fonctionnels sont validés. Aucune modification de données, de soldes, de comptes ou de secrets ne doit être faite pendant les correctifs d'interface sans autorisation distincte.


## 10. Vérification complémentaire au 3 décembre 2026

Cette section remplace les anciennes indications de statut uniquement pour les éléments revérifiés le 3 décembre ; les constats historiques ci-dessus restent datés.

- Dépôt GitHub : 148 entrées dans l'arbre Git au relevé, branche par défaut `main`.
- Supabase : projet `cash-zone` en état `ACTIVE_HEALTHY`, PostgreSQL 17.12, région `eu-west-3`.
- Migrations : 26 versions présentes dans l'historique distant ; 29 fichiers SQL locaux. Trois fichiers sont donc en attente par rapport à ce snapshot : `20261202234000_owner_agent_atomic_task_leases.sql`, `20261202234500_add_foreign_key_indexes.sql`, `20261202235000_owner_architecture_inspector.sql`. Le contrôle des noms réussit, mais cela ne valide pas leur exécution ni leur innocuité sur les données existantes.
- Edge Functions : six fonctions actives ont été retournées par l'inventaire distant (`prediction-agent` v14, `telegram-auth` v12, `integration-control-agent` v9, `private-chat` v16, `owner-control-agent` v16, `ayet-rewards` v11). Le fichier de configuration local déclare aussi `owner-agent-worker` et `owner-architecture-inspector` ; leur absence de l'inventaire distant doit être expliquée avant tout déploiement de fonctions.
- Cloudflare : le Worker `cash-zone` existe ; le dernier déploiement retourné est à 100 % du trafic et date du 2 décembre 2026 à 23:08 UTC. Le paramètre observability est absent/null et Logpush est désactivé dans les réglages lus. Évaluer les journaux et traces dans une PR séparée avant de modifier la configuration de production.
- CI sur la PR de test local #83 : replay des 29 migrations réussi (run #46993206302) et trois suites pgTAP réussies (run #46994028460) pour les index FK, verrous OWNER et inspecteur d'architecture.
- Sauvegarde/restauration de production, tests d'accès multi-utilisateurs, vérification de bout en bout sur iPhone/Telegram et comparaison exhaustive du code local avec les Edge Functions distantes : non prouvés par ces contrôles.
- Le package contient un script de build et un smoke test UX, mais aucun runner de tests unitaires/intégration frontend standard déclaré dans `package.json`. Trois suites pgTAP SQL sont maintenant exécutées par la PR #83 ; ajouter des tests de parcours progressivement sans remplacer les parcours existants.

**Décision : NO-GO pour pousser les trois migrations ou redéployer globalement en production** tant que le replay local n'a pas réussi, que le SQL n'a pas été revu, qu'une sauvegarde n'a pas été restaurée en environnement isolé et que le plan de retour arrière n'est pas validé.


## 11. État revérifié en direct — 3 décembre 2026, 04:10 UTC

Cette section est le relevé le plus récent obtenu par lecture seule des API GitHub, Supabase et Cloudflare. Elle prévaut sur les inventaires historiques précédents lorsqu'ils se contredisent.

### Supabase

- Projet `gsybqmxspsuvtypmhtwr` : `ACTIVE_HEALTHY`, région `eu-west-3`.
- Historique distant : **31 migrations** ; dernière version `20261203025410 owner_agent_runtime_settings`.
- **7 Edge Functions actives** : `owner-architecture-inspector` v1, `owner-control-agent` v17, `private-chat` v16, `prediction-agent` v14, `telegram-auth` v12, `ayet-rewards` v11 et `integration-control-agent` v9.
- `owner-research-worker` n'est pas déployé ; sa migration `20261203080000_owner_research_worker` n'est pas appliquée.
- `owner_agent_resource_locks` existe. La configuration utilisée est `owner_agent_runtime_settings` ; `owner_agent_concurrency_settings` n'existe pas.
- Le registre `owner_agent_specialists` contient actuellement **0 spécialiste actif**. Le contrôle CI valide 20 définitions de spécialistes dans le dépôt ; le registre dynamique distant contient encore 0 spécialiste actif au relevé. Une inspection OWNER AAL2 réussie doit synchroniser le manifeste.
- L'advisor signale 9 tables RLS sans policy. La requête directe de catalogue confirme que ces 9 tables n'accordent aucun privilège SELECT/INSERT/UPDATE/DELETE à `authenticated` au relevé ; elles sont backend-only et ne doivent pas recevoir de policies client par réflexe.
- Le catalogue contient 43 fonctions `SECURITY DEFINER`, dont 30 exécutables par `authenticated` et zéro par `anon`. Les fonctions examinées ont un `search_path` fixé ; la revue de leurs contrôles d'identité et les tests USER/OWNER restent requis. Ne pas révoquer en bloc.
- La protection Supabase contre les mots de passe compromis est signalée désactivée.

### GitHub et Cloudflare

- PR #116 : branche de proposition toujours ouverte, en brouillon et non fusionnée.
- PR #121 : correction SSRF en brouillon, empilée sur #116. Les tests `build-and-smoke-test` ont réussi : type-check Deno, tests MFA/research safety, vérification migration/config, npm audit, build Vite et contrôles UX.
- Cloudflare Workers Builds a réussi pour la preview de la branche #121. Le déploiement de production n'a pas été promu par ce build.
- Supabase Preview est ignoré car les branches preview sont désactivées dans les intégrations du projet.
- L'inventaire des déploiements Cloudflare montre le dernier déploiement de production antérieur à la preview ; aucune promotion production n'a été effectuée pendant cet audit.

### État de livraison

- Web : publication GitHub Pages déjà réussie, mais test visuel réel et parcours complet sur iPhone non confirmés.
- Telegram : fonction d'authentification active ; tests réels Mini App/BotFather sur iOS, Android et Desktop à effectuer.
- Natif iOS/Android : Capacitor et builds signés non confirmés ; les applications natives ne sont pas prêtes pour les stores.
- Poker en argent réel, paiements/retraits réels et délivrance de cartes cadeaux partenaires restent désactivés tant que contrats, prestataires et conformité ne sont pas établis.
- Deux flux appareils : séparation documentée, mais aucun deuxième appareil n'est connecté techniquement.
- Les profils logiques spécialistes ne sont pas 200 workers simultanés ; le manifeste actuel en contient 19 et le registre distant est vide au relevé.

**Décision : ne pas fusionner ou déployer les migrations/agents de recherche avant la revue finale, l'activation MFA OWNER vérifiée, la mise en place d'une sortie réseau sécurisée et les tests de bout en bout. Aucune donnée financière ou utilisateur n'a été modifiée pendant ce relevé.**


### Validation finale du commit documentaire — 3 décembre 2026, 04:14 UTC

Le commit `df0c19b7a0fe0dc99e33140574f45902367e5ca0` a été validé par le job `build-and-smoke-test` (SUCCESS) et le build Cloudflare Workers de preview (SUCCESS). Les logs confirment :
- type-check Deno et tests des Edge Functions ;
- 20 définitions de spécialistes validées par le contrôle statique ;
- `npm audit` : 0 vulnérabilité ;
- build Vite réussi, 2 257 modules transformés ;
- smoke checks UX et bundle de production réussis.

L'avertissement de compatibilité Node.js 20 concerne une action GitHub tierce `denoland/setup-deno` ; il n'a pas fait échouer le job et doit être mis à jour séparément vers une version vérifiée. Le contrôle Supabase Preview reste `SKIPPED` : aucun environnement Supabase Preview n'est associé à cette branche.

