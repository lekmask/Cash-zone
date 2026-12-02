# Mise en service et tests — Agent de gestion des intégrations

## Fonction livrée dans cette branche
`supabase/functions/integration-control-agent/index.ts`

Actions API :
- `list` : renvoie uniquement les noms de secrets allowlistés, jamais leurs valeurs.
- `prepare` : crée une proposition de cinq minutes, sans stocker la valeur du futur secret.
- `approve` : exige une nouvelle authentification récente, l'identifiant exact de l'opération et une confirmation explicite ; la valeur éventuelle est transmise directement au serveur puis au fournisseur, sans persistance applicative.

## Variables serveur à configurer avant activation
À ajouter directement dans Supabase Edge Function Secrets, jamais dans le frontend, Git ou un chat :
- `CASH_ZONE_PROJECT_REF` : référence du projet Supabase CASH ZONE.
- `OWNER_USER_ID` : UUID exact du compte OWNER autorisé, vérifié depuis `profiles.id`. Ne pas utiliser le nom affiché ou un e-mail.

L'approbation exige une session Supabase récente (moins de 5 minutes) avec assurance MFA `aal2`. Activer et tester MFA pour le compte OWNER avant d'exposer l'interface d'administration.
- `CASH_ZONE_SUPABASE_PAT` : Personal Access Token Supabase finement limité à ce projet et aux permissions Edge Function secrets read/write (`edge_functions_secrets_read`, `edge_functions_secrets_write`).
- `INTEGRATION_ADMIN_ALLOWED_ORIGINS` : liste exacte des origines web autorisées, séparées par des virgules.

Le runtime doit également disposer de `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` et de `SUPABASE_PUBLISHABLE_KEYS` (JSON map), `SUPABASE_PUBLISHABLE_KEY` ou `SUPABASE_ANON_KEY`. Les noms personnalisés de secrets ne doivent jamais commencer par `SUPABASE_` : ce préfixe est réservé par la plateforme. Le PAT de gestion Supabase est stocké sous `CASH_ZONE_SUPABASE_PAT` (jamais sous un nom `SUPABASE_*`) et reste un secret à privilèges : ne pas utiliser de PAT classique à portée globale si un jeton finement limité est disponible.

## Secrets gérés par la première version
- `OPENAI_API_KEY`, `OPENAI_MODEL`
- `OWNER_AGENT_ENABLED`, `OWNER_AGENT_ALLOWED_ORIGINS`
- `TELEGRAM_BOT_TOKEN`
- `AYET_PUBLISHER_API_KEY`

Les noms sont codés en liste blanche. Aucun secret arbitraire, accès GitHub, Cloudflare, paiement, migration ou déploiement n'est autorisé par cette première version.

## Migration de base de données
Le fichier `supabase/migrations/20261202060000_secure_integration_admin.sql` crée les demandes et le journal append-only. Les tables n'ont aucune politique client et les rôles `anon` et `authenticated` n'ont aucun droit. La migration n'a pas été appliquée à la base de production.

## Protocole de test obligatoire en environnement de préproduction
Ne pas utiliser les vrais secrets de production pour les tests. Utiliser un projet Supabase de test et un jeton limité à ce projet.

| Test | Résultat attendu |
|---|---|
| Sans JWT | 401 |
| Utilisateur standard | 403 |
| OWNER avec UUID différent de `OWNER_USER_ID` | 403 |
| Session dont `auth_time` dépasse 5 minutes ou sans assurance MFA `aal2` | 401 |
| Origine non autorisée | 403 |
| Secret hors liste blanche | 400 |
| Proposition expirée | 409 |
| Confirmation différente de l'identifiant | 400 |
| Approbation rejouée ou simultanée | une seule exécution, les autres 409 |
| Secret `set` sans valeur ou valeur trop longue | 400 |
| Secret `delete` avec valeur jointe | 400 |
| Échec d'écriture du journal avant action | aucune action fournisseur |
| Valeur secrète dans les réponses API, logs et tables | aucune occurrence |
| Fournisseur indisponible / délai réseau | état incertain, pas de relance automatique |
| Journal append-only | UPDATE/DELETE refusés |

## Limites avant production
- La fonction n'est pas encore déployée.
- La migration n'est pas appliquée.
- Les secrets et le jeton fournisseur ne sont pas configurés.
- Les tests dynamiques et la revue indépendante ne sont pas exécutés.
- Le premier déploiement doit se faire dans un projet de préproduction, puis être validé avant toute activation en production.
- Le serveur limite les demandes de proposition à 10 par période glissante de 10 minutes pour le compte OWNER.
- La valeur secrète d'une opération `set` doit être saisie uniquement dans une interface dédiée et protégée de CASH ZONE ; ne pas appeler l'action depuis le chat IA.
- L'interface de confirmation doit afficher le nom du secret, l'action, l'environnement, l'expiration et demander une nouvelle authentification. Sans cette interface, ne pas exposer l'action `approve` à l'utilisateur final.
