# Agent de gestion des intégrations CASH ZONE

## Rôle

L'agent d'intégration est distinct de l'agent OWNER métier. Il inventorie les secrets autorisés et peut proposer puis exécuter une opération de création/remplacement ou suppression d'un secret Supabase Edge Function, uniquement après une seconde approbation explicite du compte OWNER.

La documentation opérationnelle détaillée est dans
[SECURE-INTEGRATION-ADMIN-OPERATIONS.md](./SECURE-INTEGRATION-ADMIN-OPERATIONS.md).

## Architecture et protections constatées

- Fonction Edge : `integration-control-agent`, déployée et active dans Supabase avec `verify_jwt=true`.
- Authentification Supabase valide, rôle `profiles.role = OWNER`, session récente (moins de 5 minutes) et assurance MFA `aal2` exigés.
- Origine HTTP contrôlée par une liste autorisée.
- Liste blanche stricte des secrets ; les valeurs ne sont jamais renvoyées dans les réponses ni enregistrées dans les tables applicatives.
- Opération en deux temps : `prepare` crée une demande temporaire de cinq minutes ; `approve` exige l'identifiant exact et la confirmation explicite.
- Journalisation avant et après l'appel fournisseur. Si le journal préalable échoue, l'opération est bloquée.
- La fonction utilise un PAT Supabase limité aux permissions de lecture/écriture des secrets Edge Functions. Ce PAT est un secret sensible, à portée strictement limitée au projet.

## Configuration serveur requise

À configurer uniquement dans Supabase Edge Function Secrets, jamais dans le frontend, Git ou un chat :

- `CASH_ZONE_PROJECT_REF` : référence du projet Supabase CASH ZONE.
- `CASH_ZONE_SUPABASE_PAT` : PAT finement limité à ce projet et aux permissions Edge Function secrets read/write.
- `INTEGRATION_ADMIN_ALLOWED_ORIGINS` : origines exactes autorisées, séparées par des virgules.
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` et une clé publishable serveur (`SUPABASE_PUBLISHABLE_KEYS`, `SUPABASE_PUBLISHABLE_KEY` ou l'ancienne `SUPABASE_ANON_KEY`) sont également requises par le runtime.

Le compte OWNER doit disposer de MFA et utiliser une session récente avec `aal2`. La fonction vérifie actuellement le rôle `OWNER` dans `profiles` ; elle ne lit pas de secret `OWNER_USER_ID`. Ne pas supposer qu'un identifiant de propriétaire est épinglé par variable d'environnement.

## Secrets gérés par la liste blanche actuelle

- `OPENAI_API_KEY`, `OPENAI_MODEL`
- `OWNER_AGENT_ENABLED`, `OWNER_AGENT_ALLOWED_ORIGINS`
- `TELEGRAM_BOT_TOKEN`
- `AYET_PUBLISHER_API_KEY`

Aucun secret arbitraire, accès GitHub, Cloudflare, paiement, migration ou déploiement n'est autorisé par cette fonction.

## État de la base et du déploiement

La migration `20261202073354_secure_integration_admin.sql` figure dans l'historique distant du projet Supabase. Les tables de demandes et d'audit sont isolées des rôles clients par RLS et privilèges SQL. La fonction distante est active ; cela ne prouve pas que le PAT et toutes les variables serveur sont correctement configurés ni que le parcours complet a été testé.

## Tests obligatoires avant toute opération sensible

Utiliser un projet de préproduction et des secrets de test, jamais les secrets de production :

| Test | Résultat attendu |
|---|---|
| Sans JWT | 401 |
| Utilisateur standard | 403 |
| Session plus ancienne que 5 minutes ou sans assurance MFA `aal2` | 401 |
| Origine non autorisée ou absente | 403 |
| Secret hors liste blanche | 400 |
| Proposition expirée | 409 |
| Confirmation différente de l'identifiant | 400 |
| Approbation rejouée ou simultanée | une seule exécution, les autres 409 |
| Secret `set` sans valeur ou valeur trop longue | 400 |
| Secret `delete` avec valeur jointe | 400 |
| Échec d'écriture du journal avant action | aucune action fournisseur |
| Valeur secrète dans les réponses API, logs et tables | aucune occurrence |
| Fournisseur indisponible / délai réseau | état incertain, pas de relance automatique |

L'interface doit afficher le nom du secret, l'action, l'environnement et l'expiration, puis demander une nouvelle authentification et une confirmation explicite. Ne jamais transmettre une valeur secrète au chat IA.

## Limites

L'agent gère uniquement les secrets Supabase Edge Functions explicitement listés. Il ne gère pas les comptes fournisseurs, les clés Cloudflare ou GitHub, les paiements, les soldes, les rôles, les migrations ni les déploiements. Les opérations sensibles restent soumises à une approbation humaine et à une revue du journal d'audit.
