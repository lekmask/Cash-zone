# CASH ZONE — Périmètre approuvé et revue des dépendances

Date de décision : 5 décembre 2026  
Dépôt : `lekmask/Cash-zone`  
Branche de référence : `main`  
Statut : décision produit approuvée ; suppressions techniques non exécutées tant que leur audit de dépendances n'est pas terminé.

Ce document est la source de vérité pour le périmètre fonctionnel à compter du 5 décembre 2026. En cas de contradiction avec les anciens documents, les décisions ci-dessous prévalent. Elles ne valent pas autorisation de supprimer des données, des tables, des migrations, des journaux ou des actifs de production.

## 1. Fonctionnalités à conserver

1. Telegram Mini App — interface principale de lancement, bot cible `@Czfr65bot`.
2. Profils utilisateurs et authentification sécurisée.
3. Missions rémunérées, avec validation et crédit côté serveur.
4. Vidéos et publicités, rémunération uniquement via événements partenaires vérifiés.
5. Portefeuilles FREE, POKER et REWARD, avec grand livre et historique traçable.
6. Roue de la fortune, tirage serveur et configuration OWNER.
7. Parrainage, commissions uniquement sur revenus vérifiés et attribués.
8. Bonus OWNER de 30 % sur les revenus bruts éligibles réellement encaissés et rapprochés ; définition comptable détaillée requise avant activation.
9. Retraits, sans paiement réel avant sélection, contrat, conformité et tests d'un prestataire.
10. Poker gratuit multijoueur, avec jetons fictifs non convertibles et non retirables.
11. Poker en argent réel dans le périmètre cible, mais désactivé tant que l'avis juridique, l'opérateur autorisé, les pays, KYC/AML, jeu responsable et paiements ne sont pas validés.
12. Contremaître et agents IA, avec autorisations serveur, journalisation et validation humaine pour les actions sensibles.
13. Panel OWNER complet, avec permissions vérifiées côté serveur et journal d'audit.
14. Blomp multi-comptes, sans présumer que des comptes ou identifiants fournisseur sont déjà configurés.
15. Partenaires publicitaires et PPC ; aucune régie n'est déclarée active sans compte approuvé, contrat, callback et rapprochement.
16. Autres jeux de casino dans la vision produit ; aucun jeu ni jeu d'argent n'est activé sans revue réglementaire et intégration autorisée.
17. Liaison avec CENTRAL BLUMP uniquement via une interface/API Supabase explicitement autorisée. CASH ZONE et CENTRAL BLUMP gardent leurs propres dépôts, identités, rôles, secrets et données. Pas de partage direct de base, de clé privilégiée ou de session.

## 2. Fonctionnalités explicitement rejetées

- Applications natives iPhone et Android : hors périmètre. Aucun projet natif, binaire signé ou publication App Store / Google Play n'est requis.
- Deux catalogues de cartes cadeaux : retirés du produit cible. Ne plus développer de catalogue, de commande cadeau ni de parcours de délivrance.

La compatibilité d'affichage sur iPhone et Android reste nécessaire pour la Telegram Mini App : cela ne constitue pas une application native.

## 3. Fonctionnalités en attente — gelées

- Application Web autonome : ne pas créer, publier ou maintenir un parcours produit web indépendant pour le moment. Ne pas supprimer les composants web nécessaires au rendu de la Telegram Mini App.
- Pronostics IA : ne pas exposer ni activer l'expérience utilisateur. Conserver les artefacts et fonctions existants en mode dormant tant que la décision de reprise, les sources et les coûts ne sont pas approuvés.
- Assistant IA utilisateur : ne pas exposer ni activer un assistant destiné aux comptes USER. Cela ne supprime pas le Contremaître, les agents spécialisés ni les outils IA privés strictement réservés au OWNER lorsqu'ils sont nécessaires à l'exploitation.

Une fonctionnalité en attente n'est ni validée, ni supprimée : son état doit être explicite et elle ne doit pas apparaître comme disponible aux utilisateurs.

## 4. Revue des dépendances avant toute suppression

### 4.1 Applications natives iOS / Android

Éléments observés dans la carte du projet du 4 décembre : aucun projet natif, binaire signé ou publication de store dans l'arborescence. L'interface React/Vite est partagée avec l'expérience Telegram et doit rester compatible avec les navigateurs mobiles.

Décision technique :
- retirer uniquement des objectifs de livraison les wrappers natifs, configurations Capacitor/Xcode/Android Studio et processus de publication s'ils existent après inventaire ;
- ne pas retirer les styles responsive, les composants mobiles, les APIs navigateur ni les contrôles Telegram WebApp ;
- aucun actif natif ne sera supprimé avant recherche de références, dépendances npm, workflows, secrets et éventuels artefacts de publication.

### 4.2 Cartes cadeaux

État Supabase observé en lecture seule le 5 décembre :
- `gift_catalogs` : 0 ligne ;
- `gift_cards` : 0 ligne ;
- `gift_orders` : 0 ligne.
Les trois tables sont présentes et protégées par RLS. Le dépôt contient des migrations liées aux achats et à la validation de catalogue, notamment `20261202075627_require_auth_for_missions_and_gifts.sql` et la migration canonique `20261204175709_validate_active_gift_catalog_purchase.sql` (le doublon local strictement identique a été archivé hors du dossier des migrations). Le cahier des charges, le registre d'intégrations et l'interface contiennent également des références au domaine cadeaux.

