# CASH ZONE — audit technique complémentaire

Date : 2 décembre 2026  
Branche inspectée : `fix/root-files-audit-2026-12-02`

## Portée et limites

Revue du dépôt, des configurations JSONC, du manifeste/lockfile npm, des workflows GitHub Actions, des scripts CLI Supabase et des six Edge Functions. Le projet Supabase a aussi été interrogé en lecture seule. Aucun secret n'a été lu depuis un coffre; aucun déploiement, aucune migration, aucun changement de rôle et aucune modification de solde n'ont été effectués.

## Constats confirmés

### Dépendances et build
- `package.json` et `package-lock.json` utilisent npm / lockfile v3 ; les versions racines déclarées correspondent au manifeste du lockfile.
- Le projet exige Node.js `>=22.12.0`. Les workflows Node 22 doivent donc utiliser une version de runner qui fournit au moins 22.12.0.
- Le dépôt ne contient pas de `pnpm-lock.yaml` ni de `yarn.lock` à la racine ; ne pas mélanger les gestionnaires.
- Le workflow qualité précédent a exécuté `npm audit --audit-level=moderate` : 0 vulnérabilité signalée. Un nouveau run doit confirmer le résultat après les derniers commits.

### GitHub Actions
- Les workflows définissent déjà `contents: read` au niveau supérieur.
- Les actions utilisées ont été épinglées à des SHA complets vérifiés : checkout v7, setup-node v7, Pages v5, Google auth v3, setup-gcloud v3 et setup-terraform v4 (runtimes Node 24).
- Les workflows Google Cloud accordaient `id-token: write` au niveau du workflow entier, y compris aux jobs de validation sans authentification. Correction appliquée : permission OIDC limitée au job qui utilise Workload Identity Federation.
- Le workflow Pages ne publie que sur `main` (ou déclenchement manuel sur `main`) ; une poussée sur cette branche d'audit ne déclenche pas la publication Pages.
- Le workflow Pages utilisait une ancienne clé anon publique codée en dur en plus de la clé publishable. Correction appliquée : l'ancienne clé de compatibilité est désormais lue depuis la variable Actions `VITE_SUPABASE_ANON_KEY`. Cette variable doit être créée uniquement si la clé de compatibilité est réellement nécessaire ; le build utilise prioritairement la clé publishable déjà définie dans le workflow. Les deux valeurs sont publiques et ne doivent jamais être confondues avec une clé service-role.

### Supabase et scripts
- `supabase/config.jsonc` est le fichier actif; `config.toml` a été conservé sous `config.toml.legacy` pour éviter l'ambiguïté de priorité du CLI. Les six fonctions y sont déclarées : `telegram-auth` et `ayet-rewards` avec `verify_jwt=false`; les quatre autres avec `verify_jwt=true`. Telegram et AYET restent protégées par leurs validations HMAC métier.
- Les quatre autres fonctions ont `verify_jwt = true`.
- Les 26 versions/noms distants sont alignés avec les noms locaux; `npm run supabase:migrations:verify` vérifie le snapshot. `scripts/supabase-push.sh` utilise Supabase CLI v3.5.0 et un dry-run par défaut. L'application réelle exige `CASH_ZONE_MIGRATIONS_RECONCILED=true`, `CASH_ZONE_MIGRATION_CONTENTS_VERIFIED=true`, `CASH_ZONE_BACKUP_VERIFIED=true` et `CASH_ZONE_APPLY_MIGRATIONS=true`.
- Correction appliquée dans `scripts/supabase-check.mjs` : un défaut de privilège API ne recommande plus d'appliquer automatiquement une ancienne migration ; le diagnostic demande désormais une revue ciblée des grants, RLS et de l'historique réconcilié.
- Ne pas exécuter `supabase db push`, `supabase/setup.sql`, ni les scripts de déploiement pendant l'audit.

