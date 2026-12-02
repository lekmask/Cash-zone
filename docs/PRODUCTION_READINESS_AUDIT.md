# CASH ZONE — audit de préparation à la publication

Date de contrôle : 2026-12-02
Branche contrôlée : `development`
Projet Supabase : `gsybqmxspsuvtypmhtwr`

## Modifications réalisées dans cette branche

- Ajout du parcours d'inscription TOTP dans le gestionnaire OWNER : QR code généré par Supabase, saisie du code à six chiffres, vérification puis challenge MFA.
- Le gestionnaire n'accepte désormais qu'un facteur TOTP vérifié pour le parcours d'administration.
- Correction des expressions régulières de validation des codes TOTP.
- Les Edge Functions `private-chat`, `owner-control-agent` et `integration-control-agent` exigent une session `aal2` avec une preuve TOTP datant de moins de cinq minutes (claim `amr`).
- Restriction des origines CORS de `private-chat` ; l'origine Cloudflare CASH ZONE est autorisée pour `owner-control-agent`.
- Restauration de la source des migrations déjà appliquées `021_profiles_access_hardening` et `022_rls_policy_initplan_optimization`.
- Restauration d'un instantané de la migration AYET `20261202003642` à partir du schéma PostgreSQL actuellement appliqué.
- Restauration dans le dépôt de la source Edge Function `ayet-rewards` depuis la branche de correction dédiée.

## Contrôles confirmés

- Le projet Supabase est `ACTIVE_HEALTHY`.
- Un seul profil public a le rôle `OWNER`, avec le nom affiché Jeny Wap. L'UUID exact est conservé côté serveur et n'est pas publié dans ce document.
- Les tables `ayet_reward_events` ont RLS activé ; les rôles `anon` et `authenticated` n'ont pas de privilège SELECT ; la fonction `apply_ayet_reward` n'est exécutable que par `service_role`.
- Le workflow qualité GitHub a réussi : `npm ci`, `npm run build` et smoke test des fichiers générés.
- Le workflow de build GitHub Pages a réussi, mais la publication Pages a été ignorée car l'exécution vient d'une Pull Request.
- Le workflow de build Vercel a réussi, mais le déploiement Preview a été ignoré par la configuration du workflow.

## Points bloquants connus — ne pas publier en production

1. **MFA OWNER non encore enrôlé.** Le contrôle précédent montrait qu'aucun facteur MFA vérifié n'était enregistré et que la session OWNER était en `aal1`. Le nouveau parcours est dans cette branche, mais doit être déployé en préproduction pour que Jeny Wap puisse scanner le QR code et valider le TOTP.
2. **Secrets serveur non configurés.** Le PAT Supabase limité n'a pas été transmis ni enregistré côté serveur. Les secrets ne doivent jamais être copiés dans le chat, le code frontend ou Git.
3. **Migrations.** L'historique Supabase contient 23 migrations. Le dépôt d'origine contenait 20 fichiers numérotés et ne contenait pas les trois sources historiques AYET / profils / optimisation RLS. Deux sources ont été récupérées depuis une branche existante et la migration AYET a été reconstruite depuis le catalogue PostgreSQL. Vérifier la correspondance des versions exactes avec `supabase migration list` avant tout `db push`. Ne pas lancer `db push` tant que cette comparaison n'est pas faite.
4. **AYET chargeback.** Le schéma live impose une clé primaire uniquement sur `transaction_id`. La fonction SQL actuelle utilise `ON CONFLICT (transaction_id) DO NOTHING`, ce qui peut traiter un chargeback portant le même identifiant que la conversion initiale comme un doublon. Le code callback restauré ignore les événements optionnels non rémunérés, mais ne résout pas cette limite de chargeback. Confirmer le contrat exact ayeT puis concevoir une migration dédiée avant toute modification ou déploiement de cette intégration.
5. **Avis Supabase.** Le contrôle de sécurité remonte 27 fonctions `SECURITY DEFINER` exécutables par `authenticated`. Plusieurs fonctions OWNER et certaines fonctions métier contrôlent déjà l'identité/les droits en interne ; examiner chaque fonction individuellement, ne pas révoquer en bloc. La protection des mots de passe compromis est désactivée ; son activation doit être vérifiée dans les paramètres Auth et dépend du plan Supabase.
6. **Tests dynamiques.** Aucun test réel de l'enrôlement TOTP, des refus 401/403, du gestionnaire de secrets, des callbacks ayeT, des paiements ou des retraits n'a été exécuté.

## Variables attendues pour le gestionnaire d'intégrations

À définir uniquement dans les secrets Edge Functions Supabase :
- `CASH_ZONE_PROJECT_REF`
- `OWNER_USER_ID`
- `CASH_ZONE_SUPABASE_PAT` (PAT limité au projet, avec uniquement `edge_functions_secrets_read` et `edge_functions_secrets_write`)
- `INTEGRATION_ADMIN_ALLOWED_ORIGINS`
- runtime Supabase : `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, et une clé publishable/anon.

Ne pas mettre de PAT dans `SUPABASE_*` : le préfixe est réservé. Ne pas exposer les valeurs des secrets à l'interface, au chatbot ou aux journaux.

## Décision de déploiement

La PR #32 reste en brouillon. Aucune migration n'a été appliquée, aucune Edge Function n'a été déployée et aucun secret de production n'a été modifié dans cette intervention. Le passage en production attend la préproduction, l'enrôlement TOTP OWNER, la réconciliation des versions de migrations et les tests dynamiques.
