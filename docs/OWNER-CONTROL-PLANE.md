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
