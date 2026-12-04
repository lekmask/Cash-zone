# CASH ZONE — Ordre opérationnel global du 4 décembre 2026

Ce document formalise les consignes OWNER les plus récentes. Il complète la gouvernance existante ; il ne remplace ni les contrôles de sécurité ni les validations OWNER.

## Mandat

Mettre à niveau l'ensemble du projet CASH ZONE et rendre réellement opérationnels les agents IA, les agents classiques et les Workers. Le travail ne se limite pas à l'interface ni à l'audit des boutons.

Les agents concernés doivent exécuter leurs missions dans les limites de leurs permissions. L'assistant technique ne doit pas se substituer aux agents ni prétendre qu'ils ont travaillé sans preuve d'exécution.

## Autorité et orchestration

- OWNER ROOT conserve l'autorité finale.
- Le Contremaître principal (`owner-control-agent`) reçoit les demandes OWNER, établit les priorités, distribue lui-même les sous-missions aux spécialistes, contrôle leurs livrables et consolide les résultats.
- Le Contremaître adjoint et les agents spécialistes rendent compte selon la hiérarchie du registre.
- Aucun intervenant externe à cette hiérarchie ne distribue directement les sous-missions aux spécialistes.
- Un message `QUEUED` ne prouve ni lecture, ni prise en charge, ni exécution.
- Un agent n'est annoncé `ACTIVE` qu'après une exécution réelle, des journaux corrélés, un résultat vérifiable et des tests positifs/négatifs réussis.

## Coordination des deux iPhone de test

- **iPhone SE : appareil principal** pour les parcours fonctionnels et la recette OWNER.
- **iPhone 13 : appareil secondaire** pour les vérifications croisées, la compatibilité et les tests de non-régression.
- Aucune interaction vocale entre les deux appareils. Les échanges de travail doivent être structurés et traçables.
- Les deux appareils ne doivent jamais modifier simultanément le même fichier, la même ressource ou la même tâche.
- Chaque appareil reçoit un périmètre distinct et des identifiants de test dédiés. Les verrous de ressources, branches isolées et clés de tâche idempotentes empêchent les doublons.
- Une phase de tests d'intégration commune intervient après la fin des deux périmètres. Les défauts détectés sont corrigés puis retestés avant la publication.

## Périmètre obligatoire

1. Gouvernance, registre, hiérarchie, assistants et permissions des agents.
2. Contremaître principal et adjoint : réception des demandes, distribution des missions, suivi, consolidation et remontée des blocages.
3. Agents IA spécialistes : missions réelles, preuves, erreurs, retries, limites de concurrence et remontée hiérarchique.
4. Agents classiques déterministes : workflows, contrôles et tâches réellement exécutables.
5. Workers Supabase et Cloudflare : déclenchement, authentification, files, leases, idempotence, verrous, résultats et observabilité.
6. Interface OWNER : commandes, boutons, onglets, formulaires, statuts, accusés de réception, historique et flux Realtime.
7. Mémoire : persistance, récupération, cloisonnement, droits et tests de restauration.
8. Intégrations, CI, déploiement, monitoring, documentation et procédures de retour arrière.

## Ordre de réalisation

1. **Sécurité OWNER** : vérifier le vrai compte OWNER et l'authentification AAL2. Ne jamais contourner MFA ni réduire les contrôles pour faire passer un test.
2. **Inventaire et synchronisation** : rapprocher manifeste Git, registre Supabase, migrations, permissions, fonctions déployées, Workers et interface. Corriger les écarts sans supprimer l'existant.
3. **Orchestration réelle** : faire en sorte que le Contremaître reçoive les missions, sélectionne les spécialistes, crée les sous-missions, applique les verrous, suive les états et consolide les preuves.
4. **Exécution contrôlée** : raccorder les outils autorisés aux agents avec contrôle serveur de permission à chaque action, scopes minimaux, approbation OWNER fraîche pour les opérations sensibles et journal d'audit.
5. **Workers** : connecter les files, les déclencheurs, les reprises, les timeouts, les résultats et les notifications ; prouver qu'un Worker prend et termine une tâche.
6. **Mémoire** : réparer et tester le stockage conformément au choix OWNER : serveur FTP, de préférence SFTP sécurisé. Supabase reste utilisable pour les comptes, index et métadonnées. Ne pas remplacer le stockage FTP/SFTP par Blomp, MEGA ou un autre fournisseur sans accord explicite.
7. **Tests sur appareils** : l'iPhone SE réalise le parcours principal ; l'iPhone 13 effectue le parcours secondaire sans chevauchement. Après les deux, exécuter les tests d'intégration, de sécurité, de régression et de reprise.
8. **Corrections** : traiter les échecs, rejouer les scénarios concernés et conserver les preuves.
9. **Publication ciblée** : publier les agents IA, les agents classiques et les Workers après validation. Ne pas assimiler cette publication au déploiement complet du site ou à une publication de fonctionnalités non demandée.

