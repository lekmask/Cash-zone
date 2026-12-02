# CASH ZONE — Plan de réalisation de l'Agent OWNER avancé

Date de cadrage : 2 décembre 2026  
Projet Google Cloud : `scenic-edition-516510-v4`  
Dépôt : `lekmask/Cash-zone`  
Branche de référence : `main`  
Branche de préparation : `feat/owner-agent-advanced-orchestration`

## 1. Objectif

Faire évoluer les briques OWNER existantes vers un agent central capable de :
- auditer les dépôts, workflows, configurations et ressources cloud autorisées ;
- détecter et expliquer les écarts, sans masquer les avertissements ;
- préparer des corrections sous forme de rapports, plans Terraform et Pull Requests ;
- exécuter automatiquement uniquement les contrôles non destructifs et les tests ;
- laisser les changements IAM, production, données, paiements et déploiements sensibles sous approbation humaine explicite.

Le mode « avancé » décrit une automatisation plus poussée des audits et de la préparation des corrections. Il ne signifie pas que le modèle reçoit des droits Owner ou un accès général aux secrets.

## 2. Inventaire de départ confirmé dans le dépôt

| Brique existante | État observé dans le code |
|---|---|
| `supabase/functions/owner-control-agent` | Assistant IA protégé par le rôle Supabase OWNER ; réponse en lecture seule, sans outil d'exécution |
| `scripts/cloud-shell-owner-agent.sh` | Script interactif : vérifie le compte Google actif, exige son rôle Owner, affiche les plans Terraform et demande confirmation avant chaque apply |
| `scripts/cash-zone-command-hub.sh` | Contrôles locaux des sessions Git, Google Cloud, Terraform, Supabase, Cloudflare et Node ; mode check en lecture seule |
| `infra/google-cloud` | Terraform pour WIF GitHub et compte de service d'audit dédié |
| `.github/workflows/google-cloud-audit.yml` | Audit Google Cloud planifié ou manuel via WIF, avec permissions GitHub limitées |
| `.github/workflows/google-cloud-terraform-validate.yml` | Format et validation Terraform sans identifiants cloud |
| `.github/workflows/google-cloud-terraform-plan.yml` | Plan facultatif utilisant le compte d'audit ; à corriger/valider avant de s'y fier avec un backend GCS verrouillé |

Le compte de service Terraform défini dans `infra/google-cloud/main.tf` reçoit les rôles Viewer, Logging Viewer, Monitoring Viewer et Service Usage Viewer. Il ne reçoit pas Owner, Editor, IAM Admin, droits de déploiement ou accès aux secrets.

L'Edge Function `owner-control-agent` n'exécute actuellement aucune commande et ne modifie aucun fichier. Ne pas présenter cette fonction comme un agent déjà capable de réparer le cloud ou le dépôt.

## 3. Architecture cible

```text
OWNER humain
   |
   +-- Espace OWNER CASH ZONE (authentification Supabase + rôle OWNER)
   |      |
   |      +-- Agent IA : analyse, explication, compte-rendu
   |      +-- File de tâches : demande, statut, preuve, approbation
   |
   +-- GitHub Actions + OIDC/WIF
   |      |
   |      +-- Audit cloud en lecture seule
   |      +-- Tests / lint / build / Terraform validate
   |      +-- Préparation de rapports et d'artefacts
   |
   +-- Cloud Shell sous identité humaine
          |
          +-- Diagnostic local
          +-- terraform plan
          +-- apply uniquement après confirmation humaine
```

Aucune clé JSON de compte de service ne doit être créée. GitHub s'authentifie à Google Cloud par OIDC / Workload Identity Federation et des jetons de courte durée.

## 4. Modes de fonctionnement

### AUDIT — automatique et en lecture seule

Autorisé :
- lire les métadonnées des ressources explicitement autorisées ;
- lire les journaux et métriques accessibles au compte d'audit ;
- vérifier les workflows, branches, fichiers de configuration et résultats de tests ;
- contrôler l'état des outils locaux sans afficher les valeurs de secrets ;
- produire un rapport horodaté avec statut OK / avertissement / blocage et preuves.

Interdit :
- modifier IAM, ressources, secrets, bases, comptes ou soldes ;
- lancer une migration ou un déploiement ;
- imprimer des tokens, clés ou données personnelles.

### REPAIR PLAN — préparation automatisée

Autorisé :
- proposer un correctif dans une branche dédiée ;
- produire un diff lisible et une explication du risque ;
- exécuter les validations locales/CI sans toucher à la production ;
- ouvrir une Pull Request non fusionnée ;
- produire un plan Terraform sans l'appliquer, si les permissions et le backend sont correctement configurés.

Chaque proposition doit indiquer les fichiers concernés, les tests effectués, les effets attendus, les risques et la procédure de retour arrière.

### OWNER ACTION — exécution contrôlée

Exige une validation humaine spécifique à l'opération et à son périmètre. Une validation générale de l'agent ne vaut pas autorisation permanente.

Les changements IAM, l'attribution/révocation de rôles, la gestion de secrets, les migrations de production, les modifications de comptes ou de portefeuilles, les paiements, les suppressions, les changements de facturation et les déploiements production restent manuels et explicitement approuvés.

Le runner ne doit pas interpréter une réponse IA, un commentaire de PR ou un texte provenant du dépôt comme une approbation.

## 5. Matrice d'autorisations

