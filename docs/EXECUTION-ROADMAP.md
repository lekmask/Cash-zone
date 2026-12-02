# CASH ZONE — Audit global et plan d'adaptation

Date : 2 décembre 2026  
Dépôt de référence : `lekmask/Cash-zone`  
Branche de production : `main`

Ce document consolide les constats du dépôt et ordonne les travaux. Il ne prétend pas qu'une intégration est active simplement parce que son code existe.

## 1. Architecture cible unique

| Couche | Source canonique | État constaté |
|---|---|---|
| Code | GitHub `lekmask/Cash-zone`, `main` | Présent |
| Frontend | React 19 + Vite | Présent |
| Backend / Auth / PostgreSQL | Supabase `gsybqmxspsuvtypmhtwr` | Projet référencé ; recette distante à refaire |
| Fonctions serveur | Supabase Edge Functions | Plusieurs fonctions documentées comme déployées ; vérifier leur version distante avant évolution |
| Hébergement cible | Cloudflare Worker `cash-zone` | Worker documenté ; recette fonctionnelle complète requise |
| Hébergement de secours | GitHub Pages | Conservé comme secours, pas comme backend distinct |
| Telegram | Bot `@Agent_cashbot` + Mini App | SDK et authentification serveur présents ; configuration BotFather et tests appareils à valider |
| iOS / Android | Capacitor | Cible prévue, dépendances et plateformes natives non présentes dans l'état documenté |
| Google Cloud | Terraform + GitHub OIDC/WIF | Configuration Terraform intégrée ; ressources distantes non confirmées |

Ne pas créer de deuxième dépôt, projet Supabase ou backend pour contourner un problème de configuration. Toute migration doit préserver l'historique et les données existantes.

## 2. Sécurité et comptes

- Le rôle OWNER applicatif et les droits Google Cloud sont deux systèmes distincts.
- Le compte personnel désigné comme propriétaire doit être confirmé dans Supabase et IAM avant toute opération privilégiée.
- Le compte GitHub Actions `cash-zone-gha-audit` reste en lecture seule : `roles/viewer`, `roles/logging.viewer`, `roles/monitoring.viewer`, `roles/serviceusage.serviceUsageViewer`.
- WIF doit limiter l'identité au dépôt `lekmask/Cash-zone` et à `refs/heads/main`.
- Aucun rôle Owner/Editor, clé de compte de service longue durée ou secret applicatif ne doit être accordé au workflow d'audit.
- Les secrets restent dans les coffres des fournisseurs ou les secrets des fonctions serveur ; jamais dans `VITE_*`, Git ou le chat.

## 3. État fonctionnel consolidé

| Domaine | Code / préparation | Activation réelle / recette |
|---|---|---|
| Authentification e-mail | Présente dans le frontend | Tester inscription, confirmation, récupération, sessions et redirections |
| Google / Apple | Boutons / flux à contrôler | N'activer qu'après configuration OAuth réelle |
| Telegram | SDK et vérification serveur documentés | Vérifier BotFather, domaine HTTPS, secrets et tests iOS/Android/Desktop |
| Profils | Présents dans le périmètre | Vérifier RLS et propriété des données |
| Portefeuilles FREE / POKER / REWARD | Schéma et logique documentés | Aucun crédit monétaire réel sans ledger, rapprochement et audit |
| Missions / parrainage | Présents ou préparés | Postbacks signés, idempotence, antifraude et taux à définir |
| Vidéos / publicité rémunérée | Emplacements UI désactivés | Contrat partenaire, callback serveur et validation de paiement requis |
| Roue | Fonction configurable documentée | Tirage serveur, probabilités totalisant 100 %, limite quotidienne et anti-rejeu |
| Cartes cadeaux | Catalogues prévus | Fournisseur, stock, prix et livraison à connecter |
| Retraits | Parcours préparé | Prestataire, seuils, KYC/AML et rapprochement à valider |
| Poker gratuit | Mode FREE prévu | Tester avec fournisseur / moteur autorisé et points fictifs |
| Poker argent réel | Désactivé dans la configuration | Interdit d'activer sans avis juridique, autorisations, KYC/AML, géoblocage et opérateur agréé |
| Agent de pronostics | Fonction serveur documentée | APIs licenciées, sources, évaluation historique et limites à vérifier |
| Espace OWNER | Interface et fonctions serveur documentées | Vérifier chaque action côté serveur et journaliser les changements |

