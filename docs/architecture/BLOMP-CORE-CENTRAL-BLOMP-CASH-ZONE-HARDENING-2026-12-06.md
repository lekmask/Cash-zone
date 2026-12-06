# Addendum — BLOMP CORE, CENTRAL BLOMP et CASH ZONE

Date : 6 décembre 2026  
Branche de travail : `docs/blomp-core-architecture-hardening-2026-12-06`  
Statut : documentation de conception et de contrôles — **aucun changement de production**

## 1. Nomenclature de référence

- **BLOMP** : nom de l'écosystème.
- **BLOMP CORE** : moteur technique commun visé (API, orchestration, sécurité, coordination et mécanismes transactionnels). Son existence comme service partagé déjà déployé n'est pas démontrée par les vérifications disponibles.
- **CENTRAL BLOMP** : plateforme centrale de contrôle, de gouvernance, d'agents, de mémoire, de tâches et d'audit.
- **CASH ZONE** : application métier autonome, avec son propre dépôt, son propre projet Supabase, ses utilisateurs et ses données financières.
- **Blomp** : fournisseur externe de stockage de fichiers (S3/FTP), distinct de l'écosystème BLOMP.

Les identifiants historiques `central-blump`, `blump_private`, les noms de fonctions et les chemins existants sont des identifiants techniques. Ne pas les renommer par remplacement global. Tout renommage éventuel exige un plan de migration dédié, une compatibilité ascendante, des tests et une autorisation OWNER.

## 2. Frontières des systèmes

Les dépôts GitHub et projets Supabase restent séparés :

| Système | Dépôt | Projet Supabase | Règle |
|---|---|---|---|
| CENTRAL BLOMP | `lekmask/CENTRAL-BLUMP` | `central-blump` — `mudinaanjnmzsnqeqfvo` | gouvernance et données centrales |
| CASH ZONE | `lekmask/Cash-zone` | `cash-zone` — `gsybqmxspsuvtypmhtwr` | application métier et données utilisateurs |

Les deux projets Supabase observés sont indépendants et en état `ACTIVE_HEALTHY` au dernier relevé. Cette séparation ne constitue pas une transaction distribuée et ne doit pas être contournée par un accès direct d'un navigateur à l'autre projet.

## 3. Architecture cible

```text
                    BLOMP CORE (cible à construire/valider)
               API • identité technique • orchestration • sécurité
                                  |
                   +--------------+--------------+
                   |                             |
             CENTRAL BLOMP                   CASH ZONE
          contrôle / OWNER / agents       application métier
          tâches / mémoire / audit        utilisateurs / wallets
                   |                             |
                   +------ passerelle ---------+
                       API authentifiée
                   permissions / scopes / AAL2
                    approbations / audit / limites
                                  |
                       fournisseurs externes
                    Blomp S3/FTP, IA, partenaires
```

Le diagramme représente la cible, pas une preuve de déploiement. L'API centrale observée dans le dépôt CENTRAL répond encore en mode scaffold avec intégrations Supabase et Blomp désactivées. Aucune passerelle inter-projets active ni échange de messages de bout en bout n'a été démontré lors du dernier audit. La table `integration_messages` existe dans le modèle central, mais elle était vide au relevé.

## 4. Transactions atomiques et échanges inter-projets

Une transaction PostgreSQL peut être atomique dans une base donnée. Deux projets Supabase/PostgreSQL indépendants ne partagent pas une transaction ACID native.

Pour toute opération traversant les deux systèmes, concevoir et tester un flux de type outbox/saga :

1. Valider les droits, la portée, les préconditions et la disponibilité des dépendances.
2. Enregistrer une commande durable avec un identifiant d'idempotence unique dans le système propriétaire de l'opération.
3. Émettre un message signé/authentifié vers la passerelle ; ne transmettre que les champs nécessaires.
4. Le destinataire vérifie l'identité, l'autorisation, la version du contrat et l'idempotence avant traitement.
5. Enregistrer le résultat et l'audit de chaque étape.
6. En cas d'échec après une étape déjà validée, exécuter une action compensatoire définie et traçable ; ne jamais prétendre à un rollback global instantané.
7. Réessayer uniquement les erreurs transitoires, avec délai borné, déduplication et file d'échec consultable.
8. Réconcilier périodiquement les commandes, accusés de réception et états finaux.

Les soldes, transactions, retraits, identités, rôles OWNER et secrets CASH ZONE ne sont jamais modifiés par un agent CENTRAL BLOMP sans contrat explicite, autorisation métier et approbation requise. Une opération financière reste sous la responsabilité du service CASH ZONE.

## 5. Contrat minimal de passerelle

Toute API inter-systèmes doit définir et versionner :

- identité du service appelant et du service cible ;
- authentification serveur-à-serveur et rotation des identifiants ;
- scopes et permissions par action et par ressource ;
- schéma de requête/réponse versionné, limites de taille et validation stricte ;
- clé d'idempotence, identifiant de corrélation et horodatage ;
- expiration, anti-rejeu et contrôle de fréquence ;
- approbation OWNER/AAL2 pour les opérations sensibles ;
- journal d'audit non modifiable par l'appelant ;
- délais, reprises, erreurs, compensations et procédure de réconciliation ;
- classification des données et minimisation des données personnelles ;
- tests de contrat, tests négatifs et tests de reprise.

