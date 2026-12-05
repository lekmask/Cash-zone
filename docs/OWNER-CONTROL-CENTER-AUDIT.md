## 0. Cahier des charges — périmètre obligatoire validé par le propriétaire

Décision du propriétaire : **toutes les fonctions recensées dans le présent audit font partie du cahier des charges de l'OWNER CONTROL CENTER**. Elles ne constituent pas une liste facultative d'idées. Elles doivent être planifiées, développées, intégrées à l'interface Telegram Mini App et testées jusqu'à leur recette.

Cela comprend l'ensemble des éléments des sections 2 à 8, notamment :
- toutes les fonctions existantes à préserver et à rendre cohérentes dans le centre unifié ;
- tous les écarts du tableau de la section 3 ;
- toutes les priorités P0, P1, P2 et P3, sans supprimer les éléments de moindre priorité ;
- le contrat de données de surveillance et les états de santé explicites ;
- les garde-fous de sécurité, de confidentialité, de validation OWNER, de sauvegarde et de non-régression ;
- les limites de l'audit et les vérifications requises avant de déclarer un service opérationnel.

**Règle de livraison :** chaque ligne du cahier des charges doit être suivie dans un registre de réalisation avec statut (à faire, en cours, bloqué, implémenté, testé, validé), dépendances, preuve de test et responsable. Une fonction ne sera déclarée « terminée » qu'après implémentation, test et vérification dans l'interface Telegram. Une fonction dépendant d'un fournisseur ou d'une autorisation indisponible reste explicitement « bloquée » ou « non configurée », mais demeure dans le cahier des charges.

**Périmètre UI :** l'organisation de référence est l'Owner Control Center mobile Telegram validée dans la conversation : tableau de bord OWNER unifié, 15 centres de contrôle, 12 outils transversaux avancés à détailler et navigation adaptée à l'iPhone. Les 12 outils doivent être nommés précisément dans le registre fonctionnel avant leur recette ; les quatre entrées encore non détaillées dans la maquette ne doivent pas être inventées comme si elles avaient déjà été décidées.

---

# Audit fonctionnel — CASH ZONE OWNER CONTROL CENTER

Date de l'audit : 5 décembre 2026  
Dépôt : `lekmask/Cash-zone`  
Branche de référence auditée : `main`  
Branche de travail : `audit/owner-control-center-functions`

## 1. Périmètre et méthode

Audit statique du code et des documents présents dans `main`, notamment `docs/PROJECT-MAP.md`, `docs/integrations/README.md`, `src/OwnerStudio.jsx`, `src/AICommandCenter.jsx`, `src/AIOperations.jsx`, `src/MemoryCloud.jsx`, `src/AIMemory.jsx`, `package.json`, les manifestes d'agents et les fonctions Supabase documentées.

Cet audit ne constitue pas une recette de production en direct. Les états fournisseur, secrets, mesures machine et parcours utilisateur doivent être revalidés au moment des tests.

## 2. Fonctions déjà présentes dans le code

- Studio OWNER avec authentification, contrôle MFA AAL2, équipes IA, tâches et Contremaître.
- Centre IA avec architecture, mémoire, intégrations, sécurité, journaux et workflows configurables.
- Diagnostic réel limité à la configuration Supabase, la session, le statut de mémoire Blomp et l'autorisation d'écriture.
- Mémoire IA par agent et écran Memory Cloud expérimentaux.
- Registre des intégrations et adaptateurs pour certains partenaires.
- Contrôles CI/build et scripts de vérification.
- Tables et garde-fous pour portefeuilles, transactions, missions, récompenses et retraits.

## 3. Écarts entre la maquette OWNER et les capacités prouvées

| Capacité montrée ou attendue | État constaté dans le dépôt | Suite nécessaire |
|---|---|---|
| CPU, RAM, disque, réseau en temps réel | Non démontré par le diagnostic actuel | Ajouter un collecteur côté infrastructure, horodatage, seuils et historique. Ne jamais inventer des valeurs navigateur. |
| Santé des API et services | Contrôle partiel de Supabase/mémoire | Ajouter des sondes authentifiées et non destructives pour chaque service, avec statut « inconnu » si non vérifiable. |
| Incidents et alertes | Éléments d'interface et journaux présents, centre transversal incomplet | Registre d'incidents, sévérité, déduplication, acquittement, responsable, résolution et historique. |
| Sauvegarde et restauration Blomp | Écran expérimental, service/migrations non confirmés en production | Réconcilier S3 vs FTP/SFTP, multi-comptes, inventaire, versioning, test de restauration isolé et preuve de checksum. |
| Multi-comptes Blomp | Non démontré | Modèle de connexions multiples avec identifiants chiffrés côté serveur, test de connexion, quotas et rotation/révocation. |
| Agents IA autonomes | Manifestes et rôles configurés ; spécialistes actifs à zéro dans le relevé documenté | Provisionner les runtimes, tâches persistantes, leases, retries, limites, permissions minimales et supervision. |
| Centre de rapports | Journaux et données partielles | Rapports quotidiens/hebdomadaires, exports, provenance des chiffres et filtres par période. |
| Recherche globale | Recherche présente dans certaines zones, pas d'index transversal prouvé | Recherche unifiée, filtrée par droits, sur tâches, utilisateurs, transactions et fichiers. |
| Approbations OWNER | MFA et contrôles sensibles présents | File centralisée d'approbation, expiration, justification, double validation pour opérations à risque. |
| API & intégrations | Registre documentaire et gestionnaire existants | Tableau de santé, quotas, latence, erreurs, dates d'expiration et tests de contrat. |
| Historique et retour arrière | Git et journaux existent | Journal d'audit immuable des actions OWNER et procédure de rollback par type d'opération. |
| Activité en direct | Quelques flux métier, pas de télémétrie complète prouvée | Flux temps réel avec horodatage serveur, pagination et masquage des données personnelles. |

