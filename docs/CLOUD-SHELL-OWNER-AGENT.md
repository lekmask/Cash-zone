# Agent CASH ZONE — Cloud Shell OWNER

## But
Automatiser le bootstrap Google Cloud du dépôt `lekmask/Cash-zone` depuis la session Cloud Shell authentifiée du compte personnel OWNER.

## Ce que l'agent automatise
1. Vérifie le compte Google actif, l'accès au projet et le binding `roles/owner` du compte actif.
2. Prépare puis applique, après confirmation interactive, le bucket Terraform privé avec versioning et protection contre la suppression.
3. Initialise Terraform avec état distant.
4. Prépare puis applique, après confirmation interactive, le compte technique `cash-zone-gha-audit`, les rôles strictement en lecture seule et Workload Identity Federation limitée au dépôt et à `refs/heads/main`.
5. Vérifie les sorties Terraform et relit la politique IAM.

## Lancer depuis iPhone / Cloud Shell
Ouvre Cloud Shell dans le projet :
https://console.cloud.google.com/cloudshell?project=scenic-edition-516510-v4

Puis colle ces commandes :
```bash
git clone https://github.com/lekmask/Cash-zone.git
cd Cash-zone
bash scripts/cloud-shell-owner-agent.sh
```

Si le dépôt est déjà présent :
```bash
cd ~/Cash-zone
git pull
bash scripts/cloud-shell-owner-agent.sh
```

L'agent demande confirmation avant chaque `terraform apply`. Lire les plans affichés avant de répondre `oui`.

## Limites de sécurité
- Le compte personnel OWNER reste le seul administrateur humain.
- Le compte GitHub Actions reçoit uniquement `roles/viewer`, `roles/logging.viewer`, `roles/monitoring.viewer` et `roles/serviceusage.serviceUsageViewer`.
- WIF est restreint à `lekmask/Cash-zone` et `refs/heads/main`.
- Aucun rôle Owner/Editor, aucune clé JSON, aucune suppression de ressources ou modification d'un OWNER existant.
- Le script s'arrête si le compte actif n'est pas explicitement OWNER.
- Les plans et rapports sont conservés dans `.cloud-shell-owner/`, dossier local ignoré par Git si le dépôt l'ignore; ne jamais les publier.

## Étapes non automatisables par ce script
Après succès Terraform, copier les trois sorties dans les variables du dépôt GitHub :
Settings → Secrets and variables → Actions → Variables :
- `GCP_PROJECT_ID`
- `GCP_WIF_PROVIDER`
- `GCP_AUDIT_SERVICE_ACCOUNT`

Puis lancer le workflow `Google Cloud read-only audit`. Le script n'a pas accès à la session GitHub UI et ne peut pas créer ces variables à ta place.

## État
Ce script et cette documentation sont proposés dans une Pull Request. Rien n'est exécuté dans le projet Google Cloud tant que tu ne le lances pas dans ta session Cloud Shell.
