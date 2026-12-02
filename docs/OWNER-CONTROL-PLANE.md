# CASH ZONE — Centre de contrôle OWNER interne

## Objectif

Mettre en place un plan de contrôle interne pour diagnostiquer et exploiter CASH ZONE sur le dépôt `lekmask/Cash-zone` et le projet Google Cloud `scenic-edition-516510-v4`.

Cette première livraison ajoute un audit Cloud Shell strictement en lecture seule et définit les frontières d'autonomie. Elle ne déploie aucun service, ne modifie aucun rôle IAM, ne touche pas à Supabase et ne modifie aucune donnée applicative.

## Architecture cible

- **Console OWNER** : interface d'observation et de validation, protégée par le rôle OWNER vérifié côté serveur.
- **Agent Audit** : inventaire et diagnostics en lecture seule.
- **Agent Security** : analyse des politiques IAM, RLS, secrets et configuration d'authentification.
- **Agent Database** : contrôles de cohérence et de migrations sans écriture sur la base de production.
- **Agent DevOps** : vérification des workflows, builds, tests et plans Terraform.
- **Agent Repair** : prépare des correctifs isolés dans une branche dédiée et une pull request.
- **Agent Monitor** : collecte des journaux, alertes et métriques sans exposer de secrets.

Les agents doivent utiliser des identités techniques distinctes. Un agent d'audit ne doit jamais recevoir de permission d'écriture. Les workloads Cloud Run utiliseront des comptes de service dédiés avec les permissions minimales nécessaires, et non le compte de service par défaut. Les secrets doivent rester dans Secret Manager et ne jamais être inclus dans le code ou les journaux.

## Niveaux d'autonomie

### Automatique, sans approbation

- Audits en lecture seule.
- Tests locaux et CI.
- Analyse des journaux et rapports.
- Création d'une branche de travail et d'une pull request.
- Préparation d'un plan Terraform ou SQL sans l'appliquer.
- Contrôles de sauvegarde et vérification de leur présence, sans supprimer ni remplacer de sauvegarde.

### Validation OWNER obligatoire

- Tout `terraform apply`, changement IAM ou configuration d'identité.
- Toute migration ou commande SQL d'écriture sur Supabase.
- Tout changement d'authentification, de rôle, de portefeuille, de solde, de transaction, de retrait, de commission ou de récompense.
- Déploiement en production, bascule de domaine ou modification de secrets.
- Toute suppression, destruction, purge, rotation irréversible ou modification de données.
- Toute action entraînant des dépenses ou l'activation d'un produit payant.

Une approbation doit être explicite, liée à un diff/plan précis, à un environnement précis et à une durée limitée. Un simple message d'agent, un test réussi ou une variable d'environnement ne constitue pas une approbation.

## Première commande Cloud Shell

Depuis la racine du dépôt :

```bash
bash scripts/owner-audit.sh --static
bash scripts/owner-audit.sh --full
```

- `--static` vérifie la structure locale et la syntaxe du script.
- `--full` vérifie l'authentification puis interroge le projet GCP en lecture seule.
- Si aucun compte gcloud n'est actif, le mode complet s'arrête sans rien modifier.

Pour l'authentification interactive Cloud Shell :

```bash
gcloud auth login --no-launch-browser
gcloud config set project scenic-edition-516510-v4
```

Ne partage jamais le code d'authentification, les jetons, les clés privées ou les sorties contenant des secrets.

## Plan d'exécution par lots

1. **Inventaire** : dépôt, branches, workflows, GCP, Supabase, hébergement, secrets (métadonnées uniquement), sauvegardes et dépendances.
2. **Baseline** : tests, build, état des migrations, rôles, politiques RLS, fonctions, intégrité des portefeuilles et journalisation.
3. **Correctifs non destructifs** : tests, documentation, contrôles CI, validation des configurations et corrections isolées en PR.
4. **Préproduction** : environnement séparé, données synthétiques, tests de restauration et tests de sécurité.
5. **Approbation OWNER** : revue du diff, plan Terraform/SQL, impacts, retour arrière et coûts.
6. **Production** : exécution contrôlée, vérification post-déploiement et surveillance.

## Tests d'acceptation obligatoires