## 4. Priorités recommandées

### P0 — Fiabilité et sécurité avant nouvelles fonctions
1. Examiner et rapprocher les cinq migrations locales non reliées à l'historique distant : mémoire cloud, mémoire Blomp, worker de recherche OWNER, Offerwall.GG et optimisation RLS.
2. Ne pas pousser ces migrations avant comparaison SQL, replay sur base isolée et sauvegarde restaurable.
3. Traiter les avertissements de sécurité Supabase individuellement : protection des mots de passe compromis, fonctions SECURITY DEFINER et politiques RLS multiples/performance.
4. Activer la MFA du compte Cloudflare avant les opérations d'administration sensibles.
5. Vérifier la liaison du compte Telegram OWNER.

### P1 — Fonctions transversales à ajouter
1. **Centre de santé système** : sondes API/DB/Worker/Telegram/partenaires, dernier succès, latence, taux d'erreur et état inconnu explicite.
2. **Centre d'incidents** : détection, regroupement, sévérité, assignation, notes, résolution et post-mortem.
3. **Centre d'approbations** : opérations en attente, demandeur, portée, expiration, preuve MFA et historique.
4. **Centre de rapports** : synthèses programmées, exports CSV/JSON et indicateurs avec provenance.
5. **Recherche globale** : recherche unifiée respectant les permissions.
6. **Centre d'automatisation** : planificateur, file, leases, retries, idempotence, limites et coupe-circuit.
7. **Registre API avancé** : santé, latence, quotas, erreurs et configuration non secrète.

### P2 — Fonctions métier et IA
1. Répertoire des agents réellement exécutables, distinct des rôles simplement déclarés.
2. Supervision multi-agents : tâches, dépendances, livrables, coûts, quotas, permissions et traces.
3. Mémoire Blomp multi-comptes avec séparation OWNER/agents/partagé, versioning et restauration testée.
4. Rapports financiers rapprochés des événements fournisseurs, sans recalcul silencieux des soldes.
5. Catalogues cadeaux distincts et fournisseur de livraison validé.
6. AYET et Offerwall.GG : événements de test, idempotence, chargebacks et rapprochement avant activation.
7. Paiements/retraits et poker réel uniquement après sélection du prestataire et validation juridique/réglementaire.

### P3 — Expérience Telegram
1. Navigation compacte par domaines, recherche et commandes rapides.
2. Cartes de statut accessibles, listes paginées et détails dans des écrans dédiés.
3. Vue « santé globale » qui ne déclare pas l'écosystème opérationnel si un seul composant critique est inconnu ou en panne.
4. Mode faible bande passante, états de chargement et reprise après erreur.

## 5. Contrat de données pour la surveillance

Chaque mesure doit inclure au minimum : `service`, `metric`, `value`, `unit`, `observed_at`, `source`, `status` et éventuellement `threshold`.

États autorisés : `healthy`, `degraded`, `down`, `unknown`, `not_configured`. Une absence de mesure doit produire `unknown`, jamais zéro ou « 100 % opérationnel ».

Les mesures CPU/RAM/disque doivent provenir d'un agent/collecteur sur l'environnement concerné. Le frontend Telegram ne peut pas mesurer les ressources du serveur Supabase ou Cloudflare. Les sondes API doivent être limitées, authentifiées lorsque nécessaire, protégées contre l'abus et ne jamais exposer les secrets.

## 6. Garde-fous de livraison

- Conserver les comptes, soldes, transactions, identités OWNER, historiques et paramètres existants.
- Pas de migration destructive, réinitialisation de base, modification de solde ou activation financière automatique.
- Secrets exclusivement côté serveur ; aucun secret dans le navigateur, les journaux ou les documents.
- Toute opération sensible nécessite autorisation OWNER récente et MFA AAL2.
- Pas de fusion automatique ni de déploiement de production depuis cette branche.
- Chaque nouvelle capacité doit avoir tests unitaires, tests d'accès/RLS, tests d'intégration, état d'erreur explicite et preuve de recette.
- Les chiffres de la maquette restent des exemples tant que la télémétrie n'est pas reliée à une source vérifiée.

## 7. Limites de cet audit

