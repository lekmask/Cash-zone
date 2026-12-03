# CASH ZONE — revue d'architecture A→Z

Date : 2026-12-03  
Dépôt : `lekmask/Cash-zone`  
Référence inspectée : `main` au commit `70b68c15889bdc3fe26ba1b51716dfe68cc32e89`  
Issue : #76 — Architecture, racine du dépôt et simplification

## 1. Résumé exécutif

CASH ZONE possède un socle web React/Vite, un backend Supabase central, huit Edge Functions déclarées localement, un espace OWNER distinct et des workflows GitHub Actions. L'architecture multiplateforme cible Web + Telegram Mini App + iOS/Android est documentée. L'application native Capacitor n'est toutefois pas encore matérialisée dans le dépôt selon l'inventaire multiplateforme.

Le principal risque architectural du frontend est la concentration fonctionnelle dans `src/App.jsx` : 3 216 lignes et environ 150 Ko au relevé statique. Le fichier porte la navigation et plusieurs parcours métier, invoque directement cinq Edge Functions et importe le client Supabase, la configuration de conformité et l'adaptateur poker. Cette concentration augmente le coût des changements, les risques de régression et les conflits de travail parallèle.

Le dépôt doit être amélioré par extraction progressive de modules, sans réécriture globale, suppression de données ou changement de comportement métier non testé.

## 2. Source de vérité et environnements

| Domaine | Référence connue | Statut / limite |
|---|---|---|
| Code | GitHub `lekmask/Cash-zone`, branche `main` | Source de vérité |
| Données / Auth | Supabase `gsybqmxspsuvtypmhtwr`, région `eu-west-3` | Production protégée ; 26 migrations distantes au dernier relevé |
| Migrations locales | `supabase/migrations/` | 30 fichiers ; quatre migrations supplémentaires non appliquées en production |
| Hébergement de secours | GitHub Pages | Workflow de build/publication existant |
| Hébergement cible | Cloudflare Worker `cash-zone` | Worker existant ; recette réelle, domaine et bascule à confirmer |
| Telegram | Bot `@Agent_cashbot` | Auth HMAC côté serveur ; recette complète et configuration BotFather à confirmer |
| Natif | Capacitor iOS / Android | Pas de configuration Capacitor recensée dans l'audit multiplateforme |

Les anciennes URL Bolt sont historiques et ne doivent pas devenir des environnements concurrents sans décision explicite.

## 3. Points d'entrée et composants

### Frontend

- `index.html` : document HTML et point d'entrée Vite.
- `src/main.jsx` : monte React, l'Error Boundary, `App` ou `OwnerStudio` selon le chemin `/owner-studio` ou le paramètre `?owner=1`.
- `src/App.jsx` : application utilisateur principale ; 3 216 lignes / 150 435 caractères au relevé.
- `src/OwnerStudio.jsx` : interface de pilotage OWNER séparée.
- `src/style.css` et `src/ux-polish.css` : styles globaux et finition UX.
- `src/supabase.js` : création conditionnelle du client Supabase avec clé publishable/anon uniquement ; renvoie un client nul si l'URL ou la clé publique est invalide.
- `src/compliance.js` : garde-fou client déclarant le poker réel désactivé.
- `src/pokerProvider.js` : adaptateur de préparation ; fournisseur non configuré, mode FREE uniquement, KYC et wallet réel désactivés.

### Backend

Le dépôt déclare huit fonctions Edge : `telegram-auth`, `ayet-rewards`, `prediction-agent`, `private-chat`, `owner-control-agent`, `owner-agent-worker`, `owner-architecture-inspector` et `integration-control-agent`.

Le dernier inventaire distant documenté recense six fonctions actives : `prediction-agent` v14, `telegram-auth` v12, `integration-control-agent` v9, `private-chat` v16, `owner-control-agent` v16 et `ayet-rewards` v11. Les deux fonctions OWNER worker/inspector ne sont pas déployées au dernier relevé. Ne pas les déployer avant validation de leurs migrations, secrets, droits et parcours MFA.

### Dépendances

