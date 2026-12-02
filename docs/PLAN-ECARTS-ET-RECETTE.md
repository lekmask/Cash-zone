# CASH ZONE — Plan d'écarts, corrections et recette

Date : 2 décembre 2026  
Référence fonctionnelle : [CAHIER-DES-CHARGES.md](./CAHIER-DES-CHARGES.md)  
Branche de travail : `fix/root-files-audit-2026-12-02`

> Ce document est un plan d'exécution et de validation. Les statuts « présent » ou « préparé » ne valent pas recette. Aucune donnée, aucun solde, aucune transaction, aucun rôle ni aucune migration de production ne doit être modifié dans le cadre de ce plan sans revue spécifique et autorisation explicite.

## 1. État de départ constaté

- Application React/Vite présente ; scripts disponibles : `build`, `check:ci`, `audit:dependencies`, `supabase:check`, `supabase:migrations:verify`.
- Supabase : 26 migrations distantes recensées ; 6 Edge Functions actives.
- RLS activé sur les 31 tables publiques recensées lors de l'inventaire.
- Contrôles d'intégrité précédents : aucun solde négatif, portefeuille dupliqué, portefeuille orphelin, profil orphelin, référence de transaction dupliquée ou montant de retrait non positif détecté.
- Le mode poker argent réel et le fournisseur de paiement réel sont désactivés dans la configuration contrôlée.
- Le verrou de migration est volontairement actif : les versions distantes et les fichiers locaux doivent être rapprochés avant toute commande de migration.
- Les intégrations publicitaires, retraits réels, cartes cadeaux réelles, poker réel et publication Telegram/native ne sont pas considérés comme opérationnels sans recette et preuve du fournisseur.

## 2. Matrice d'écarts priorisée

| Priorité | Domaine | État actuel | Travail requis | Critère de sortie |
|---|---|---|---|---|
| P0 | Build / écran noir | Application présente, recette navigateur à confirmer | Reproduire sur Preview ; inspecter erreurs console, imports, variables publiques, routes et états d'erreur | Build propre ; aucun écran noir silencieux ; erreur exploitable si configuration absente |
| P0 | CI et dépendances | Scripts présents ; workflow exact à inventorier | Vérifier tous les workflows existants, versions Node/npm, lockfile, tests, audit et permissions minimales | CI passe sur PR ; aucun secret requis pour les tests de build |
| P0 | Migrations | 26 versions distantes ; correspondance locale non certifiée | Comparer chaque version, contenu et checksum ; établir une table locale↔distante ; détecter trous, doublons et migrations divergentes | Rapport signé ; vérification automatisée ; verrou conservé tant que tout n'est pas réconcilié |
| P0 | RLS / fonctions SQL | RLS activé ; alertes d'audit déjà relevées | Cartographier policies, rôles, SECURITY DEFINER, search_path, grants et usages ; distinguer tables backend-only | Tests USER/OWNER passent ; aucune policy supprimée sans preuve d'inutilité |
| P0 | Auth / OWNER | Auth et rôles présents | Tester signup, confirmation, login, refresh, logout, reset ; confirmer OWNER côté base et environnement | Parcours reproductibles ; USER refusé sur endpoints OWNER |
| P0 | Secrets / configuration | Configuration de plusieurs services requise | Vérifier secrets GitHub/Supabase/Cloudflare sans afficher leurs valeurs ; interdire secrets dans VITE_ et bundles | Aucun secret serveur dans dépôt, logs ou artefacts client |
| P1 | Missions | Tables et validations prévues ; table missions vide lors du contrôle | Tester création, soumission, approbation/refus et crédit serveur unique | Crédit atomique, idempotent et audité ; aucune mission fictive présentée comme rémunérée |
| P1 | Roue | Tables/configuration présentes | Tester période quotidienne, tirage serveur, total probabilités = 100 %, concurrence, fuseau et rejeu | Un seul tirage admissible ; crédit atomique ; configuration invalide refusée |
| P1 | Portefeuilles | FREE/POKER/REWARD présents | Tester toutes mutations via RPC, concurrence, précision, historique et isolation | Aucune mutation client directe ; solde et grand livre cohérents |
| P1 | Parrainage | Code et rattachement présents | Tester attribution unique, auto-parrainage, abus, événements annulés et taux | Taux et base approuvés avant activation ; commission calculée une fois |
| P1 | Bonus OWNER 30 % | Règle documentée, base comptable incomplète | Définir sources éligibles, brut encaissé, taxes, remboursements, frais, chargebacks et période | Calcul traçable sur revenus encaissés uniquement ; aucun crédit fondé sur simulation |
| P1 | Vidéos / publicité | AYET callback actif ; partenaire et contrat non validés | Tester signature, horodatage, idempotence, doublon, chargeback, plafonds et rapprochement | Intégration uniquement après contrat et test réel de postback ; sinon fonctionnalité indisponible |
| P1 | Cadeaux | Structures présentes ; fournisseurs non confirmés | Vérifier les deux catalogues, disponibilité pays, prix, stock, commande et délivrance | Aucun débit sans commande atomique et délivrance vérifiable |
| P1 | Retraits | Structures et gate de conformité présents ; paiement réel non validé | Tester demande, seuil, solde, KYC, approbation distincte du paiement, statut prestataire et rapprochement | Aucun statut « payé » sans preuve prestataire ; pas de paiement réel avant contrat/conformité |
| P2 | Agent de pronostics | Edge Function active | Tester clé serveur, modèle, sources, quotas, erreurs, coût et journalisation | Aucune clé dans navigateur ; sources/dates visibles ; aucune garantie de résultat |
| P2 | Assistant OWNER | Edge Function active, accès OWNER contrôlé | Tester MFA/role, quotas, refus USER et caractère lecture seule | Pas de mutation ni déploiement sans flux d'approbation séparé |
| P2 | Telegram | Auth Telegram serveur présente | Tester bot, domaine Mini App, initData, expiration, liaison compte et retour utilisateur | Mini App testée sur Telegram réel et domaine autorisé |
| P2 | iOS / Android | Architecture cible documentée | Vérifier wrapper Capacitor, permissions, build et tests appareils | Builds installables et parcours authentification vérifiés |
| P2 | Cloudflare | Worker cible documenté ; recette à confirmer | Vérifier liaison dépôt, variables, build, preview, production protégée et rollback | Déploiement test sur commit exact ; validation humaine avant production |
| P3 | Poker gratuit | Schéma et modes de démonstration présents ; fournisseur non configuré | Valider règles, multijoueur, synchronisation, anti-triche et séparation des portefeuilles | Mode fictif clairement étiqueté, isolé et testé |
| BLOQUÉ | Poker argent réel | Désactivé | Étude juridique, fournisseur licencié, KYC/AML, âge, géorestriction, jeu responsable et autorisations | Rester désactivé jusqu'à preuves réglementaires et contractuelles |

