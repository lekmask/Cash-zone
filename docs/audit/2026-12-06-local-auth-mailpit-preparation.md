# CASH ZONE — Préparation locale Auth + Mailpit à coût nul

Date : 2026-12-06  
Branche isolée : `prep/local-auth-mailpit-zero-cost-2026-12-06`

## Statut et périmètre

**Préparation documentaire uniquement.** Cette branche ajoute ce mode opératoire sans modifier la configuration suivie, les migrations SQL, les secrets, les comptes, les données, les services distants ni les workflows CI.

Pendant cette préparation :
- aucun Docker n'a été démarré ;
- aucune commande Supabase CLI n'a été exécutée ;
- aucune migration n'a été rejouée ;
- aucun projet ou branche Supabase hébergé n'a été créé ;
- aucun secret ou identifiant de production n'a été lu ou copié ;
- aucun déploiement n'a été déclenché.

La suite devra être exécutée uniquement sur une copie de travail locale isolée, après vérification des prérequis. Les emails Auth locaux sont capturés par Mailpit et ne quittent pas la machine.

## État du dépôt observé

- Configuration active : `supabase/config.jsonc` (ne pas réactiver `config.toml.legacy`).
- `local_smtp.enabled` est déjà à `true`.
- Interface Mailpit locale : port `54324` (valeur configurée).
- Le port SMTP local est celui fourni par la configuration Supabase locale ; ne pas ajouter de SMTP tiers.
- `auth.email.enabled` est à `true`.
- `auth.email.enable_confirmations` est actuellement à `false`. Les inscriptions locales ne déclencheront donc pas d'email de confirmation tant que cette option n'est pas activée dans la copie jetable uniquement.
- Le `site_url` et certaines URL de redirection de la configuration suivie mentionnent des URL de l'application hébergée. Elles ne doivent pas être reprises telles quelles pour le bac à sable Auth local.
- `supabase/seed.sql` est intentionnellement vide.
- `scripts/verify-migration-history.mjs` contrôle les versions et les correspondances de noms locales par rapport au snapshot ; il ne vérifie pas les empreintes SQL et ne se connecte pas à la base distante.
- Le snapshot `supabase/migrations/remote-history.json` est un relevé de référence du 5 décembre 2026 : il indique 59 versions observées côté production et 10 fichiers locaux supplémentaires en attente dans ce relevé. C'est un instantané de traçabilité, pas une preuve de l'état actuel ni un contrôle cryptographique des migrations.

## Préparation isolée à réaliser plus tard

1. Vérifier localement les prérequis sans lancer de service : Node.js 22.12+, npm, Docker Desktop/Engine disponible mais arrêté, et Supabase CLI v3.5.0 ou version compatible avec `config.jsonc`.
2. Créer un dossier temporaire hors du dépôt, par exemple `/tmp/cash-zone-auth-local`. Ne pas utiliser le répertoire de travail de production ni un dossier synchronisé.
3. Copier uniquement les éléments nécessaires à la recette locale : `supabase/config.jsonc`, `supabase/migrations/*.sql`, `supabase/seed.sql` et `supabase/tests/` si présent. Ne pas copier `.env*`, `.temp/`, `.branches/`, des sauvegardes, des clés, ni le snapshot `remote-history.json`.
4. Dans la copie temporaire uniquement :
   - remplacer `project_id` par `cash-zone-auth-local` ;
   - mettre `auth.site_url` sur `http://127.0.0.1:5173` ;
   - remplacer la liste `auth.additional_redirect_urls` par les seules URL locales nécessaires (`http://127.0.0.1:5173` et `http://localhost:5173`) ;
   - activer `auth.email.enable_confirmations` ;
   - conserver `local_smtp.enabled: true` ;
   - ne configurer aucun SMTP externe, OAuth secret, clé Blomp, clé IA ou secret de production.
5. Avant tout démarrage, relire la configuration temporaire et confirmer qu'elle ne contient aucune URL distante ni aucun secret. Ne jamais exécuter `supabase link`, `supabase db push`, `supabase config push`, `supabase functions deploy` ou une commande avec `--remote`.
6. Seulement lors d'une exécution ultérieure explicitement décidée : démarrer la stack locale depuis le dossier temporaire, vérifier que les URL indiquées par le statut sont strictement locales, puis utiliser la clé publishable locale uniquement.
7. Ouvrir Mailpit sur `http://127.0.0.1:54324` et vérifier la réception locale des emails de confirmation et de récupération. Ne pas cliquer sur un lien d'email hébergé en production.
8. Tester avec des identités fictives réservées à cette base jetable : inscription, email de confirmation, connexion, récupération/réinitialisation, restauration de session, rafraîchissement, déconnexion, expiration et erreurs réseau.
9. Après les tests, arrêter la stack locale. La suppression de la base locale ne doit concerner que ce dossier jetable. Conserver un relevé des résultats sans email réel, mot de passe, token, JWT ou clé.