Décision technique :
- masquer / désactiver le parcours utilisateur et les commandes cadeaux dans une modification ciblée, après vérification de toutes les références frontend, routes, imports, composants OWNER, RPC, Edge Functions, tests et notifications ;
- conserver les tables, contraintes, politiques RLS, migrations, fonctions, journaux et historiques en place pendant cette phase ;
- ne pas supprimer les tables, ne pas réécrire les anciennes migrations, ne pas supprimer de lignes et ne pas modifier les portefeuilles ;
- les zéros observés aujourd'hui ne constituent pas une autorisation de destruction future : refaire le contrôle juste avant toute migration destructive ;
- une éventuelle suppression de schéma nécessitera une sauvegarde restaurable, une preuve qu'aucune donnée n'a été créée depuis le relevé, une analyse des clés étrangères et fonctions dépendantes, une migration séparée et une procédure de rollback.

### 4.3 Données et actifs à préserver sans exception

Le relevé Supabase en lecture seule a observé notamment :
- `profiles` : 2 lignes ;
- `wallets` : 3 lignes ;
- `transactions` : 4 lignes ;
- `compliance_settings` : 1 ligne ;
- `poker_provider_settings` : 1 ligne ;
- `owner_agent_tasks` : 1 ligne ;
- `telegram_accounts` : 1 ligne ;
- `ai_agent_registry` : 56 lignes ;
- `ai_agent_permission_grants` : 618 lignes ;
- `ai_agent_assistant_links` : 27 lignes ;
- `owner_telegram_links` : 1 ligne ;
- `owner_account_members` : 1 ligne ;
- `owner_agent_messages` : 2 lignes.

Ces volumes sont des instantanés, pas des compteurs permanents. Préserver tous les comptes, profils, identités, soldes, transactions, paramètres, rôles, permissions, tâches, messages, journaux, fichiers, secrets et historiques réels. Aucun reset, truncate, drop, purge, changement de rôle ou écriture de solde n'est autorisé par cette décision de périmètre.

## 5. Dépendances transversales à ne pas casser

- Telegram Mini App dépend du frontend React/Vite, du SDK Telegram WebApp, de `telegram-auth`, de la validation serveur de `initData`, du bot et des URL de lancement.
- Les profils, missions, vidéos rémunérées, roue, parrainage, portefeuilles, bonus OWNER et retraits partagent Auth, RLS, les transactions et des fonctions serveur. Ne pas retirer de code de portefeuille ou de ledger en retirant un écran.
- Le poker gratuit et le poker réel partagent des adaptateurs et paramètres ; conserver la séparation stricte des modes et le verrou réel par défaut.
- Le Contremaître et les agents IA dépendent des registres, permissions, tâches, workers, MFA/AAL2, journaux et stockage Blomp. Ne pas désactiver les assistants OWNER au motif que l'assistant USER est en attente.
- CENTRAL BLUMP reste un système séparé. La liaison doit utiliser une API/Edge Function limitée, avec authentification, autorisation et audit. Pas de couplage direct aux tables internes de l'autre projet.
- Les partenaires publicitaires dépendent de callbacks signés, d'événements idempotents, de plafonds antifraude et de rapprochement ; les espaces de démonstration restent désactivés.

## 6. Plan d'exécution sûr

1. Conserver ce document comme référence produit.
2. Faire un inventaire exhaustif des imports, routes, menus, composants, migrations, fonctions SQL/Edge, tâches planifiées, tests, workflows, variables et intégrations liés aux trois éléments rejetés ou gelés.
3. Établir un graphe de dépendances et identifier les composants partagés avec les fonctionnalités conservées.
4. Faire une sauvegarde vérifiée et restaurable avant toute modification de schéma.
5. Première passe non destructive : masquer / désactiver uniquement les écrans et parcours explicitement rejetés, avec tests de non-régression des fonctionnalités conservées.
6. Deuxième passe éventuelle : archiver le code devenu orphelin dans une PR séparée. Ne pas supprimer les migrations historiques.
7. Une suppression physique de données ou de schéma exige une approbation distincte, un diff SQL relu, une sauvegarde restaurée en environnement isolé et un rollback testé.
8. Exécuter build, tests unitaires, contrôles RLS, tests d'intégration et tests sur Telegram iPhone/Android avant toute fusion.
9. Ne pas déployer en production ni activer un fournisseur, paiement ou jeu d'argent dans le cadre de cette mise à jour documentaire.

## 7. Critères d'acceptation du périmètre

- Telegram Mini App, profils, missions, vidéos/publicités, portefeuilles, roue, parrainage, bonus OWNER, retraits, poker gratuit, agents IA OWNER, panel OWNER, Blomp et liaison CENTRAL BLUMP restent dans le périmètre.
- Le poker argent réel et les autres jeux de casino restent verrouillés tant que les autorisations et fournisseurs ne sont pas validés.
- Aucun parcours cadeau ni application native ne fait partie du produit cible.
- L'application Web autonome, les pronostics IA et l'assistant USER restent en attente et ne sont pas présentés comme actifs.
- Aucun solde, transaction, profil, rôle, permission, identité ou historique réel n'est modifié ou supprimé.
- Les fonctionnalités conservées passent leurs tests de non-régression avant fusion et publication.

## 8. Sources d'audit consultées

- `docs/PROJECT-MAP.md` — carte du projet et état opérationnel.
- `docs/CAHIER-DES-CHARGES.md` — spécification fonctionnelle antérieure, à interpréter selon le présent arbitrage.
- `docs/integrations/README.md` — registre des partenaires.
- Arborescence GitHub `main`, inventaire de `src/`, `supabase/functions/` et `supabase/migrations/`.
- Relevé Supabase en lecture seule du 5 décembre 2026 : état projet actif, 45 tables publiques avec RLS ; lignes listées ci-dessus.

Ce document ne certifie pas que toutes les fonctionnalités conservées sont déjà opérationnelles. La présence d'un écran, d'une table ou d'une fonction ne remplace pas un test de bout en bout.