## 3. Fichiers et zones à examiner

### Frontend
- `src/App.jsx`, `src/main.jsx`, feuilles de style et composants importés.
- Configuration Vite, `index.html`, gestion des routes, états de chargement et erreurs.
- Écrans d'authentification, missions, roue, portefeuilles, profil, OWNER, gains et intégrations.
- Contrôle que les fonctionnalités non opérationnelles portent un statut explicite « en préparation » / « indisponible ».

### Dépendances et CI
- `package.json`, lockfile npm, scripts.
- Tous les fichiers `.github/workflows/*` (ne pas supposer un nom de workflow).
- Scripts `scripts/*`, configuration Node et permissions GitHub Actions.
- Vérifier les actions tierces, versions épinglées, permissions minimales, artefacts et conditions de déploiement.

### Supabase
- `supabase/config.toml`, `supabase/migrations/*`, scripts de vérification/push/bundle.
- Toutes les Edge Functions et leurs paramètres `verify_jwt`.
- Tables, RLS, policies, grants, fonctions SECURITY DEFINER, triggers, index et clés étrangères.
- Ne pas exécuter `setup.sql` sur la base existante. Ne pas contourner le verrou de `supabase:push`.

### Cloudflare / Telegram / IA
- Configuration Worker, workflows et variables d'environnement.
- Vérification cryptographique Telegram et callbacks AYET.
- Agents IA : authentification, quotas, budget, stockage, sources et gestion d'erreur.
- Aucun secret dans le frontend, les fichiers suivis ou les sorties CI.

## 4. Plan d'exécution