- Le dépôt et les workflows passent leurs contrôles statiques.
- Le build frontend réussit sans révéler de secret.
- Les migrations distantes et locales sont comparées sans pousser de migration.
- RLS et permissions OWNER/USER sont testées avec des comptes non-productifs.
- Les soldes et transactions sont vérifiés par rapprochement en lecture seule.
- Les tests de non-régression confirment qu'aucun solde, compte, rôle ou historique n'a changé.
- Les plans de changement ne contiennent aucune destruction non approuvée.
- Les journaux n'affichent ni clé, ni jeton, ni données personnelles inutiles.

## Interdictions techniques

Ne jamais automatiser les commandes suivantes sur la production :

- `terraform destroy`, `terraform apply -auto-approve`
- `supabase db push` avant réconciliation et approbation explicite
- `DROP`, `TRUNCATE`, `DELETE` non préalablement autorisés
- Réinitialisation de projet, suppression de bucket, suppression de branche ou purge de journaux
- Modification directe des soldes ou des rôles OWNER

Le dépôt contient déjà des garde-fous importants sur les migrations Supabase : l'historique distant doit être réconcilié avant tout push. Le fichier `supabase/setup.sql` est destiné à un projet neuf, pas à une réinitialisation de la base CASH ZONE existante.

## État de cette livraison

- Ajout d'un audit Cloud Shell local en lecture seule.
- Ajout de ce runbook de contrôle.
- Aucun changement GCP, IAM, Supabase, données, secret ou déploiement.
- La création d'agents Cloud Run, de Scheduler, d'alertes et de permissions de service nécessite encore un inventaire authentifié et un plan validé.


## Architecture opérationnelle des agents — spécification complète

Cette section définit la cible d'autonomie. Elle ne signifie pas que les agents cloud sont déjà provisionnés : leur création attend l'inventaire authentifié, la validation des coûts et les autorisations OWNER requises.

### Rôles et périmètres

| Agent | Missions automatiques | Accès autorisés par défaut | Actions interdites sans approbation |
|---|---|---|---|
| Orchestrateur OWNER | Distribuer les tâches, suivre les états, consolider les rapports | Métadonnées de tâches, rapports et statuts | Accès direct aux clés, soldes, secrets ou privilèges globaux |
| Cloud | Inventorier GCP, contrôler IAM, APIs, journaux et ressources | Rôles de lecture strictement nécessaires au périmètre | IAM write, création de comptes, activation d'API payante, Terraform apply |
| Database | Examiner schéma, migrations, RLS, fonctions et cohérence | Accès lecture seule dédié, idéalement sur environnement de test | SQL write en production, migration, modification des soldes |
| DevOps | Contrôler GitHub, CI, dépendances, build et tests | GitHub App/token limité au dépôt et aux actions nécessaires | Fusionner vers main, modifier protections/secrets, déployer en production |
| Security | Analyser IAM, RLS, dépendances, configuration et alertes | Métadonnées de sécurité et journaux expurgés | Lire ou exporter des secrets, élargir les droits, désactiver les protections |
| IA métier | Produire diagnostics et pronostics avec sources et incertitudes | APIs publiques/licenciées et données minimisées | Garantir un résultat, déclencher un paiement ou une récompense |
| Monitor | Contrôler disponibilité, erreurs, métriques et alertes | Lecture métriques/journaux avec filtrage des données sensibles | Modifier ou purger les journaux, changer la configuration de production |
| Repair | Préparer correctifs isolés, tests et pull requests | Branche de travail dédiée et permissions de contribution limitées | Écrire directement sur main ou appliquer un changement en production |

### Identités et séparation des privilèges

- Une identité technique distincte par agent et par environnement (développement, préproduction, production).
- Préférer Workload Identity Federation pour les workloads GitHub Actions et les identités de service sans clé JSON persistante.
- Aucun compte humain OWNER ne doit être utilisé comme identité d'exécution d'un agent.
- Aucun rôle Owner/Editor global, rôle IAM admin, clé de compte de service téléchargeable ou secret partagé entre agents.
- Les permissions sont attribuées au niveau le plus étroit possible : ressource, projet, dépôt ou environnement.
- Les identités de production restent désactivées/non provisionnées tant que le besoin, le rôle exact, la durée et le plan de retour arrière ne sont pas validés.
- Les secrets nécessaires sont fournis au runtime depuis un coffre adapté, jamais copiés dans Git, les prompts, les rapports ou les logs.

### Protocole d'approbation OWNER