Le projet utilise npm avec `package-lock.json`, React 19, Vite 8, Supabase JS 2 et Lucide. Node.js >=22.12.0 est requis. Ne pas introduire un deuxième gestionnaire de paquets ni un deuxième lockfile.

## 4. Flux d'architecture

```text
Web / Telegram Mini App / futur iOS-Android
                  |
            React + Vite
          /             \
    App utilisateur    OwnerStudio
          |             |
    Supabase client     fonctions OWNER protégées
          |             |
          +------ HTTPS / JWT / HMAC ------+
                                           |
                              Supabase Edge Functions
                                           |
                       PostgreSQL + RLS + RPC + ledger
                                           |
                    fournisseurs externes via adaptateurs
```

Principes à conserver :
- Le navigateur ne détient que les clés publiques Supabase.
- Les secrets fournisseur, Telegram, OpenAI et service-role restent côté serveur.
- Les mutations de portefeuille et récompenses sont serveur/SQL, atomiques et idempotentes.
- Telegram `initData` doit être vérifié par HMAC côté serveur.
- Les contrôles OWNER doivent être appliqués côté serveur et dans la base, pas uniquement dans l'interface.
- Les clients Web, Telegram et natifs partagent le même backend et la même source de vérité.

## 5. Écarts et risques confirmés

| Priorité | Constat | Risque | Action recommandée |
|---|---|---|---|
| P0 | 29 migrations locales vs 26 versions distantes au dernier relevé | Écart de schéma si application prématurée | Conserver NO-GO ; réconcilier chaque migration et valider sauvegarde/rollback |
| P0 | 27 fonctions SECURITY DEFINER signalées exécutables par authenticated | Élévation de privilèges possible si contrôle métier insuffisant | Revue individuelle signature, owner, search_path, ACL et tests pgTAP |
| P0 | Six tables RLS sans policy signalées | Exposition possible si grants API incorrects | Prouver l'absence d'accès client direct ; ne pas ajouter de policy par réflexe |
| P0 | Tests JWT cross-user avec deux comptes réels de test non prouvés | Isolation des utilisateurs non démontrée | Créer des comptes synthétiques en environnement jetable et tester 401/403 |
| P0 | Restauration de sauvegarde non prouvée | Reprise après incident incertaine | Restaurer dans un environnement isolé et conserver la preuve |
| P0 | MFA AAL2 OWNER ajoutée dans une PR ouverte, MFA distante non confirmée | Risque de verrouillage OWNER ou de contrôle non activé | Tester AAL1/AAL2 et enrôlement avant déploiement |
| P1 | `src/App.jsx` concentre environ 3 216 lignes | Couplage, régressions et conflits | Extraction par domaines, sans changer les contrats |
| P1 | Frontend appelle directement plusieurs Edge Functions et gère des états métier | Couplage UI/API | Introduire des services de domaine et schémas de validation communs |
| P1 | Les fonctions locales et distantes ne sont pas au même niveau de déploiement | Parité runtime incomplète | Comparer les sources et versions, déployer individuellement après approbation |
| P1 | Capacitor iOS/Android absent du socle constaté | Cibles natives non livrables | Ne démarrer qu'après stabilisation Web/Telegram |
| P1 | Fournisseurs publicitaires, retraits et cadeaux réels non configurés | Fonctionnalités présentées potentiellement comme disponibles | Garder les fonctions inactives et afficher leur statut réel |
| P2 | Multiplicité de branches et PR historiques empilées | Doublons et conflits | Une branche propriétaire par lot ; fermer les doublons après extraction des éléments uniques |

## 6. Architecture cible par domaines

Structure cible proposée, à réaliser progressivement :

```text
src/
  app/                 # bootstrap, routes, providers, error boundary
  platform/            # web, Telegram, Capacitor, safe-area, deep links
  features/
    auth/
    profile/
    missions/
    videos/
    referrals/
    wheel/
    wallet/
    gifts/
    poker-demo/
    predictions/
    owner/
  services/
    supabase/
    edge-functions/
    analytics/
  shared/
    components/
    hooks/
    validation/
    formatting/
    errors/
  styles/
```

