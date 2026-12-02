#!/usr/bin/env bash
# CASH ZONE OWNER audit — read-only. This script never changes cloud or app resources.
set -Eeuo pipefail

PROJECT_ID="${GCP_PROJECT_ID:-scenic-edition-516510-v4}"
MODE="${1:---full}"
if ROOT="$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel 2>/dev/null)"; then\n  :\nelse\n  ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"\nfi

section() { printf '\n===== %s =====\n' "$1"; }
fail() { printf 'ERROR: %s\n' "$1" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1 || fail "Commande requise absente : $1"; }

section "CASH ZONE — audit interne en lecture seule"
printf 'Projet cible : %s\n' "$PROJECT_ID"
printf 'Mode : %s\n' "$MODE"
printf 'Racine dépôt : %s\n' "$ROOT"

[[ "$PROJECT_ID" =~ ^[a-z][a-z0-9-]{4,28}[a-z0-9]$ ]] || fail "Identifiant GCP invalide."

section "Contrôles du dépôt"
have git
git -C "$ROOT" rev-parse --is-inside-work-tree >/dev/null
git -C "$ROOT" status --short
printf 'Branche : '
git -C "$ROOT" branch --show-current
printf 'Dernier commit : '
git -C "$ROOT" log -1 --format='%h %s'

for path in package.json index.html src/main.jsx src/App.jsx supabase/migrations infra/google-cloud; do
  [[ -e "$ROOT/$path" ]] || fail "Élément attendu absent : $path"
done
printf 'Structure essentielle : OK\n'

if [[ "$MODE" == "--static" ]]; then
  have bash
  bash -n "${BASH_SOURCE[0]}"
  printf '\nRésultat : contrôles statiques réussis. Aucun accès cloud ni changement effectué.\n'
  exit 0
fi

[[ "$MODE" == "--full" ]] || fail "Usage : $0 [--static|--full]"
have gcloud
have jq

section "Authentification Google Cloud"
ACTIVE_COUNT="$(gcloud auth list --format=json 2>/dev/null | jq '[.[] | select(.status == "ACTIVE")] | length')"
if [[ "$ACTIVE_COUNT" -lt 1 ]]; then
  printf 'BLOQUÉ : aucun compte gcloud actif. Authentifie-toi avec : gcloud auth login --no-launch-browser\n' >&2
  exit 2
fi
printf 'Compte gcloud actif : oui (identité non affichée)\n'

section "Projet GCP"
gcloud projects describe "$PROJECT_ID" --format='table(projectId,projectNumber,lifecycleState)'

section "Résumé IAM (rôles uniquement, identités masquées)"
gcloud projects get-iam-policy "$PROJECT_ID" --format=json |
  jq -r '.bindings[].role' | sort | uniq -c | sort -k2

section "Comptes de service"
SA_COUNT="$(gcloud iam service-accounts list --project="$PROJECT_ID" --format=json | jq 'length')"
printf 'Nombre de comptes de service : %s\n' "$SA_COUNT"

section "Workload Identity Federation"
WIF_COUNT="$(gcloud iam workload-identity-pools list --location=global --project="$PROJECT_ID" --format=json | jq 'length')"
printf 'Nombre de pools WIF : %s\n' "$WIF_COUNT"

section "APIs activées"
gcloud services list --enabled --project="$PROJECT_ID" --format='value(config.name)' | sort

section "Fin"
printf 'Audit terminé. Ce script n'a exécuté aucune commande de création, modification, suppression, déploiement ou migration.\n'
