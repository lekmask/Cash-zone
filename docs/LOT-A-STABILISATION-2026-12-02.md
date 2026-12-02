# CASH ZONE — Rapport du Lot A : stabilisation non destructive

Date : 2 décembre 2026  
Branche : `fix/root-files-audit-2026-12-02`  
Commit audité : `d23296ccd70f07430d97cd88f9646f0c90513c28`

## 1. Résultat

**Contrôles automatisés : réussis.** Le workflow GitHub Actions `CASH ZONE - Quality checks`, exécution #572 (run `46977520047`), a terminé avec `success` sur le commit audité.

| Contrôle | Résultat observé |
|---|---|
| Runner Node.js / npm | Node v22.23.5 ; npm 10.9.9 |
| Installation reproductible | `npm ci` : 31 paquets installés |
| Audit npm | 0 vulnérabilité détectée |
| Configuration Supabase CLI | `supabase/config.jsonc` valide avec Supabase CLI 3.5.0 |
| Historique des migrations | 26 versions distantes rapprochées de 26 fichiers locaux ; 0 migration locale en attente |
| Build frontend | Vite 8.4.0 : réussi |
| Smoke tests UX | Réussis |
| Vérification HTML / assets générés | Réussie ; racine React et assets présents |

## 2. Workflows inventoriés

- `.github/workflows/quality-checks.yml` : déclenché sur les pushes de toutes les branches, PR vers `main` et lancement manuel. Permissions globales limitées à `contents: read`. Les actions checkout/setup-node sont épinglées sur des SHA.
- `.github/workflows/deploy-pages.yml` : build sur push/PR vers `main`; publication limitée au push sur `main` ou au lancement manuel depuis `main`. Les permissions d'écriture Pages et OIDC sont limitées au job de déploiement.
- `.github/workflows/google-cloud-audit.yml` : audit manuel/planifié ; accès OIDC dans le seul job Google Cloud facultatif.
- `.github/workflows/google-cloud-terraform-plan.yml` : validation sans identifiants sur PR ciblées ; plan distant uniquement sur lancement manuel et si le bucket d'état est configuré.
- `.github/workflows/google-cloud-terraform-validate.yml` : validation Terraform sans backend distant sur PR ciblées ou lancement manuel.

Aucune modification de workflow n'a été nécessaire à ce stade : les contrôles visibles sont cohérents avec une séparation lecture seule / déploiement et des permissions ciblées.

## 3. Migrations : résultat et limite

Le contrôle automatisé confirme uniquement la correspondance des **26 couples version/nom** entre `supabase/migrations/remote-history.json` et les noms de fichiers SQL locaux. Il ne compare pas de checksum SQL et ne certifie donc pas, à lui seul, l'identité octet par octet du contenu local et distant.

**Mesure conservatoire :** conserver le verrou de `supabase:push`. Ne pas exécuter `supabase:push`, `supabase:deploy`, `supabase:repair:sql` ni `setup.sql` sur le projet existant avant la revue complète des contenus et une sauvegarde restaurable.

## 4. Frontend et écran noir

- `src/main.jsx` vérifie la présence de `#root` et installe un Error Boundary React qui affiche un écran de récupération en cas d'erreur de rendu.
- `src/supabase.js` refuse de créer le client si l'URL ou la clé publique est absente/invalide ; l'application dispose d'un état de configuration dans le parcours d'authentification.
- Le build réussi confirme que les imports et dépendances statiques nécessaires à la compilation sont résolus.
- Les smoke tests actuels vérifient des garde-fous source/UX et les assets générés ; ils ne remplacent pas un test navigateur E2E ni une vérification de la console sur appareil.

**Non reproduit dans cet audit :** l'écran noir sur un appareil iPhone/Android. Les URL de publication GitHub Pages et Cloudflare Worker n'ont pas pu être inspectées par le navigateur de vérification disponible. Il faut donc encore tester le commit publié, la console navigateur, le chargement des variables `VITE_*`, les redirections Auth et les erreurs réseau sur une Preview réelle.

## 5. Modifications et opérations

- Aucun fichier applicatif modifié pendant ce Lot A.
- Aucune migration appliquée ; aucune Edge Function déployée.
- Aucune donnée, transaction, solde, permission ou clé Supabase modifiée.
- Aucun déploiement effectué.
- Aucune fusion vers `main` effectuée.

## 6. Suite requise

1. Obtenir une Preview accessible du commit exact et reproduire le parcours sur mobile et desktop.
2. Examiner la console navigateur et les requêtes réseau si l'écran noir persiste.
3. Compléter la comparaison des contenus SQL locaux avec les versions distantes ; le contrôle de noms seul ne suffit pas.
4. Si un défaut reproductible est trouvé, le corriger dans un commit isolé sur cette branche et relancer la CI.
5. Garder la fusion vers `main` et tout déploiement de production bloqués jusqu'à validation de la Preview et des migrations.
