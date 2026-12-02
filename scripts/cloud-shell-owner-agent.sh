#!/usr/bin/env bash
# CASH ZONE Cloud Shell OWNER automation
# Safe-by-default: plans first, asks before applying, never grants Owner/Editor to automation.
set -Eeuo pipefail

PROJECT_ID="${PROJECT_ID:-scenic-edition-516510-v4}"
REPO="${GITHUB_REPOSITORY:-lekmask/Cash-zone}"
STATE_BUCKET="${TF_STATE_BUCKET:-cash-zone-tfstate-scenic-edition-516510-v4}"
ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
LOG_DIR="${ROOT}/.cloud-shell-owner"
mkdir -p "$LOG_DIR"
chmod 700 "$LOG_DIR"

say(){ printf '\n[ CASH ZONE ] %s\n' "$*"; }
die(){ printf '\nERREUR: %s\n' "$*" >&2; exit 1; }
confirm(){
  local answer
  read -r -p "$1 [oui/N] " answer
  [[ "$answer" == "oui" ]]
}
need(){ command -v "$1" >/dev/null 2>&1 || die "Commande manquante: $1"; }

need gcloud
need terraform
need git

say "Vérification de la session Google Cloud"
ACTIVE_ACCOUNT="$(gcloud auth list --filter=status:ACTIVE --format='value(account)' | head -n1)"
[[ -n "$ACTIVE_ACCOUNT" ]] || die "Aucun compte Google actif. Lancez: gcloud auth login"
gcloud config set project "$PROJECT_ID" >/dev/null
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)' 2>/dev/null)" || die "Projet inaccessible: $PROJECT_ID"
printf 'Compte actif : %s\nProjet : %s (%s)\n' "$ACTIVE_ACCOUNT" "$PROJECT_ID" "$PROJECT_NUMBER"

say "Contrôle du rôle OWNER personnel"
IAM_FILE="$LOG_DIR/project-iam-before.json"
gcloud projects get-iam-policy "$PROJECT_ID" --format=json > "$IAM_FILE"
if ! ACTIVE_ACCOUNT="$ACTIVE_ACCOUNT" python3 - "$IAM_FILE" <<'PY'
import json, os, sys
p=json.load(open(sys.argv[1]))
email=os.environ["ACTIVE_ACCOUNT"]
ok=any(b.get("role")=="roles/owner" and any(m in (f"user:{email}", f"serviceAccount:{email}") for m in b.get("members",[])) for b in p.get("bindings",[]))
print("Rôle roles/owner confirmé pour le compte actif." if ok else "Le compte actif n'a pas de binding roles/owner direct.")
sys.exit(0 if ok else 1)
PY
then
  die "Le compte actif n'est pas confirmé OWNER. Aucun changement appliqué. Ouvre Cloud Shell avec le compte OWNER personnel."
fi

say "Précontrôles Terraform"
terraform -version
git status --short
[[ -d "$ROOT/infra/google-cloud/bootstrap" && -d "$ROOT/infra/google-cloud" ]] || die "Lancez ce script depuis le dépôt CASH ZONE."
cd "$ROOT"

say "PHASE 1/2 — Bucket privé d'état Terraform"
cd "$ROOT/infra/google-cloud/bootstrap"
terraform init
terraform fmt -check
terraform validate
terraform plan -out="$LOG_DIR/bootstrap.tfplan"
say "Le plan bootstrap est enregistré dans $LOG_DIR/bootstrap.tfplan"
if confirm "Appliquer uniquement le plan affiché ci-dessus (création bucket privé avec protection suppression) ?"; then
  terraform apply "$LOG_DIR/bootstrap.tfplan"
else
  die "Arrêt demandé. Aucun apply bootstrap."
fi

say "PHASE 2/2 — Identité audit + Workload Identity Federation GitHub"
cd "$ROOT/infra/google-cloud"
terraform init \
  -backend-config="bucket=$STATE_BUCKET" \
  -backend-config="prefix=terraform/state"
terraform fmt -check
terraform validate
terraform plan -out="$LOG_DIR/cash-zone-gcp-wif.tfplan"
say "Vérifie le plan: il doit limiter l'agent GitHub à la lecture et ne jamais créer Owner/Editor."
if confirm "Appliquer le plan WIF et le compte technique en lecture seule ?"; then
  terraform apply "$LOG_DIR/cash-zone-gcp-wif.tfplan"
else
  die "Arrêt demandé. Aucun apply WIF."
fi

say "Vérification finale des sorties Terraform"
terraform output
say "Contrôle IAM après application"
gcloud projects get-iam-policy "$PROJECT_ID" --format=json > "$LOG_DIR/project-iam-after.json"
gcloud iam service-accounts list --project "$PROJECT_ID" --filter="email:cash-zone-gha-audit@$PROJECT_ID.iam.gserviceaccount.com" --format="table(email,disabled)"
say "Terminé. Rapports privés locaux: $LOG_DIR"
say "Étape restante: renseigner les variables GitHub GCP_PROJECT_ID, GCP_WIF_PROVIDER et GCP_AUDIT_SERVICE_ACCOUNT, puis lancer le workflow Google Cloud read-only audit."
say "Aucun compte OWNER existant n'a été modifié; aucune clé JSON n'a été créée."