### Lot A — Stabilisation non destructive (P0)
1. Capturer l'état du dépôt, branche et commit de départ.
2. Inventorier les workflows, scripts, lockfile, fichiers racines et dépendances.
3. Exécuter build, tests disponibles, contrôles statiques et audit de dépendances.
4. Reproduire l'écran noir sur un déploiement Preview ; corriger uniquement les causes reproductibles.
5. Contrôler variables d'environnement et imports ; ajouter des états d'erreur visibles plutôt qu'un écran vide.
6. Cartographier intégralement l'historique des migrations sans modifier la base.
7. Conserver le verrou de migration jusqu'à validation complète.

### Lot B — Sécurité et parcours essentiels (P0/P1)
1. Construire une matrice de tests RLS pour USER, OWNER, utilisateur anonyme et service serveur.
2. Auditer les fonctions SECURITY DEFINER et leurs privilèges.
3. Vérifier les fonctions de portefeuille et d'attribution de récompense pour atomicité et idempotence.
4. Tester authentification et compte OWNER dans le bon projet et sur Preview.
5. Corriger les défauts confirmés dans des commits séparés, sans toucher aux données de production.

### Lot C — Fonctionnalités cœur (P1)
1. Recetter missions, roue, portefeuille, parrainage et commandes cadeaux en environnement isolé.
2. Ajouter des tests de non-régression et scénarios de concurrence/rejeu.
3. Finaliser les décisions métier encore ouvertes dans le cahier des charges avant activation.
4. Maintenir les services externes en mode indisponible tant que les contrats et callbacks ne sont pas validés.

### Lot D — Intégrations et plateformes (P2)
1. Tester Telegram Mini App avec le bot et domaine définitifs.
2. Tester les agents IA avec clés serveur, budgets et quotas.
3. Valider Cloudflare Preview et le rollback.
4. Évaluer les builds iOS/Android et les tests appareils.

### Lot E — Lancement conditionnel (P3/BLOQUÉ)
1. Valider le poker gratuit fictif séparément.
2. Obtenir avis juridique, autorisations et fournisseur licencié avant toute fonction de jeu d'argent.
3. Exiger une recette globale et une approbation explicite avant production.

## 5. Commandes de contrôle locales / CI

À exécuter dans l'environnement du dépôt, avec Node conforme à `engines` :

```bash
node --version
npm --version
npm ci
npm run build
npm run check:ci
npm run audit:dependencies
npm run supabase:check
npm run supabase:migrations:verify
```

Les commandes Supabase ci-dessus doivent rester des contrôles en lecture seule. Ne pas exécuter `supabase:push`, `supabase:deploy`, `supabase:repair:sql` ou un script d'initialisation sur la production pendant cet audit.

## 6. Critères d'acceptation globaux

- Build propre et CI réussie sur la branche de travail.
- Preview du commit attendu accessible sur iPhone, Android et desktop.
- Aucun écran noir silencieux.
- Authentification et séparation des données testées avec au moins deux comptes de test.
- USER ne peut accéder aux actions OWNER.
- Crédits, débits, roue, missions et commissions testés contre doublons et concurrence.
- Aucune clé serveur dans le bundle client, le dépôt ou les logs.
- Migrations locales/distantes rapprochées sans altération de schéma ni de données.
- Fournisseurs externes réellement testés avant d'afficher leurs fonctions comme disponibles.
- Sauvegarde et restauration testées avant toute migration ou mise en production.
- Production uniquement après approbation de recette, sauvegarde et vérification du commit déployé.

## 7. Décisions métier à obtenir avant activation

- Sens exact du facteur FREE/POKER = 2, unités et limites.
- Taux de parrainage et base de calcul (revenu brut/net, annulations, frais).
- Définition comptable des revenus bruts éligibles au bonus OWNER 30 %.
- Moyens de retrait, seuils, frais, délais et pays.
- Fournisseurs et contenu des deux catalogues cadeaux.
- Missions, preuves, récompenses et budgets.
- Probabilités, montants, fréquence et budget de la roue.
- Pays de lancement, prestataires publicitaires, domaine final et coûts récurrents.
- Conditions juridiques et fournisseur poker ; aucune activation réelle par défaut.

## 8. Journal d'exécution

| Date | Action | Résultat |
|---|---|---|
| 2026-12-02 | Comparaison cahier des charges / dépôt / Supabase | Écarts consignés ; aucun changement de données ou de configuration Supabase |
| 2026-12-02 | Ajout du présent plan sur la branche de travail | À confirmer par le commit GitHub |

