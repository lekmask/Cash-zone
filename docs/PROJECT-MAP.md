# CASH ZONE — carte du projet et source de vérité

Dernière vérification connectée : **3 décembre 2026**  
Dépôt public : [lekmask/Cash-zone](https://github.com/lekmask/Cash-zone)  
Branche de référence : `main`  
Projet Supabase canonique : `cash-zone` · `gsybqmxspsuvtypmhtwr` · région `eu-west-3`

## 1. Architecture canonique

| Couche | Ressource retenue | État vérifié |
|---|---|---|
| Code et documentation | GitHub `lekmask/Cash-zone` | Dépôt public, branche `main` |
| Frontend Web | React + Vite | Build CI et publication GitHub Pages |
| Backend / Auth / PostgreSQL | Projet Supabase existant | `ACTIVE_HEALTHY`, PostgreSQL 17.12 |
| Edge Functions | Supabase | 6 fonctions actives ; parité incomplète |
| Hébergement alternatif | Cloudflare Worker `cash-zone` | Ressource existante ; dernier état historique observé le 2 décembre, à revalider |
| Telegram Mini App | `@Agent_cashbot` | Parcours réel à tester dans Telegram |
| iOS / Android | Capacitor à intégrer | Non prêt pour publication native |

Une seule base et un seul dépôt sont la source de vérité. Les anciens liens Bolt et les previews sont historiques, sauf vérification contraire. Ne pas créer un deuxième projet Supabase ou un nouveau service payant pour contourner un défaut.

## 2. Règle permanente de coût

**Budget additionnel autorisé : 0 €.** Ne pas créer de projet, branche Supabase payante, hébergement, stockage objet, abonnement, API payante, essai facturable ou ressource avec dépassement automatique. Réutiliser les ressources existantes, les quotas gratuits et l'open source. Une fonction qui ne peut pas rester dans les limites gratuites doit rester désactivée.

L'organisation Supabase connectée est sur le plan **Free**. Relevés officiels à la date de l'audit :
- 500 MB de quota de taille de base de données par projet ;
- 1 GB de stockage fichiers ;
- 5 GB d'egress et 5 GB d'egress mis en cache ;
- 50 000 utilisateurs actifs mensuels inclus ;
- projets gratuits susceptibles d'être mis en pause après une semaine d'inactivité ;
- sauvegardes automatiques non incluses.

Références : [tarifs Supabase](https://supabase.com/pricing), [facturation Supabase](https://supabase.com/docs/guides/platform/billing-on-supabase).

La taille PostgreSQL mesurée est d'environ **13 MB**. Ce chiffre est une mesure instantanée, pas une garantie de capacité ni une sauvegarde. Toute fonction qui augmente l'usage doit être bornée et surveillée.

## 3. État de production vérifié

### Frontend et publication

- URL de secours/publication : https://lekmask.github.io/Cash-zone/
- Le commit `997ee206a177a90cff398283db6193c29f8051eb` (fusion de la PR #105) a passé les contrôles qualité (run `47017675208`) et la publication GitHub Pages (run `47017675195`). La mise à jour est donc publiée sur Pages.
- URL Worker existante : https://cash-zone.krs93bangbang.workers.dev. Son déploiement n'a pas été revalidé dans cette session ; ne pas le présenter comme la dernière version.
- Un build réussi ne prouve pas les parcours réels Auth, OWNER, Telegram, mobile ou paiements.

### Supabase

- Projet `cash-zone` : `ACTIVE_HEALTHY`, PostgreSQL 17.12, région `eu-west-3`.
- **33 tables publiques sur 33 avec RLS activé**.
- **26 migrations appliquées à distance** ; le dépôt contient **30 fichiers SQL**. Quatre migrations restent en attente et ne sont pas appliquées en production :
  - `20261202234000_owner_agent_atomic_task_leases.sql`
  - `20261202234500_add_foreign_key_indexes.sql`
  - `20261202235000_owner_architecture_inspector.sql`
  - `20261203030000_memory_cloud_storage.sql`
- Le replay complet des migrations a réussi sur une stack Supabase locale jetable (run GitHub Actions `47016683109`). Ce test ne prouve pas la sauvegarde/restauration de production ni l'équivalence des données.
- Aucun push SQL ou changement de données de production n'a été effectué pendant cet audit.

### Edge Functions actives

| Fonction | Version active | État |
|---|---:|---|
| `prediction-agent` | 14 | Active |
| `telegram-auth` | 12 | Active ; vérification HMAC Telegram côté serveur |
| `integration-control-agent` | 9 | Active |
| `private-chat` | 16 | Active |
| `owner-control-agent` | 16 | Active, mais source déployée divergente de la source GitHub |
| `ayet-rewards` | 11 | Active ; validation de signature côté serveur |

Les sources `owner-agent-worker` et `owner-architecture-inspector` existent dans le dépôt, mais ces fonctions sont absentes de l'inventaire Supabase actif. La source locale de `owner-control-agent` appelle l'inspecteur : ne pas redéployer ce seul agent isolément. Il faut un plan coordonné, des tests et une validation explicite.

## 4. Sécurité et performance — avis à traiter

Dernier relevé Supabase Advisor du 3 décembre :
- 27 fonctions `SECURITY DEFINER` exécutables par `authenticated` : signal à examiner fonction par fonction, pas preuve automatique de vulnérabilité. Ne pas révoquer en bloc.
- 6 tables RLS sans policy client : `ayet_reward_events`, `integration_admin_audit`, `integration_admin_operations`, `prediction_agent_usage`, `private_chat_usage`, `telegram_accounts`. Elles sont conçues pour l'accès backend ; ne pas ajouter de policy publique sans besoin vérifié.
- 19 groupes de politiques permissives multiples : examiner les expressions et rôles avant toute consolidation, car PostgreSQL les combine par OR.
- 24 clés étrangères sans index couvrant : la migration additive `20261202234500_add_foreign_key_indexes.sql` vise ces manques ; elle reste en attente de validation de production.
- 5 index signalés comme inutilisés : ne pas les supprimer sur la base d'un relevé court.
- Protection des mots de passe compromis désactivée dans Supabase Auth : action Dashboard à faire et vérifier.

Les migrations d'index sont additives mais peuvent prendre des verrous pendant leur création. Toute application distante exige un dry-run relu, une stratégie de sauvegarde/export réaliste sur le plan Free, une fenêtre de changement et un plan de retour arrière.

## 5. Organisation du dépôt

La structure observée et la cible progressive sont décrites dans [ARBORESCENCE-REPOSITORY.md](./ARBORESCENCE-REPOSITORY.md).

| Chemin | Responsabilité |
|---|---|
| `.github/workflows/` | CI, tests locaux et publication |
| `docs/` | cahier des charges, audits, décisions et procédures |
| `docs/knowledge/` | mémoire documentaire publique et non sensible du projet |
| `infra/` | infrastructure déclarative et bootstrap |
| `scripts/` | vérifications et procédures d'exploitation |
| `src/` | interface React/Vite et composants |
| `supabase/functions/` | logique serveur et Edge Functions |
| `supabase/migrations/` | migrations SQL append-only |
| `supabase/tests/` | tests pgTAP |

`src/App.jsx` reste un module volumineux ; son découpage doit être progressif, guidé par des tests de caractérisation, sans réécriture brutale ni suppression d'archives.

## 6. Mémoire IA et orchestration OWNER

- Memory Cloud fichier externe est expérimental et masqué par défaut ; aucun upload externe ne doit être activé sans quotas, restauration, contrôle des coûts et tests.
- La mémoire projet partagée retenue à coût nul est la documentation versionnée GitHub dans `docs/knowledge/`. Le dépôt étant public, aucune donnée privée, secret, KYC, donnée de compte ou donnée financière ne doit y être placée.
- La connexion automatique des agents aux documents GitHub n'est pas encore implémentée.
- L'AI Command Center conserve des préférences locales. Elles ne constituent pas encore une configuration serveur ni un runtime multi-agents.
- La PR #95 sur le plafond de concurrence OWNER est en brouillon et bloquée : la branche doit être resynchronisée, le worker serveur manque en production et un test multi-connexion est nécessaire. Le curseur local ne limite pas le runtime.
- Les « 200 agents » sont un objectif d'architecture, pas 200 agents autonomes réellement exécutés. Le nombre simultané doit être borné par les capacités et les quotas réels.

## 7. État fonctionnel et restrictions

### Présent ou préparé
- Interface React/Vite responsive, authentification e-mail/mot de passe et gestion de session.
- Profils, portefeuilles et historique de transactions via Supabase.
- Missions, parrainage, roue, catalogues cadeaux et espace OWNER dans le schéma/code.
- Modules IA de pronostics, chat privé, intégration de récompenses AYET et agent OWNER.

### Non validé / désactivé
- Missions, vidéos, publicités rémunérées et paiement au clic : contrats fournisseurs, attribution, antifraude et tests bout en bout à compléter.
- Retraits et paiements réels : prestataire, KYC/AML, réconciliation et sauvegardes à valider.
- Cartes cadeaux réelles : fournisseurs et inventaire à connecter.
- Poker en argent réel : désactivé jusqu'à validation juridique française, partenaire autorisé, KYC/AML, âge, géolocalisation et jeu responsable.
- Telegram Mini App : test réel requis dans Telegram avec `@Agent_cashbot`.
- iOS / Android : Capacitor, signatures et recette native non finalisés.
- Exécution multi-agents autonome : les réglages UI ne suffisent pas ; le worker et les intégrations serveur manquent.

Les points de démonstration ne sont pas de l'argent. Ne jamais fabriquer de soldes, retraits, récompenses ou transactions pour donner une impression de fonctionnement.

## 8. Variables et secrets

Variables publiques frontend autorisées :
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (préférée)
- `VITE_SUPABASE_ANON_KEY` (compatibilité historique)

Les clés `service_role`, `sb_secret_*`, jetons Telegram, clés IA et secrets fournisseurs restent côté serveur uniquement. Ne jamais placer un secret dans `VITE_*`, le dépôt public, un artefact CI ou un journal.

## 9. Règle de changement

1. Partir de `main`, créer une branche dédiée.
2. Limiter chaque PR à un objectif cohérent et documenter les dépendances.
3. Exécuter build, smoke UX, audit dépendances, type-check Edge Functions et replay Supabase local selon le périmètre.
4. Vérifier le diff, les permissions et les données avant fusion.
5. Ne pas appliquer de migration ou déployer une Edge Function en production sans revue de parité, sauvegarde/export, plan de retour arrière et approbation explicite.
6. Ne jamais supprimer des données, comptes, historiques, archives ou branches sans inventaire et preuve.
7. Maintenir le coût additionnel à zéro ; si une fonctionnalité dépasse les quotas gratuits, la laisser désactivée.

## 10. Décision de mise en ligne

**Le frontend statique peut être publié** lorsque CI réussit. Cela ne signifie pas que CASH ZONE est prête à traiter des paiements, retraits, données sensibles ou jeux d'argent réels.

Le lancement public complet reste **NO-GO** tant que les fonctions OWNER ne sont pas alignées, que les sauvegardes/restaurations ne sont pas démontrées, que la sécurité Auth et les intégrations ne sont pas validées et que les parcours réels Web/Telegram/mobile n'ont pas été testés.
