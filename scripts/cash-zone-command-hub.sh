#!/usr/bin/env bash
# CASH ZONE command hub: one read-only health check for connected CLI environments.
set -Eeuo pipefail

ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$ROOT"
PROJECT_ID="${PROJECT_ID:-scenic-edition-516510-v4}"
SUPABASE_PROJECT_REF="${SUPABASE_PROJECT_REF:-gsybqmxspsuvtypmhtwr}"
WORKER_NAME="${CLOUDFLARE_WORKER:-cash-zone}"
MODE="${1:-check}"
PASS=0
WARN=0
FAIL=0

ok(){ printf '  [OK]   %s\n' "$*"; PASS=$((PASS+1)); }
warn(){ printf '  [INFO] %s\n' "$*"; WARN=$((WARN+1)); }
bad(){ printf '  [MANQ] %s\n' "$*"; FAIL=$((FAIL+1)); }
section(){ printf '\n=== %s ===\n' "$*"; }
has(){ command -v "$1" >/dev/null 2>&1; }

case "$MODE" in
  check|build|help) ;;
  *) echo "Usage: $0 [check|build|help]"; exit 2 ;;
esac

if [[ "$MODE" == "help" ]]; then
  cat <<'HELP'
CASH ZONE — hub des environnements de commande

  bash scripts/cash-zone-command-hub.sh check   Vérifications en lecture seule
  bash scripts/cash-zone-command-hub.sh build   Vérifications + build Vite local

Le hub ne crée pas de connexion, ne modifie aucun rôle, ne déploie rien
et n'affiche jamais les valeurs des variables d'environnement/secrets.
HELP
  exit 0
fi

section "Dépôt GitHub"
if has git; then
  ok "Git disponible"
  git remote get-url origin >/dev/null 2>&1 && ok "Remote origin configuré" || warn "Remote origin absent"
  printf '  Branche : '; git branch --show-current || true
  printf '  Commit  : '; git rev-parse --short HEAD || true
  [[ -z "$(git status --porcelain)" ]] && ok "Arbre de travail propre" || warn "Modifications locales présentes (non modifiées)"
else bad "git absent"; fi

section "GitHub CLI / Actions"
if has gh; then
  if gh auth status >/dev/null 2>&1; then ok "GitHub CLI authentifié"; else warn "GitHub CLI installé mais non authentifié — lancer: gh auth login"; fi
else warn "GitHub CLI absent — installer gh si l'accès CLI GitHub est nécessaire"; fi

section "Google Cloud / Terraform"
if has gcloud; then
  ACTIVE="$(gcloud auth list --filter=status:ACTIVE --format='value(account)' 2>/dev/null | head -n1 || true)"
  if [[ -n "$ACTIVE" ]]; then
    ok "Google Cloud authentifié (compte actif masqué)"
    if gcloud projects describe "$PROJECT_ID" --format='value(projectId)' >/dev/null 2>&1; then
      ok "Projet Google Cloud accessible: $PROJECT_ID"
    else warn "Projet inaccessible ou permission insuffisante: $PROJECT_ID"; fi
  else warn "gcloud présent mais aucune session active — lancer: gcloud auth login"; fi
else warn "gcloud absent (normal hors Cloud Shell)"; fi
if has terraform; then terraform version | head -n1; ok "Terraform disponible"; else warn "Terraform absent"; fi

section "Supabase"
if has supabase; then
  if supabase projects list >/dev/null 2>&1; then ok "Supabase CLI authentifié et accès aux projets confirmé"
  else warn "Supabase CLI présent mais connexion à vérifier — lancer: supabase login"; fi
else warn "Supabase CLI absent — utiliser la CLI officielle dans Cloud Shell ou l'environnement de développement"; fi
if [[ -f "supabase/config.jsonc" ]]; then ok "Configuration Supabase JSONC locale présente"; else warn "supabase/config.jsonc absent"; fi
printf '  Projet cible configuré : %s\n' "$SUPABASE_PROJECT_REF"

section "Cloudflare / Wrangler"
if has wrangler; then
  if wrangler whoami >/dev/null 2>&1; then ok "Wrangler authentifié"
  else warn "Wrangler présent mais non authentifié — lancer: wrangler login"; fi
else warn "Wrangler absent — lancer: npm install (si dépendance déclarée) ou utiliser npx wrangler"; fi
printf '  Worker cible : %s\n' "$WORKER_NAME"

section "Node.js / application"
if has node; then node --version; ok "Node.js disponible"; else bad "Node.js absent"; fi
if has npm; then npm --version; ok "npm disponible"; else bad "npm absent"; fi
if [[ -d node_modules ]]; then ok "Dépendances node_modules présentes"; else warn "Dépendances non installées — lancer: npm ci"; fi
if [[ "$MODE" == "build" ]]; then
  [[ -f package-lock.json ]] || { bad "package-lock.json absent; build annulé pour éviter une installation non déterministe"; exit 1; }
  npm ci
  npm run build
  ok "Build Vite terminé"
fi

section "Résumé"
printf 'OK: %s | À connecter/contrôler: %s | Manquants/erreurs: %s\n' "$PASS" "$WARN" "$FAIL"
printf '\nLe hub vérifie les sessions sans les fusionner. Chaque fournisseur conserve son propre compte et ses autorisations.\n'
[[ "$FAIL" -eq 0 ]]