Toute opération sensible doit produire un dossier d'approbation comprenant :
1. Identifiant unique de demande et agent demandeur.
2. Environnement et ressources exactes concernées.
3. État initial observé et justification.
4. Diff ou plan complet (Terraform/SQL/configuration/code).
5. Impacts attendus sur comptes, rôles, soldes, transactions, sécurité, disponibilité et coûts.
6. Sauvegarde/restauration ou procédure de retour arrière vérifiée.
7. Tests avant/après et critères d'arrêt.
8. Expiration de l'approbation et identité de l'approbateur OWNER.

L'approbation porte sur ce plan précis. Toute modification du plan, de la cible ou des permissions invalide l'approbation et exige une nouvelle validation. Une approbation ne peut jamais être déduite d'un succès CI, d'un message d'agent ou de la simple présence d'un secret.

### Coordination et traçabilité

- L'orchestrateur attribue une tâche avec un périmètre, un délai, un environnement et une liste d'outils autorisés.
- Les agents retournent un résultat structuré : observations, preuves, niveau de confiance, risques, fichiers modifiés et actions proposées.
- Les agents ne se transmettent pas de secrets ni de jetons. Ils partagent des références de secrets ou des résultats expurgés.
- Toutes les opérations sont corrélées par un identifiant de tâche et consignées dans un journal append-only lorsque la plateforme le permet.
- Un mécanisme d'arrêt d'urgence doit pouvoir suspendre les exécutions automatisées sans altérer les données métier.
- Les tentatives d'accès hors périmètre sont refusées et journalisées.

### Séquence de réalisation

**Lot 0 — Baseline et inventaire (lecture seule)**
- Exécuter l'audit Cloud Shell --full et vérifier les permissions réellement accordées.
- Inventorier les comptes de service, pools/providers WIF, APIs, journaux, ressources et coûts connus.
- Vérifier les réglages GitHub Actions, environnements protégés, règles de branche et secrets par métadonnées uniquement.
- Vérifier Supabase : projet/région, état Auth, migrations locales/distantes, RLS, fonctions et sauvegardes sans lire ni exposer de données personnelles.
- Inventorier Cloudflare et les cibles d'hébergement sans changer de configuration.

**Lot 1 — Socle de sécurité**
- Définir les identités séparées et les matrices IAM/GitHub/Supabase par agent.
- Ajouter les contrôles de validation OWNER, les journaux expurgés, les limites de durée et l'arrêt d'urgence.
- Tester les refus d'accès hors périmètre en préproduction.

**Lot 2 — Agents de diagnostic**
- Activer d'abord les agents Audit, Security et Monitor en lecture seule.
- Vérifier que leurs rapports ne contiennent ni secrets, ni jetons, ni données personnelles inutiles.
- Mesurer les faux positifs et la charge/coût avant d'étendre leur périmètre.

**Lot 3 — Agents de réparation**
- Autoriser DevOps et Repair à proposer des branches et PR isolées.
- Exécuter les tests et builds automatiquement.
- Interdire la fusion automatique vers main et toute écriture en production.

**Lot 4 — Connecteurs métier et données**
- Après validation des lots précédents, préparer les accès dédiés à Database et IA métier.
- Utiliser des données synthétiques en préproduction et des vues minimisées en lecture seule en production.
- Ne pas activer de flux d'argent réel, retraits, poker ou récompenses payantes avant validation du prestataire, de la conformité et des contrôles OWNER.

**Lot 5 — Opérations de production**
- Présenter chaque plan de changement au OWNER avec impacts, tests, coûts et rollback.
- Exécuter uniquement après approbation explicite et limitée.
- Vérifier l'état après opération et arrêter automatiquement en cas d'écart.

### Conditions de passage en production

Aucun agent ne reçoit un accès d'écriture de production tant que les conditions suivantes ne sont pas toutes remplies :
- inventaire authentifié et permissions vérifiées ;
- tests de sécurité et de non-régression réussis en préproduction ;
- procédure de restauration testée ;
- journaux et alertes opérationnels ;
- coûts et quotas documentés ;
- permissions minimales revues ;
- approbation OWNER explicite du périmètre et du plan.

## État réel à ne pas confondre avec la cible

À la date de cette PR, le dépôt contient le script d'audit et cette spécification. Les agents Cloud, Database, Security, IA et Monitor ne sont pas déclarés déployés ou opérationnels par ce document. Aucun accès Google Cloud, Supabase ou Cloudflare n'est créé par la simple présence de cette spécification. Les étapes nécessitant les sessions cloud de l'utilisateur restent en attente de leurs résultats et permissions effectifs.
