# CASH ZONE — Orchestration multi-agents et fils de travail

Mise à jour : 2026-12-03
Dépôt : https://github.com/lekmask/Cash-zone
Projet Supabase : `gsybqmxspsuvtypmhtwr` (production protégée)
Branche de coordination initiale : `chore/local-supabase-migration-test-2026-12-03`

## Objectif
Découper le programme CASH ZONE en chantiers autonomes, avec un orchestrateur, des livrables explicites et des barrières de sécurité communes. Les chantiers peuvent être suivis dans des conversations séparées ou dans GitHub Issues. Cette documentation ne prétend pas démarrer des agents autonomes en arrière-plan : les outils/agents disponibles doivent être connectés et autorisés avant toute exécution.

## Règles communes non négociables
1. Un chantier = une branche dédiée ou une PR isolée ; ne pas éditer les mêmes fichiers simultanément.
2. Chaque agent commence par lire l'état réel du dépôt et les décisions déjà prises ; aucune reconstruction à zéro sans justification.
3. Pas de modification des comptes, rôles OWNER, soldes, transactions, KYC, âge, retraits ou données utilisateur.
4. Aucun secret dans le code, les logs, les tickets ou les conversations. Utiliser uniquement des gestionnaires de secrets.
5. Pas de migration ou déploiement production sans revue humaine, sauvegarde restaurable, dry-run, tests et plan de retour arrière.
6. Pas de poker en argent réel, dépôts ou paiements réels en France tant que la validation réglementaire et le partenaire autorisé ne sont pas établis.
7. Chaque livraison inclut : objectif, fichiers modifiés, tests réellement exécutés, résultats, risques, liens PR et plan de retour arrière.
8. En cas de conflit, l'orchestrateur bloque les changements concurrents, compare les diffs et désigne un seul propriétaire de fichier.
9. Les agents proposent des actions ; les opérations irréversibles restent soumises à approbation explicite.

## Organisation des fils de travail

| ID | Rôle / fil | Périmètre | Livrable attendu | Dépendances |
|---|---|---|---|---|
| CZ-00 | Orchestrateur / Chef de projet | Priorités, dépendances, conflits, arbitrage, état général | Tableau de bord, décisions, ordre des PR | Tous les fils |
| CZ-01 | Architecture & dépôt | Structure racine, modules, contrats API, dette technique | Cartographie A→Z, architecture cible, plan de simplification | CZ-00 |
| CZ-02 | GitHub & CI/CD | Branches, workflows, checks, PR, Pages/Cloudflare | CI fiable, PR petites, publication vérifiée | CZ-01 |
| CZ-03 | Supabase & données | Schéma, migrations, RLS, RPC, Storage, Auth | Inventaire, tests local/staging, rapport SQL | CZ-01, CZ-04 |
| CZ-04 | Sécurité & conformité technique | Secrets, IAM, MFA, JWT, anti-fraude, permissions | Matrice de menaces, corrections minimales, tests d'accès | CZ-03 |
| CZ-05 | Backend & intégrations | Edge Functions, Telegram, AYET, partenaires, quotas | Contrats d'API, tests d'intégration, gestion erreurs | CZ-03, CZ-04 |
| CZ-06 | Frontend & expérience | React/Vite, responsive, navigation, accessibilité, états d'erreur | Parcours validés sur mobile/desktop et composants cohérents | CZ-01, CZ-05 |
| CZ-07 | Agents IA & automatisations | Agent OWNER, sous-agents, tâches, quotas, observabilité | Orchestrateur borné, rôles spécialisés, audit des actions | CZ-04, CZ-05 |
| CZ-08 | Qualité & tests | Build, tests unitaires/intégration, smoke, non-régression | Rapport reproductible, bugs classés, critères GO/NO-GO | Tous |
| CZ-09 | Produit & économie | Missions, vidéos, parrainage, roue, cadeaux, wallet, commissions OWNER | Spécifications métier et tests de calcul | CZ-03, CZ-04 |
| CZ-10 | Déploiement & exploitation | Environnements, monitoring, sauvegardes, rollback, coûts | Runbook, alertes, procédure de restauration | CZ-02, CZ-03, CZ-04 |
| CZ-11 | Conformité jeux & paiements | Périmètre poker démo, partenaire agréé, KYC/AML, géoblocage | Avis de conformité et critères d'activation | CZ-04, CZ-09 |

## Priorités adaptées à l'état actuel
### P0 — sécuriser et rendre les tests reproductibles
- Faire tourner le workflow Supabase local de la PR #83 et corriger ses erreurs éventuelles.
- Vérifier l'inventaire exact des migrations : le snapshot de production contient 26 versions et le dépôt doit être comparé à nouveau avant toute migration annoncée comme nouvelle.
- Compléter les tests d'isolation RLS avec deux comptes jetables ; si aucun compte de test n'est disponible, documenter le blocage plutôt que simuler un résultat.
- Revoir chaque fonction SECURITY DEFINER et les grants ; ne pas révoquer en bloc.
- Vérifier les sauvegardes et effectuer une restauration dans un environnement isolé avant toute évolution de production.
- Conserver le verrou `CASH_ZONE_MIGRATIONS_RECONCILED` et le NO-GO de migration production.