Audit documentaire et statique du dépôt. Il ne certifie pas l'état actuel des comptes fournisseurs, des secrets, des quotas, de la configuration BotFather, des appareils, des performances de production ni des restaurations. Ces points exigent des contrôles authentifiés et des tests non destructifs.

## 8. Décision d'architecture

Garder l'Owner Control Center comme point d'entrée unifié, mais séparer les espaces fonctionnels. Ajouter d'abord les fonctions transversales de santé, incidents, approbations, rapports et recherche. Les intégrer ensuite aux modules métier existants. Les données réelles doivent toujours afficher leur source et leur heure de mesure.

## 9. Vérification cloud en direct — 5 décembre 2026

Contrôles non destructifs effectués sur les connexions accessibles pendant cet audit.

### Supabase
- Projet `cash-zone` (`gsybqmxspsuvtypmhtwr`) : état fournisseur `ACTIVE_HEALTHY`, région `eu-west-3` (Paris), PostgreSQL 17.
- Historique des migrations accessible ; les migrations présentes dans l'historique distant vont jusqu'à `blomp_multi_account_manager_20261205`. Cela ne remplace pas la comparaison des migrations locales avec Git.
- Fonctions Edge déployées et marquées `ACTIVE`, notamment `blomp-account-manager` et `memory-cloud`.
- Journaux unifiés disponibles : événements Edge, Postgres, Realtime, Auth, PostgREST, fonctions et Storage présents sur la période exposée.
- Les contrôles Supabase signalent des avertissements de sécurité, dont la protection contre les mots de passe compromis désactivée et des fonctions `SECURITY DEFINER` exécutables par les utilisateurs authentifiés. Ils nécessitent un examen fonction par fonction avant toute modification.

### Blomp / Memory Cloud
- Comptes Blomp enregistrés : **0**.
- Comptes Blomp actifs : **0**.
- Routes de stockage : **0**.
- Objets stockés indexés : **0**.
- Paramètres autorisant les écritures : **0**.
- Paramètres avec test aller-retour validé : **0**.
- Les Edge Functions `blomp-account-manager` et `memory-cloud` sont déployées, mais aucun compte Blomp n'est configuré. Les fonctions seules ne prouvent donc pas une connexion de stockage opérationnelle.
- Conclusion : **Blomp non opérationnel de bout en bout / non configuré**. Aucun téléversement, lecture ou test de restauration réel n'a été lancé, car aucun compte n'est enregistré.

### Cloudflare
- Connexion API authentifiée ; un compte Cloudflare est accessible.
- Worker `cash-zone` présent dans la liste des scripts.
- Sous-domaine Workers.dev activé pour le script.
- Observabilité/logpush du Worker non activée dans ses paramètres consultés.
- MFA/2FA obligatoire au niveau du compte : désactivée (`enforce_twofactor=false`).
- Aucun domaine/zone Cloudflare n'est retourné dans la liste des zones de ce compte.
- Conclusion : le Worker est présent et son sous-domaine est activé ; la disponibilité publique de l'application, ses parcours métier et ses dépendances n'ont pas été validés par un test utilisateur complet. Activer la MFA et la journalisation avant de considérer l'exploitation comme durcie.

### Vercel
- L'espace Vercel consulté ne retourne aucun projet Git lié. Cela ne prouve pas l'absence de déploiement dans un autre espace ou fournisseur.
- Le déploiement Cloudflare Worker est le seul déploiement d'application identifié par les connexions consultées.

### Décision / actions restantes
1. Ajouter et vérifier au moins un compte Blomp dans le gestionnaire OWNER, puis exécuter le test aller-retour (écriture, HEAD/lecture, checksum) avant d'activer les écritures.
2. Ne pas activer les écritures de mémoire IA ni les routes par défaut tant que le test aller-retour et un test de restauration isolé ne sont pas validés.
3. Activer la MFA Cloudflare et la journalisation/observabilité du Worker.
4. Tester le Worker public, les appels Edge Functions avec une session OWNER AAL2, puis les parcours Telegram Mini App.
5. Corréler les erreurs des fonctions Edge avec les journaux unifiés avant de déclarer les services sains.

Aucune donnée, aucun secret, aucun compte, aucune migration ni aucun paramètre de production n'a été modifié par cette vérification.


## Addendum — suivi actualisé (6 décembre 2026)

- Ce document demeure le cahier des charges OWNER CONTROL CENTER et son registre fonctionnel reste à compléter ligne par ligne.
- PR #321 a intégré le tableau de commande du Contremaître, derrière `VITE_OWNER_GOVERNOR_ENABLED` et sous contrôle OWNER+AAL2 côté serveur. Cela ne prouve pas que le runtime/worker est déployé ou actif.
- Le protocole de recette iPhone SE / iPhone 13 a été intégré par PR #271, mais les validations matérielles restent en attente.
- Les capacités non livrées ou dépendantes d'un service restent `à faire`, `bloquées` ou `non configurées`; aucun statut `terminé` ne doit être attribué sans preuve CI et recette réelle.
- Référence `main` au moment de la reprise : `a375121d88452473b57199125d339d0fde10154f`.