### Agents IA et fonctions Edge
- `private-chat` vérifie la session Supabase, lit le rôle `profiles.role` côté serveur et réserve l'assistant au rôle OWNER. La clé OpenAI est lue uniquement dans l'environnement serveur.
- `owner-control-agent` exige le drapeau serveur `OWNER_AGENT_ENABLED=true`, valide la session et le rôle OWNER, et indique explicitement au modèle qu'il est en lecture seule et ne possède aucun outil d'exécution.
- `prediction-agent` applique une limite via RPC et refuse d'afficher une analyse sans citation URL HTTPS renvoyée par la recherche web. Le contrôle visible vérifie la présence de l'en-tête Authorization ; la vérification effective du JWT et de l'identité dépend aussi de la fonction RPC `consume_prediction_agent_quota` et de ses droits SQL. À valider en revue SQL dédiée avant toute ouverture plus large.
- `telegram-auth` valide la signature HMAC de `initData`, l'âge des données et l'identifiant Telegram avant les opérations serveur. Conserver `TELEGRAM_BOT_TOKEN` exclusivement côté serveur.
- `ayet-rewards` vérifie une signature HMAC, l'emplacement publicitaire allowlisté et délègue le crédit à une fonction SQL réservée à `service_role`. La migration source est explicitement une photographie d'un état déjà appliqué : ne pas la rejouer. Revue supplémentaire recommandée sur les valeurs de rappel, le montant de conversion et le montant de chargeback, avec tests unitaires avant toute modification.
- `integration-control-agent` exige une session récente AAL2, confirme le rôle OWNER en base, limite les noms de secrets par allowlist et masque les valeurs lors de l'inventaire. Les opérations sensibles nécessitent une demande puis une approbation explicite et un journal d'audit. Ne pas activer ce service avant de vérifier les secrets du fournisseur et le flux MFA en environnement de test.

## Corrections appliquées sur cette branche

- Réalignement des 26 fichiers de migration sur les versions/noms distants, sans modifier les blobs SQL.
- Ajout d'un snapshot d'historique et d'un vérificateur de noms/versions.
- Migration de la configuration active vers JSONC; TOML conservé en fichier legacy.
- Mise à jour des actions GitHub vers des versions Node 24 épinglées à SHA complets.
- Mise à jour Terraform CLI de 1.9.8 à 1.17.2; setup-terraform v4.0.1.

1. Réduction de `id-token: write` au seul job Google Cloud qui s'authentifie réellement dans `google-cloud-audit.yml`.
2. Réduction de `id-token: write` au seul job Terraform plan dans `google-cloud-terraform-plan.yml`.
3. Suppression de la clé anon publique historique codée en dur dans le workflow Pages ; compatibilité éventuelle via la variable Actions `VITE_SUPABASE_ANON_KEY`.
4. Remplacement du conseil dangereux de migration automatique dans le diagnostic `supabase-check.mjs` par une consigne de revue non destructive.

## À faire avant toute mise en production

1. Activer la protection contre les mots de passe compromis dans Supabase Auth et configurer MFA/AAL2 OWNER.
2. Vérifier la présence des secrets requis côté serveur (noms uniquement, sans exposer les valeurs) et tester les parcours privés.
3. Tester 401/403, les quotas, les callbacks Telegram/AYET signés et les contrôles OWNER dans un environnement de test.
4. Créer/restaurer un environnement staging, vérifier une sauvegarde restaurable et exécuter le dry-run Supabase avant toute migration.
5. Exécuter le plan Terraform Google Cloud depuis une session WIF autorisée; aucun `apply` n'est prévu dans cette étape.
6. Confirmer les origines CORS/Auth finales pour Pages, Cloudflare et Telegram avant la recette réelle.

1. Relancer le workflow de qualité après les derniers commits et confirmer le build + smoke tests.
2. Vérifier le résultat `npm audit --audit-level=moderate` dans ce nouveau run; ne pas mettre à jour le lockfile sans examiner les changements.
3. Vérifier si `VITE_SUPABASE_ANON_KEY` est nécessaire. Si oui, créer la variable Actions de même nom avec la clé publique anon ; sinon laisser la variable absente et utiliser la clé publishable.
4. Épingler les actions tierces sur des SHA complets vérifiés depuis leurs dépôts officiels, puis activer la politique GitHub correspondante.
5. Revoir la RPC `consume_prediction_agent_quota`, les politiques RLS et les fonctions `SECURITY DEFINER` individuellement.
6. Tester les fonctions Telegram et AYET avec des callbacks de test signés, sans créditer de solde réel.
7. Réconcilier la liste des migrations locales avec l'historique distant et vérifier une sauvegarde restaurable avant toute migration.
8. Confirmer les origines CORS / Auth finales pour GitHub Pages, Cloudflare et Telegram ; supprimer les origines historiques seulement après recette.

## Statut

Après le commit `1ad2241`, les workflows ont confirmé :
- qualité : run `46973748119` et run PR `46973762072` réussis;
- `npm audit` : 0 vulnérabilité;
- configuration Supabase JSONC et vérification des 26 versions/noms : réussies;
- build Vite, UX smoke checks et vérification du bundle : réussis;
- GitHub Pages : build/artefact réussis, publication ignorée car la branche est une PR;
- Terraform fmt/validate : réussis; plan ignoré faute de déclenchement manuel et de contexte WIF.

Aucun changement de données, aucune migration, aucun déploiement Edge Function, aucun `terraform apply` et aucune publication en production n'ont été effectués.