## Critères de preuve

Pour chaque agent et Worker, conserver au minimum :
- identifiant de mission et clé idempotente ;
- agent/Worker réellement exécutant et parent hiérarchique ;
- état avant/après, horodatages, tentative et lease ;
- permissions vérifiées côté serveur ;
- résultat structuré, erreurs et journaux corrélés ;
- tests positifs, négatifs, concurrence, reprise et non-régression ;
- version/empreinte du code effectivement déployé.

Les statuts `CONFIGURED`, `PLANNED`, `QUEUED` ou `ACTIVE` pris isolément ne constituent pas une preuve d'exécution.

## État de référence observé le 4 décembre 2026

- Projet Supabase `gsybqmxspsuvtypmhtwr` : `ACTIVE_HEALTHY`.
- Registre Supabase : 49 entrées `AI_SPECIALIST` en `CONFIGURED` ; 7 entrées `AUTOMATION`, dont 4 `ACTIVE`, 1 `CONFIGURED` et 2 `PLANNED`.
- Edge Functions recensées comme déployées : 10. Les fonctions `memory-cloud`, `owner-research-worker` et `offerwall-gg-rewards` présentes dans la configuration du dépôt ne figurent pas dans l'inventaire runtime relevé ; leur absence doit être confirmée et résolue avant de les annoncer publiées.
- La mission d'audit `f76b445e-53e9-46dc-b3f0-492ef7f3a98d` est toujours `REQUESTED`, avec `attempt_count=0`, sans `started_at` ni résultat. Les deux messages associés sont `QUEUED`.
- Le code déployé du Contremaître effectue une orchestration de rapports IA consultatifs ; ses consignes indiquent explicitement que les agents sont en lecture seule et ne disposent pas d'outils d'exécution. Il ne faut donc pas confondre consultation de spécialistes par modèle et exécution de missions par des agents outillés.
- Le Worker OWNER vérifie OWNER + AAL2, le drapeau serveur `OWNER_AGENT_ENABLED`, la permission `automation.workflow.run`, l'inspection d'architecture et la file de tâches. Le profil `automation` est encore `PLANNED` dans le registre observé : le Worker ne doit pas être considéré comme pleinement opérationnel tant que ces prérequis et un cycle réel de tâche ne sont pas prouvés.
- La table `auth.mfa_factors` ne contient aucun facteur pour l'OWNER concerné lors du contrôle du 4 décembre. L'authentification AAL2 reste donc un prérequis utilisateur à configurer ; aucun contournement n'est autorisé.
- Le code du Worker appelle encore `/functions/v1/ai-memory`, alors que cette fonction ne figure pas dans l'inventaire runtime. Le code source de `memory-cloud` configure directement le fournisseur Blomp (endpoint S3 compatible, variables `BLOMP_*`). Cela contredit le choix OWNER FTP/SFTP et doit être corrigé avant tout déploiement mémoire. Ne pas déployer cette implémentation Blomp en l'état.
- Le dernier contrôle qualité et le déploiement GitHub Pages réussis prouvent la publication du frontend, pas le déploiement ni l'exécution de tous les agents et Workers.
- Le workflow CI contient un hook d'inspection serveur qui a été ignoré lorsque ses secrets dédiés n'étaient pas configurés. La réussite du job ne prouve donc pas que cet inspecteur a reçu le rapport CI.

## Garde-fous non négociables

- Ne pas désactiver AAL2, RLS, JWT, vérifications de permissions, verrous ou journaux pour accélérer.
- Ne pas exposer de secrets dans le frontend, les journaux ou les conversations.
- Ne pas modifier les soldes, paiements, retraits, règles réglementaires, IAM ou secrets sans approbation OWNER explicite.
- Ne pas supprimer ni remplacer les composants existants sans inventaire, compatibilité démontrée et plan de retour arrière.
- Toute publication est précédée d'une validation CI, de tests runtime et d'une vérification des versions effectivement déployées.