### P1 — stabiliser les fonctions et l'expérience
- Vérifier les six Edge Functions, JWT/HMAC, quotas, secrets et tests fonctionnels.
- Valider les parcours d'inscription, connexion, profil, missions, vidéos, parrainage, roue, cadeaux et wallet.
- Vérifier qu'aucune clé service_role/sb_secret n'est présente dans le bundle frontend.
- Établir la source de vérité pour les paramètres métier : commission OWNER sur revenus bruts, conversion FREE/POKER 2:1, poker réel désactivé en France.

### P2 — orchestration et amélioration produit
- Définir les contrats d'outils de chaque agent, ses permissions, quotas, journaux et limites.
- Prévoir une file de tâches avec verrouillage/leases, priorités, reprises idempotentes et déduplication.
- Séparer planification, exécution, revue et approbation ; aucun agent ne déploie ni ne touche aux fonds de lui-même.
- Relier Telegram Mini App, web et futurs clients mobiles au même backend après validation des parcours web.

## Contrat de travail pour chaque fil spécialisé
Copier ce brief dans le fil correspondant :

> Tu es le responsable du chantier [ID / NOM] de CASH ZONE. Travaille uniquement sur ton périmètre. Commence par lire le dépôt et les décisions de référence. Ne présume jamais qu'un contrôle a réussi : exécute-le ou indique clairement qu'il reste à faire. Ne modifie pas les données de production, les soldes, les rôles OWNER, KYC, retraits, secrets ou paramètres de jeu réel. Travaille sur une branche dédiée, limite le diff, ajoute des tests, documente les fichiers modifiés et ouvre une PR. Signale immédiatement les dépendances, conflits et blocages à CZ-00. N'effectue aucun déploiement ni changement irréversible.

## Cadence de coordination
- Début : chaque fil publie son état initial, risques et fichiers possédés.
- Pendant : mise à jour après chaque étape testée ; un seul propriétaire par fichier.
- Fin : PR + tests + limites + décision GO/NO-GO.
- Orchestrateur : fusionne les résultats dans une synthèse et ordonne les PR selon les dépendances.

## Tableau de suivi initial
| Chantier | État initial |
|---|---|
| CZ-00 Orchestration | Plan créé ; coordination multi-fils à activer |
| CZ-01 Architecture | Audit à consolider |
| CZ-02 GitHub/CI | Workflows existants ; tests locaux migrations proposés dans PR #83 |
| CZ-03 Supabase | 26 migrations distantes au snapshot ; staging/restore/dry-run non validés |
| CZ-04 Sécurité | Revue grants/RLS/SECURITY DEFINER et tests multi-comptes à poursuivre |
| CZ-05 Backend | Six Edge Functions inventoriées ; tests fonctionnels/secrets à vérifier |
| CZ-06 Frontend | Parcours réels multi-appareils à tester |
| CZ-07 Agents IA | Capacités/permissions à auditer avant d'activer des agents exécutants |
| CZ-08 Qualité | CI historique positive ; nouveau workflow migrations à exécuter |
| CZ-09 Produit | Règles métier à formaliser en tests |
| CZ-10 Exploitation | Sauvegarde/restauration et monitoring à valider |
| CZ-11 Conformité | Poker réel reste désactivé en France |

## Décision actuelle
**NO-GO pour migrations et déploiement global en production.** La priorité est de faire exécuter et relire les tests isolés, de prouver une restauration et de terminer les contrôles d'accès. Les environnements locaux/éphémères ne doivent jamais être présentés comme une validation de production.


## Mise à jour du suivi — 3 décembre 2026
- PR #82 est fusionnée dans main : stabilisation de la racine, documentation et CI étendue.
- PR #83 remplace l'ancienne PR #74 fermée ; elle est rebasée sur le main actualisé.
- Le replay complet des 29 migrations et les trois suites pgTAP ont réussi sur le commit équivalent de l'ancienne branche (runs #46993206302 et #46994028460). La PR #83 doit confirmer ces résultats sur son propre commit avant fusion.
- Production Supabase reste à 26 migrations ; trois migrations locales sont en attente. Aucun SQL n'a été appliqué à la production.
- Le Worker Cloudflare cash-zone reste à la version 26, 100 % du trafic ; aucun déploiement Worker n'a été déclenché par ces changements de documentation/CI.
- Les chantiers sécurité, sauvegarde/restauration, tests multi-comptes, recette iPhone/Telegram et conformité restent ouverts.