## 4. Priorités d'exécution

### P0 — Préserver et rendre le système vérifiable
1. Confirmer l'état du compte propriétaire dans Supabase et Google Cloud IAM.
2. Sauvegarder la base et vérifier les restaurations possibles.
3. Auditer les migrations locales contre les 26 versions distantes ; ne pas lancer de push ni de script consolidé sur la production tant que la correspondance n'est pas résolue.
4. Auditer les politiques RLS et chaque fonction `SECURITY DEFINER` individuellement ; aucune révocation globale.
5. Vérifier les secrets et variables GitHub / Cloudflare / Supabase sans afficher leurs valeurs.

### P1 — Connexion et publication
1. Vérifier les variables publiques de build Supabase et la séparation des secrets privés.
2. Vérifier le workflow Cloudflare et le déploiement de production, pas seulement la prévisualisation.
3. Exécuter les parcours Auth sur le domaine de production et le site de secours.
4. Vérifier Telegram `initData`, expiration, rejeu, rattachement de compte et liens de retour.
5. Mettre en place des tests de fumée automatisés sur les routes principales et les erreurs réseau.

### P2 — Fiabilité métier
1. Faire du grand livre serveur la seule source de vérité des soldes.
2. Ajouter / vérifier l'idempotence et les contraintes anti-doublon sur récompenses, roue, missions, parrainage et commandes.
3. Tester les permissions OWNER et utilisateur ordinaire sur chaque Edge Function et table.
4. Séparer points gratuits, jetons de démonstration et valeur monétaire.
5. Finaliser les taux, plafonds, seuils et conditions métier avant activation des paiements.

### P3 — Multiplateforme
1. Finaliser la détection Web / Telegram / Capacitor sans dupliquer les données.
2. Ajouter Capacitor seulement après stabilisation du socle web ; définir les identifiants iOS/Android et deep links.
3. Tester sur iPhone, Android et desktop avec le même compte.
4. Préparer les stores seulement après revue de conformité et de leurs politiques.

### P4 — Revenus et modules réglementés
1. Connecter uniquement des partenaires publicitaires autorisant contractuellement les récompenses.
2. Mettre en place les contrôles KYC/AML et le traitement des paiements avec un prestataire habilité.
3. Garder le poker en argent réel désactivé tant que l'avis juridique et l'opérateur agréé ne sont pas validés.
4. Documenter les revenus bruts réellement encaissés avant de calculer la part OWNER de 30 % ; ne pas calculer sur des revenus estimés ou des points.

## 5. Règles de livraison

- Toute modification part du dernier `main`, sur une branche dédiée, avec PR.
- CI, build, tests et revue du diff avant fusion.
- Déploiement automatique uniquement après contrôles et environnement correctement configuré.
- Pas de migration destructive, modification de solde, suppression de compte, suppression d'archive ou changement de rôle sans sauvegarde et validation explicite.
- Distinguer systématiquement : `dans le code`, `déployé`, `connecté`, `testé`, `validé en production`.

## 6. Blocages externes identifiés

- Accès Google Cloud authentifié nécessaire pour appliquer le bootstrap Terraform et créer les ressources IAM/WIF.
- Variables GitHub `GCP_WIF_PROVIDER` et `GCP_AUDIT_SERVICE_ACCOUNT` à renseigner après Terraform.
- Accès au tableau de bord Supabase requis pour vérifier Auth, RLS, migrations distantes et secrets.
- Accès Cloudflare requis pour vérifier les variables et la production Worker.
- Configuration BotFather requise pour le domaine et le lancement Mini App.
- Comptes développeur Apple / Google requis pour les applications natives.

Ce plan sert de checklist d'exécution et ne constitue pas une attestation de conformité, de déploiement ou de disponibilité commerciale.