## Garde-fous spécifiques CASH ZONE

- Ne jamais utiliser le projet Supabase de production `gsybqmxspsuvtypmhtwr` pour ce scénario.
- Ne pas réutiliser les comptes, profils, portefeuilles, soldes, transactions ou données personnelles de production.
- Ne pas importer les données de `auth.users`.
- Ne pas modifier le fichier suivi `supabase/config.jsonc` pour activer les confirmations : la modification est réservée à la copie temporaire.
- Ne pas modifier `src/supabase.js` dans cette préparation. Il valide actuellement uniquement les URL HTTPS `.supabase.co` ; l'application Vite ne se connectera donc pas encore directement à l'URL locale. La première passe doit tester Auth avec un client de test isolé. Toute adaptation DEV-only du client applicatif devra faire l'objet d'un changement séparé et de tests dédiés.
- La commande `supabase db reset --local` est destructive pour la base locale ciblée : elle ne doit être envisagée que dans le dossier temporaire, après vérification de l'URL locale et du `project_id`.
- Le workflow `.github/workflows/supabase-local-migrations.yml` démarre Docker dans un runner GitHub Actions et rejoue les migrations. Il n'a pas été déclenché par cette préparation. Ne pas lancer `workflow_dispatch` sans décision distincte ; les minutes CI peuvent consommer le quota du dépôt.

## Critères d'acceptation de la future recette

- Le projet et les ports utilisés sont strictement locaux.
- Mailpit reçoit les emails Auth et aucune livraison externe n'est effectuée.
- Les tests couvrent inscription, confirmation, connexion, récupération, session et déconnexion.
- Les comptes créés sont fictifs et confinés à la base jetable.
- Aucune migration n'est appliquée à un environnement hébergé.
- Aucun secret de production, clé service_role, secret Blomp ou clé IA n'est présent dans l'environnement de test.
- Les résultats sont documentés comme tests locaux uniquement, jamais comme validation iPhone SE/iPhone 13 ou validation production.

## Références techniques

- Configuration Supabase locale : `supabase/config.jsonc`.
- Vérification de l'historique des noms : `npm run supabase:migrations:verify` (contrôle local de fichiers uniquement).
- Workflow de replay isolé existant : `.github/workflows/supabase-local-migrations.yml` (Docker sur runner CI ; non exécuté dans cette opération).
- Guide Supabase Auth local + Mailpit : https://supabase.com/docs/guides/auth/testing-auth-flows
- Guide Supabase CLI v3 : https://supabase.com/docs/guides/local-development/cli/migrating-to-v3

## Journal de cette préparation

- Branche créée depuis le commit de référence de la PR #363.
- Uniquement ce document de préparation est ajouté dans cette branche.
- Aucune exécution, migration, modification de configuration, création d'identité ou publication.
- Statut : **PRÉPARÉ — NON EXÉCUTÉ — NON VALIDÉ**.


## Addendum — client Auth de test isolé (préparation uniquement)

Fichiers ajoutés dans cette branche :
- `scripts/local-auth-client.mjs` : factory de client séparée du client applicatif.
- `scripts/local-auth-client.test.mjs` : tests unitaires des garde-fous.
- `package.json` : commande `npm run test:local-auth-guards`.

Garde-fous codés :
- activation explicite obligatoire via `CASH_ZONE_ENABLE_LOCAL_AUTH_CLIENT=true` ;
- URL limitée à HTTP loopback exact `127.0.0.1:54321` ou `localhost:54321` ;
- rejet des domaines hébergés, IP LAN, ports différents, chemins, paramètres, fragments et identifiants URL ;
- clé limitée à un JWT de rôle `anon` ou une clé publishable ; rejet de `service_role`, `sb_secret_`, placeholders et JWT d'un autre rôle ;
- session persistante, auto-refresh et détection d'URL désactivés pour éviter tout effet de bord ;
- aucun fallback vers les variables `VITE_SUPABASE_*` ou les valeurs du client de production.

La factory ne fait aucun appel réseau à l'import. Les tests de garde-fous n'ont besoin ni de Docker ni d'un serveur Supabase. Ils n'ont pas été exécutés dans cette opération.

### Conditions avant une exécution Auth réelle
- Démarrer uniquement la stack locale depuis une copie temporaire de configuration déjà décrite ci-dessus.
- Fournir explicitement l'URL locale et la clé anon locale issues de cette stack ; ne jamais réutiliser une clé de projet hébergé.
- Garder les confirmations activées dans la copie temporaire pour valider Mailpit.
- Aucun test de signup/login n'est lancé à ce stade ; cela créera des utilisateurs dans la base locale jetable et devra faire partie de la recette explicitement autorisée.

Statut : **CLIENT ET GARDE-FOUS AJOUTÉS — TESTS NON EXÉCUTÉS — DOCKER NON DÉMARRÉ — AUCUNE MIGRATION**.