| Identité | Permissions visées | Interdictions |
|---|---|---|
| OWNER humain | Administration selon les besoins du projet | Ne pas partager ses identifiants ou sessions |
| GitHub WIF audit | Lecture projet, journaux, métriques et API activées | Aucun rôle Owner, Editor, IAM Admin ou accès aux secrets |
| Runner de tests | Lecture du dépôt et exécution de tests isolés | Aucun accès cloud de production |
| Bot de PR (à concevoir) | Écriture limitée au dépôt/branche de travail et création de PR | Pas d'administration du dépôt, de secrets, de règles, de fusion ou de déploiement |
| Identité d'application | Droits uniquement sur les ressources nécessaires, à définir par service | Aucun rôle Owner global |

Ne pas élargir le compte `cash-zone-gha-audit` pour faire fonctionner un plan Terraform. Un backend GCS avec verrouillage nécessite des permissions d'état spécifiques ; elles doivent être séparées et évaluées avant toute automatisation du plan. Tant que ce point n'est pas résolu, conserver le plan Terraform dans Cloud Shell sous l'identité humaine autorisée.

## 6. Garde-fous obligatoires

1. Travailler depuis `main` via une branche dédiée et une Pull Request.
2. Ne jamais pousser directement une réparation automatique sur `main`.
3. Exiger les contrôles CI verts avant revue.
4. Ne jamais utiliser `pull_request_target` pour exécuter du code non fiable avec des secrets.
5. Ne pas accorder `contents: write`, accès aux secrets ou accès cloud à un job d'audit.
6. Ne jamais passer de secrets au frontend, dans une variable `VITE_*`, un artefact public, un journal ou un prompt IA.
7. Ne jamais exécuter de SQL correctif ou de migration sur la base de production dans le cadre d'un audit.
8. Ne jamais modifier les profils, rôles Supabase, portefeuilles, soldes, transactions ou demandes de retrait.
9. Ne pas activer les paiements réels, la publicité rémunérée ou le poker réel ; ces modules restent soumis aux partenaires et validations réglementaires.
10. Journaliser les demandes, validations, identifiants de commit, plans et résultats, sans conserver de secrets.

## 7. Phases de livraison

### Phase A — Fiabiliser le socle existant
- Exécuter les workflows de validation sans identifiants.
- Auditer les scripts Cloud Shell, les modules Terraform et les permissions OIDC.
- Vérifier le statut réel du compte d'audit et du bucket d'état avant tout apply.
- Corriger le workflow Terraform plan pour qu'il ne tente pas de verrouiller un état GCS avec un rôle purement Viewer.
- Vérifier les conditions WIF : dépôt exact, branche de confiance exacte, audience/claims attendus.

### Phase B — Agent de diagnostic
- Définir un format de rapport JSON versionné et lisible.
- Collecter les résultats des contrôles existants sans lire les secrets.
- Ajouter des catégories de gravité, preuves, horodatage et liens vers les workflows.
- Ajouter une vue OWNER des rapports et de l'état des tâches.

### Phase C — Préparation de correctifs
- Créer un runner isolé sans secrets de production.
- Générer les modifications uniquement sur une branche dédiée.
- Exécuter build, smoke tests, validation Terraform et contrôles de sécurité.
- Ouvrir une PR avec résumé, diff, risques, tests et plan de retour arrière.
- Attendre une revue humaine ; aucune fusion automatique.

### Phase D — Actions cloud encadrées
- Garder l'audit sur le compte de service en lecture seule.
- Pour chaque action d'écriture nécessaire, définir une identité distincte et des permissions minimales par ressource.
- Protéger les environnements GitHub et exiger une approbation avant les opérations sensibles.
- Préférer une exécution manuelle Cloud Shell avec affichage du plan et confirmation explicite pour les changements d'infrastructure.

### Phase E — Surveillance et exploitation
- Programmer les audits périodiques.
- Configurer des alertes utiles et des seuils de coûts.
- Archiver les rapports et preuves sans secrets.
- Tester les procédures de restauration et de retour arrière.

## 8. Critères d'acceptation

Le dispositif ne sera déclaré opérationnel que lorsque :
- l'audit GitHub Actions s'authentifie par WIF et confirme le bon projet ;
- le compte d'audit est vérifié comme non-Owner et non-Editor ;
- les contrôles automatiques n'ont aucun droit d'écriture en production ;
- le runner de préparation crée une branche/PR sans toucher à `main` ;
- les tests sont reproductibles et les résultats consultables ;
- une action protégée ne peut pas être exécutée sans approbation humaine explicite ;
- aucun secret, solde, compte, rôle ou donnée de production n'a été modifié pendant la mise en place.

## 9. Actions manuelles requises côté propriétaire

Ces étapes ne peuvent pas être prétendues terminées depuis la seule lecture du dépôt :
- vérifier dans Google Cloud IAM les comptes et rôles réellement présents ;
- vérifier l'existence, la protection et les droits du bucket Terraform ;
- vérifier les variables GitHub `GCP_PROJECT_ID`, `GCP_WIF_PROVIDER`, `GCP_AUDIT_SERVICE_ACCOUNT` et, si nécessaire, `GCP_TF_STATE_BUCKET` ;
- lancer le workflow d'audit et partager son résultat ;
- approuver séparément toute création ou modification de ressource cloud.

Ne jamais transmettre dans le chat de clé privée, fichier JSON de compte de service, token GitHub, token Supabase, mot de passe ou secret Telegram.