Cette arborescence est une cible, pas une instruction de déplacer immédiatement tous les fichiers. Les extractions doivent être incrémentales et accompagnées de tests de caractérisation. Les Edge Functions et migrations restent organisées dans leurs répertoires actuels.

### Contrats backend recommandés

- Un module de service par domaine métier : auth, missions, wallet, referrals, rewards, gifts, Telegram, OWNER.
- Les composants React ne calculent jamais seuls un crédit, un débit, une commission ou un solde.
- Les requêtes d'écriture passent par des RPC ou Edge Functions explicitement autorisées.
- Chaque callback partenaire possède validation de signature, idempotency key, journal d'événement, traitement de chargeback et plafonds.
- Les réponses API ont un format d'erreur stable, des statuts explicites et une validation de schéma.
- Les contrats sont versionnés et testés avant de changer le frontend.

## 7. Ordre de refactorisation à faible risque

1. **Cartographier et figer les contrats** : inventaire des pages, RPC, tables, Edge Functions, événements et variables attendues.
2. **Ajouter des tests de caractérisation** autour des parcours auth, navigation, profil et états d'erreur.
3. **Extraire les services sans changer la logique** : commencer par auth et Telegram, puis wallet en lecture, puis missions/récompenses.
4. **Découper App.jsx par feature** : déplacer composants et hooks un domaine à la fois, garder les routes et comportements identiques.
5. **Unifier la détection de plateforme** : web/Telegram maintenant ; Capacitor après preuve de stabilité.
6. **Renforcer la validation des contrats** : types/schémas, erreurs, retries bornés, idempotence.
7. **Tester les parcours complets** sur Web, iPhone Safari et Telegram iOS/Android.
8. **Ajouter Capacitor** seulement quand les flux Web/Telegram et Auth/deep links sont stables.

Chaque étape doit être une PR séparée, avec capture du diff, build, smoke tests, tests métier et plan de retour arrière.

## 8. Décisions produit à conserver

- Bonus OWNER : 30 % des revenus bruts générés, avec définition comptable des sources éligibles à finaliser.
- Conversion FREE/POKER : facteur 2 ; sens et unités à préciser avant activation.
- Roue : quotidienne, probabilités et montants configurables par OWNER.
- Deux catalogues de cartes cadeaux.
- Retraits : les deux modes souhaités, prestataires/seuils/frais à définir.
- Poker gratuit et réel souhaités ; argent réel bloqué en France tant que conformité et partenaire autorisé ne sont pas établis.
- Budget global cible inférieur à 10 000 €.
- Trois clients (Web, Telegram, natif) partagent comptes et backend ; aucun stockage financier dupliqué.

## 9. Plan de validation et statut

### Déjà prouvé par les contrôles GitHub documentés
- Replay des 29 migrations dans Supabase local jetable.
- Trois suites pgTAP initiales réussies ; la PR #89 ajoute dix assertions de sécurité supplémentaires avec workflow local réussi.
- CI qualité et contrôle de build réussis sur plusieurs PR récentes.
- Tests Deno de parsing AAL2 réussis dans la PR #91.

### Non prouvé / bloquant
- Tests d'intégration Auth AAL1/AAL2 avec sessions réelles de comptes synthétiques.
- Tests d'isolation cross-user RLS avec deux utilisateurs.
- Revue complète des 27 fonctions SECURITY DEFINER.
- Preuve de sauvegarde et restauration complète.
- Vérification distante de l'activation MFA et de l'enrôlement OWNER.
- Tests runtime des deux fonctions OWNER non déployées.
- Recette complète iPhone/Android/Telegram sur l'origine finale.
- Domaine final, bascule Cloudflare et rollback.
- Contrats fournisseurs, paiements/retraits réels et conformité juridique.

### GO / NO-GO

**NO-GO maintenu pour les migrations et déploiements globaux en production.** Les tests locaux ne prouvent pas la sécurité ni la restaurabilité de la production. Aucun changement de données, solde, rôle, secret, configuration distante, migration ou déploiement n'est autorisé par cette revue.

## 10. Critère de clôture de l'issue #76