Ne jamais exposer de clé `service_role`, secret fournisseur, jeton Telegram ou credential de stockage au navigateur, à un agent non autorisé ou à un dépôt Git.

## 6. Écarts et contrôles issus du relevé du 6 décembre

Ces points reprennent les dernières vérifications disponibles ; ils doivent être revalidés avant toute opération ultérieure.

### CENTRAL BLOMP

- Projet Supabase actif, schéma privé `blump_private` ; l'accès direct `USAGE` à ce schéma était refusé aux rôles `anon` et `authenticated` lors du contrôle.
- Cinq fonctions `SECURITY DEFINER` accessibles à `authenticated` ont été examinées : contrôles OWNER présents dans les définitions consultées ; la gestion complète des adhésions/invitations OWNER reste à auditer.
- Le service API du dépôt est un scaffold ; les intégrations sont désactivées dans le statut de santé observé.
- Le gestionnaire de stockage central lit ses secrets depuis le Vault central, mais aucun compte de stockage configuré ni test aller-retour n'a été démontré.
- Le dernier déploiement Vercel CENTRAL BLOMP observé était en erreur ; cause précise non diagnostiquée.

### CASH ZONE

- Projet Supabase actif avec données réelles : profils, wallets et transactions doivent être préservés.
- Les contrôles précédents ont recensé 35 fonctions `SECURITY DEFINER` exécutables par `authenticated`, 27 tables RLS sans politique explicite et quatre tables avec plusieurs politiques SELECT. Ces constats imposent une revue fonction par fonction et table par table ; ils ne prouvent pas à eux seuls une exposition.
- La protection Supabase contre les mots de passe compromis était désactivée au dernier contrôle.
- Le gestionnaire Blomp côté CASH ZONE conserve encore des références de secrets dans le Vault CASH ZONE, alors que le gestionnaire central attend le Vault CENTRAL BLOMP. Ne déplacer, supprimer ou faire tourner aucun secret sans architecture de transition, test de restauration et autorisation séparée.
- `simulate_poker_deposit` est une simulation (`payment_processed=false)) ; ne pas la présenter comme un paiement réel.
- Le dernier déploiement Vercel CASH ZONE observé était en erreur `git_info_fail`. Aucun déploiement de correction n'est autorisé par le présent addendum.

## 7. Plan de durcissement priorisé

### P0 — Préserver et comprendre
- Confirmer les deux dépôts, deux projets Supabase et leurs branches de référence.
- Sauvegarder les états de référence et vérifier une restauration en environnement isolé.
- Auditer les définitions et grants des fonctions privilégiées, en commençant par les fonctions OWNER, retraits, wallets, roue, conversion FREE/POKER et secrets.
- Examiner les politiques RLS combinées (OR), les tables sans policy et les grants effectifs.
- Auditer les fonctions d'invitation et de mutation OWNER dans CENTRAL BLOMP.
- Confirmer la gestion et la rotation des secrets sans jamais afficher leur valeur.

### P1 — Concevoir l'intégration
- Spécifier BLOMP CORE et décider s'il s'agit d'un service dédié, d'une bibliothèque partagée ou d'un ensemble d'API ; ne pas supposer qu'il existe déjà.
- Définir les contrats de passerelle et les scopes minimaux.
- Implémenter outbox/saga et idempotence dans un environnement isolé seulement.
- Ajouter tests de contrat, tests de rejeu, tests de compensation et rapprochement.
- Documenter les responsabilités de chaque système et les données interdites au transfert.

### P1 — Rétablir la livraison sans risque
- Diagnostiquer les erreurs Vercel à partir des logs, vérifier le lien GitHub et le commit ciblé.
- Construire et tester des previews isolées avant toute proposition de publication.
- Réconcilier les migrations locales/distantes sans exécuter de migration de production.
- Effectuer les tests iPhone/Telegram sur une preview, sans toucher aux utilisateurs ni aux soldes réels.

### P2 — Résilience
- Vérifier les sauvegardes chiffrées, leur rétention et leur indépendance.
- Réaliser une restauration complète dans un environnement jetable.
- Tester le stockage Blomp en aller-retour avec données témoins non sensibles.
- Documenter les procédures d'incident, de reprise et de révocation.

## 8. Garde-fous de changement

Ce document n'autorise pas :
- déploiement, promotion, rollback ou changement de domaine ;
- fusion de PR, push sur `main`, suppression ou renommage de dépôt ;
- exécution de migrations ou de SQL modifiant la production ;
- modification des comptes, profils, wallets, soldes, transactions ou retraits ;
- activation d'agents, workers, automatisations, cron ou tâches en arrière-plan ;
- ajout, affichage, déplacement ou rotation de secrets ;
- activation de paiements, poker en argent réel ou retraits monétaires.

Chaque opération sensible nécessite une demande distincte précisant le système, la ressource, l'environnement, le changement exact, le plan de retour arrière et les tests attendus.

## 9. État de cette livraison documentaire

- Nouvelle branche dédiée créée depuis `main`.
- Cet addendum est un document de conception et de contrôle ; il ne modifie aucun code, schéma, secret, compte ou environnement.
- Il doit être relu avant toute intégration dans la documentation de référence.
- Aucun merge et aucun déploiement n'ont été effectués.
