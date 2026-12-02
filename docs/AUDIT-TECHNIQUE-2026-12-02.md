# CASH ZONE — audit technique complémentaire

Date : 2 décembre 2026  
Branche inspectée : `fix/root-files-audit-2026-12-02`

## Portée et limites

Revue statique des fichiers de configuration, du manifeste et lockfile npm, des workflows GitHub Actions, des scripts CLI Supabase et des six Edge Functions référencées dans `supabase/config.toml`. Aucune connexion au runtime Supabase ou Google Cloud n'a été exécutée dans cette revue. Aucun secret n'a été lu depuis un coffre, aucun déploiement, aucune migration, aucun changement de rôle et aucune modification de solde n'ont été effectués.

## Constats confirmés

### Dépendances et build
- `package.json` et `package-lock.json` utilisent npm / lockfile v3 ; les versions racines déclarées correspondent au manifeste du lockfile.
- Le projet exige Node.js `>=22.12.0`. Les workflows Node 22 doivent donc utiliser une version de runner qui fournit au moins 22.12.0.
- Le dépôt ne contient pas de `pnpm-lock.yaml` ni de `yarn.lock` à la racine ; ne pas mélanger les gestionnaires.
- La commande `audit:dependencies` existe, mais aucun résultat `npm audit` n'a été obtenu pendant cette revue distante. Le statut des vulnérabilités dépendances reste donc non vérifié.

### GitHub Actions
- Les workflows définissent déjà `contents: read` au niveau supérieur.
- Plusieurs actions tierces sont référencées par tags mutables (`@v4`, `@v3`, `@v2`) au lieu de SHA complets. À traiter dans une passe dédiée après vérification des SHA amont.
- Les workflows Google Cloud accordaient `id-token: write` au niveau du workflow entier, y compris aux jobs de validation sans authentification. Correction appliquée : permission OIDC limitée au job qui utilise Workload Identity Federation.
- Le workflow Pages ne publie que sur `main` (ou déclenchement manuel sur `main`) ; une poussée sur cette branche d'audit ne déclenche pas la publication Pages.
- Le workflow Pages utilisait une ancienne clé anon publique codée en dur en plus de la clé publishable. Correction appliquée : l'ancienne clé de compatibilité est désormais lue depuis la variable Actions `VITE_SUPABASE_ANON_KEY`. Cette variable doit être créée uniquement si la clé de compatibilité est réellement nécessaire ; le build utilise prioritairement la clé publishable déjà définie dans le workflow. Les deux valeurs sont publiques et ne doivent jamais être confondues avec une clé service-role.

### Supabase et scripts
- `supabase/config.toml` configure `telegram-auth` et `ayet-rewards` avec `verify_jwt = false`. Cela est cohérent avec leurs mécanismes dédiés : vérification HMAC Telegram et signature HMAC AYET côté fonction. Ces fonctions doivent rester protégées par leur validation métier.
- Les quatre autres fonctions ont `verify_jwt = true`.
- `scripts/supabase-push.sh` bloque les migrations tant que `CASH_ZONE_MIGRATIONS_RECONCILED=true` n'est pas défini. Conserver cette barrière : les versions distantes et locales ont déjà été signalées comme non alignées.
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

1. Réduction de `id-token: write` au seul job Google Cloud qui s'authentifie réellement dans `google-cloud-audit.yml`.
2. Réduction de `id-token: write` au seul job Terraform plan dans `google-cloud-terraform-plan.yml`.
3. Suppression de la clé anon publique historique codée en dur dans le workflow Pages ; compatibilité éventuelle via la variable Actions `VITE_SUPABASE_ANON_KEY`.
4. Remplacement du conseil dangereux de migration automatique dans le diagnostic `supabase-check.mjs` par une consigne de revue non destructive.

## À faire avant toute mise en production

1. Exécuter le workflow de qualité sur cette branche et confirmer le build + smoke tests.
2. Exécuter `npm audit --audit-level=moderate` dans un environnement contrôlé ; ne pas mettre à jour le lockfile sans examiner les changements.
3. Vérifier si `VITE_SUPABASE_ANON_KEY` est nécessaire. Si oui, créer la variable Actions de même nom avec la clé publique anon ; sinon laisser la variable absente et utiliser la clé publishable.
4. Épingler les actions tierces sur des SHA complets vérifiés depuis leurs dépôts officiels, puis activer la politique GitHub correspondante.
5. Revoir la RPC `consume_prediction_agent_quota`, les politiques RLS et les fonctions `SECURITY DEFINER` individuellement.
6. Tester les fonctions Telegram et AYET avec des callbacks de test signés, sans créditer de solde réel.
7. Réconcilier la liste des migrations locales avec l'historique distant et vérifier une sauvegarde restaurable avant toute migration.
8. Confirmer les origines CORS / Auth finales pour GitHub Pages, Cloudflare et Telegram ; supprimer les origines historiques seulement après recette.

## Statut

Les corrections effectuées sont limitées aux workflows et au diagnostic local. Aucun changement de données ou de configuration distante n'a été réalisé. Le résultat du build n'est pas déclaré réussi tant que le workflow de qualité n'a pas terminé.