L'architecture est considérée revue lorsque :
- les points d'entrée et domaines sont inventoriés ;
- les flux Web/Telegram/backend/base sont documentés ;
- les écarts sont priorisés avec propriétaires et dépendances ;
- la structure cible est validée sans réécriture destructive ;
- les contrats et tests de caractérisation sont définis ;
- chaque simplification est livrée par PR isolée et testée.

Ce document clôt la cartographie initiale documentaire, mais ne prétend pas clôturer les audits de sécurité, la recette fonctionnelle ni la préparation de production.


## 11. Snapshot Supabase en lecture seule — 3 décembre 2026

Ce relevé a été effectué directement sur le projet `gsybqmxspsuvtypmhtwr` avec des appels de lecture seule (métadonnées, catalogues PostgreSQL, inventaire des fonctions et contrôles Supabase). Il actualise les chiffres documentaires antérieurs.

### État et migrations

- Projet `cash-zone` : `ACTIVE_HEALTHY`, région `eu-west-3`, PostgreSQL `17.12.0.002`.
- Historique distant : **26 migrations appliquées**.
- Le dépôt `main` contient **29 migrations** : les trois suivantes restent absentes de l'historique distant et ne sont pas appliquées :
  - `20261202234000_owner_agent_atomic_task_leases.sql`
  - `20261202234500_add_foreign_key_indexes.sql`
  - `20261202235000_owner_architecture_inspector.sql`
- Les tables `public.owner_agent_resource_locks` et `public.owner_agent_concurrency_settings` sont absentes de la production au relevé. La nouvelle migration de plafond réglable ne doit donc pas être considérée comme déployée ni autonome : elle dépend du socle de leases/tâches validé localement.

### Tables, RLS et fonctions SQL

- Le catalogue PostgreSQL retourne **33 tables dans `public`**, toutes avec RLS activé. Les anciens documents qui en comptent 31 sont à actualiser.
- Six tables ont RLS sans policy et aucun privilège de table accordé à `authenticated` au relevé : `ayet_reward_events`, `integration_admin_audit`, `integration_admin_operations`, `prediction_agent_usage`, `private_chat_usage`, `telegram_accounts`. Ce modèle backend-only est cohérent avec l'absence de privilèges clients observée ; ne pas ajouter de policy publique par réflexe.
- Le catalogue retourne **34 fonctions SECURITY DEFINER** dans `public`, dont **27 exécutables par `authenticated`** et **0 par `anon`**. Ce signal Advisor ne prouve pas une faille à lui seul ; chaque signature reste à examiner individuellement avec ACL, search_path, contrôle d'identité et tests positifs/négatifs.
- Les contrôles Supabase signalent également la protection contre les mots de passe compromis désactivée et 19 groupes de politiques permissives multiples. À traiter séparément, sans changement global de grants ou fusion aveugle de policies.

### Edge Functions actives réellement observées

| Fonction | Version active | Vérification JWT |
|---|---:|---|
| `prediction-agent` | 14 | activée |
| `telegram-auth` | 12 | désactivée — vérification HMAC propre au webhook |
| `integration-control-agent` | 9 | activée |
| `private-chat` | 16 | activée |
| `owner-control-agent` | 16 | activée |
| `ayet-rewards` | 11 | désactivée — validation de signature côté serveur |

`owner-agent-worker` et `owner-architecture-inspector` ne figurent pas dans l'inventaire distant actif. Leur présence dans le dépôt et dans la configuration locale ne signifie pas qu'ils sont déployés. Le runtime OWNER distant n'est donc pas aligné sur l'orchestration complète de `main`.

### Décision opérationnelle

**NO-GO production maintenu.** Ne pas appliquer les trois migrations en attente, les migrations du plafond réglable, ni déployer les deux fonctions OWNER absentes avant :
1. replay local complet + pgTAP sur le commit final ;
2. revue des contrats SQL et de toutes les permissions concernées ;
3. tests AAL1/AAL2 et multi-OWNER avec comptes synthétiques ;
4. sauvegarde restaurable et preuve de restauration isolée ;
5. plan de déploiement coordonné et rollback approuvé.

Aucune écriture SQL, migration, modification de secret, rôle, compte, solde, Edge Function ou Worker de production n'a été effectuée pendant ce relevé.
