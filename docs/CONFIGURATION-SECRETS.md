# CASH ZONE — registre des clés et chemins de configuration

> Ce document inventorie les noms réellement lus par le code actuellement présent dans le dépôt.
> Il ne contient aucune valeur de clé. Ne jamais coller une clé privée dans GitHub, le frontend,
> un ticket, une capture publique ou une conversation.

## 1. Application Web / Telegram Mini App (variables publiques)

**Chemin local :** fichier `.env.local` à la racine du dépôt (copier depuis `.env.example`).  
**Hébergement :** variables d'environnement du build GitHub Actions / hébergeur.

| Nom | Obligatoire | Usage |
|---|---:|---|
| `VITE_SUPABASE_URL` | Oui | URL HTTPS du projet Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Oui, recommandée | Clé publique publishable utilisée par le navigateur |
| `VITE_SUPABASE_ANON_KEY` | Alternative historique | Ancienne clé publique anon, utilisée seulement si la publishable est absente |
| `VITE_SITE_URL` | Selon déploiement | URL publique du site |

Les variables préfixées `VITE_` sont incorporées au bundle navigateur. N'y placer **jamais**
`service_role`, `sb_secret`, jeton Telegram, clé OpenAI, PAT Supabase ou identifiant de paiement.

**GitHub Actions :** `GitHub → lekmask/Cash-zone → Settings → Secrets and variables → Actions`.  
Le workflow Pages actuel contient déjà l'URL Supabase et les clés publiques dans son fichier YAML.
Elles ne sont pas des clés administrateur. Si elles sont externalisées plus tard, utiliser des
*Variables* Actions pour ces valeurs publiques, puis référencer `vars.NOM` dans le workflow.

## 2. Supabase — secrets Edge Functions

**Chemin :** `Supabase Dashboard → projet cash-zone → Edge Functions → Secrets`  
**Projet :** `gsybqmxspsuvtypmhtwr` (`eu-west-3`).

### Secrets privés à fournir selon les fonctionnalités activées

| Nom exact | Fonction concernée | Usage |
|---|---|---|
| `AI_PROVIDER` | `private-chat`, `owner-control-agent`, `owner-architecture-inspector` | `groq`, `openrouter`, `cloudflare` ou `ollama`, aucun fournisseur par défaut |
| `AI_API_KEY` | mêmes fonctions | Clé privée du fournisseur choisi, côté serveur uniquement |
| `AI_MODEL` | mêmes fonctions | Modèle Groq en liste blanche ou modèle OpenRouter suffixé `:free` |
| `AI_ZERO_SPEND_CONFIRMED` | fonctions IA si Groq est choisi | Doit être exactement `true` après vérification de l'absence de dépense côté compte Groq ; inutile pour OpenRouter :free |
| `AI_CLOUDFLARE_URL` | fonctions IA si Cloudflare est choisi | Origine HTTPS exacte du Worker dédié, sur le domaine `.workers.dev` |
| `AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED` | routeur et Worker Cloudflare | Doit être exactement `true` uniquement après vérification du plan Workers Free et des contrôles de dépense |
| `OLLAMA_BASE_URL` | fonctions IA si Ollama est choisi | URL HTTPS du tunnel privé Cloudflare Access |
| `OLLAMA_ALLOWED_HOST` | mêmes fonctions | Nom d'hôte exact attendu ; comparaison stricte contre l'URL |
| `OLLAMA_MODEL` | mêmes fonctions | Nom du modèle déjà installé sur la machine Ollama |
| `OLLAMA_CF_ACCESS_CLIENT_ID` | mêmes fonctions | Identifiant du service token Cloudflare Access |
| `OLLAMA_CF_ACCESS_CLIENT_SECRET` | mêmes fonctions | Secret du service token Cloudflare Access |
| `OWNER_AGENT_ENABLED` | `owner-control-agent` | Valeur texte `true` pour activer l'agent OWNER après vérification |
| `OWNER_AGENT_ALLOWED_ORIGINS` | `owner-control-agent` | Liste séparée par virgules des origines HTTPS exactes autorisées |
| `TELEGRAM_BOT_TOKEN` | `telegram-auth`, `link-owner-telegram` | Jeton historique BotFather ; fallback temporaire pour `czfr65bot` uniquement |\n| `TELEGRAM_BOT_TOKEN_AGENT_CASHBOT` | `telegram-auth`, `link-owner-telegram` | Jeton privé BotFather du bot principal `@Agent_cashbot` |\n| `TELEGRAM_BOT_TOKEN_CZFR65BOT` | `telegram-auth`, `link-owner-telegram` | Jeton privé BotFather du bot de compatibilité `@Czfr65bot` ; prioritaire sur le jeton historique |
| `AYET_PUBLISHER_API_KEY` | `ayet-rewards` | Clé éditeur AYET |
| `OFFERWALL_GG_SECRET_KEY` | `offerwall-gg-rewards` | Secret HMAC Offerwall.GG, serveur uniquement |
| `AYET_VIDEO_ADSLOT_ID` | `ayet-rewards` | Identifiant d'emplacement vidéo, si utilisé |
| `AYET_OFFERWALL_ADSLOT_ID` | `ayet-rewards` | Identifiant d'emplacement offerwall, si utilisé |
| `CASH_ZONE_PROJECT_REF` | `integration-control-agent` | Référence du projet Supabase |
| `CASH_ZONE_SUPABASE_PAT` | `integration-control-agent` | PAT Supabase à privilèges, de portée minimale |
| `INTEGRATION_ADMIN_ALLOWED_ORIGINS` | `integration-control-agent` | Liste séparée par virgules des origines HTTPS autorisées |

### Variables système Supabase

Les Edge Functions utilisent aussi les variables système fournies par Supabase, notamment
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` et la clé publique/anon disponible dans le runtime.
Ne pas tenter de remplacer les secrets système réservés. Le code des agents accepte aussi
`SUPABASE_PUBLISHABLE_KEYS` (JSON map) et les noms de compatibilité
`SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_ANON_KEY`, selon la fonction.

### Correspondance fonctions / configuration

- `telegram-auth` et `link-owner-telegram` : `TELEGRAM_BOT_TOKEN_AGENT_CASHBOT` et `TELEGRAM_BOT_TOKEN_CZFR65BOT` + variables système Supabase. `TELEGRAM_BOT_TOKEN` reste un fallback de compatibilité temporaire pour `czfr65bot` uniquement. Aucun token n'est une variable `VITE_`. Voir [le plan de déploiement Telegram à deux bots](./TELEGRAM-DUAL-BOT-ROLLOUT-2026-12-09.md).
- `ayet-rewards` : `AYET_PUBLISHER_API_KEY`, emplacements AYET si activés + variables système Supabase.
- `offerwall-gg-rewards` : `OFFERWALL_GG_SECRET_KEY` + variables système Supabase. La clé publique `VITE_OFFERWALL_GG_PUBLIC_KEY` est une variable de build, jamais un secret. Le gestionnaire OWNER sait maintenant administrer ce secret, avec MFA AAL2 récent obligatoire.
- `private-chat` : `AI_PROVIDER`, `AI_MODEL`, puis les secrets spécifiques au fournisseur sélectionné + URL et clé publique Supabase ; exige OWNER AAL2.

- `prediction-agent` : désactivé tant qu'une recherche web gratuite avec sources vérifiables n'est pas raccordée ; aucun appel payant.
- `owner-architecture-inspector` : `AI_PROVIDER`, `AI_MODEL`, puis les secrets spécifiques au fournisseur sélectionné + secrets système Supabase.
- `owner-control-agent` : `OWNER_AGENT_ENABLED=true`, `AI_PROVIDER`, `AI_MODEL`, puis les secrets spécifiques au fournisseur sélectionné,
  `OWNER_AGENT_ALLOWED_ORIGINS` + URL et clé publique Supabase.
- `memory-cloud` : `AI_BLOMP_ACCESS_KEY_ID`, `AI_BLOMP_SECRET_ACCESS_KEY`, `AI_BLOMP_BUCKET` (optionnel). La fonction vérifie le JWT et le rôle OWNER, puis génère des URL S3 temporaires ; aucune clé Blomp ne quitte le serveur. Ces identifiants sont réservés au compte Blomp IA et ne doivent jamais être réutilisés pour les sauvegardes Supabase.
- `integration-control-agent` : `CASH_ZONE_PROJECT_REF`, `CASH_ZONE_SUPABASE_PAT`,
  `INTEGRATION_ADMIN_ALLOWED_ORIGINS` + variables système Supabase.

## 3. Supabase CLI — poste local uniquement

Ces variables servent aux opérations CLI et ne sont pas des variables du navigateur :

| Nom | Usage | Où la renseigner |
|---|---|---|
| `SUPABASE_ACCESS_TOKEN` | Authentification du CLI | Session terminal locale uniquement |
| `SUPABASE_DB_PASSWORD` | Mot de passe de base | Session terminal locale uniquement |
| `SUPABASE_DB_URL` | URL PostgreSQL de connexion, si le script l'utilise | Session terminal locale uniquement |
| `SUPABASE_PROJECT_REF` | Référence du projet ciblé par le script de déploiement | `.env.local` ignoré par Git ou environnement du terminal |

Le CLI Supabase utilisé par les scripts est épinglé à la version `3.5.0`. Le fichier actif est `supabase/config.jsonc`; l'ancien TOML est conservé sous `supabase/config.toml.legacy`.

Les variables suivantes sont des garde-fous locaux (ne pas les enregistrer dans `.env.local` ni dans GitHub Actions sans décision explicite) :

| Nom | Rôle |
|---|---|
| `CASH_ZONE_MIGRATIONS_RECONCILED=true` | Confirme la revue du snapshot des 26 versions/noms distants |
| `CASH_ZONE_MIGRATION_CONTENTS_VERIFIED=true` | Confirme la comparaison des sources SQL |
| `CASH_ZONE_BACKUP_VERIFIED=true` | Confirme une sauvegarde restaurable et un test de restauration |
| `CASH_ZONE_APPLY_MIGRATIONS=true` | Opt-in final pour appliquer le push après les trois contrôles précédents |
| `CASH_ZONE_FUNCTION_SOURCES_VERIFIED=true` | Confirme la comparaison des six Edge Functions locales/distantes |
| `CASH_ZONE_CONFIRM_FUNCTION_DEPLOY=true` | Confirmation finale du déploiement Edge Functions |

Le push fait un dry-run par défaut; l'application réelle exige les quatre variables de migration. Le déploiement Edge Functions exige les deux variables correspondantes. Ne pas lancer de migration en production tant que staging, sauvegarde/restauration et dry-run ne sont pas validés. Ne pas exécuter `supabase/setup.sql` sur la base CASH ZONE existante.

## 4. Cloudflare — uniquement si un workflow Cloudflare est activé

Les noms documentés pour un workflow Cloudflare sont `CLOUDFLARE_API_TOKEN` et
`CLOUDFLARE_ACCOUNT_ID`, à stocker dans les secrets GitHub Actions. Le workflow Pages actuel
ne les consomme pas : ne pas créer ces secrets sans activer un déploiement Cloudflare.

## 5. Parcours de configuration conseillé

1. Vérifier l'URL et la clé publique Supabase du projet dans le Dashboard.
2. Configurer les deux variables publiques frontend dans l'environnement de build.
3. Ajouter uniquement les secrets des fonctions réellement utilisées, dans Supabase Edge Functions → Secrets.
4. Ajouter le jeton Telegram dans Supabase, puis configurer l'URL HTTPS de la Mini App via BotFather.
5. Ajouter les identifiants AYET seulement après confirmation du compte éditeur et des emplacements publicitaires.
6. Ajouter le PAT Supabase uniquement si l'agent d'administration des intégrations est utilisé ; limiter ses permissions au strict nécessaire.
7. Vérifier les logs des Edge Functions et tester chaque parcours sans modifier les soldes ni les données utilisateur.

## 6. État connu au dernier audit

- Les fonctions conversationnelle et OWNER utilisent maintenant un routeur gratuit à sélection explicite ; tant que AI_PROVIDER / AI_API_KEY / AI_MODEL ne sont pas configurés, elles échouent sans appel fournisseur.
- La fonction de pronostics reste volontairement indisponible jusqu'à l'ajout d'une recherche web gratuite vérifiable ; elle ne doit pas inventer de citations ni utiliser OpenAI.
- Aucun secret réel n'est ajouté par ce document. Les valeurs doivent être fournies par les fournisseurs et saisies directement dans leur coffre de secrets.
- Ne pas activer les paiements poker en argent réel : la configuration observée était en mode sandbox / argent réel désactivé, et la conformité/licence doit être validée avant toute activation.


### Fournisseurs IA gratuits — choix et limites

- **OpenRouter** : configurer `AI_PROVIDER=openrouter`, `AI_API_KEY` et un identifiant de modèle finissant par `:free`. Le suffixe ne garantit pas la disponibilité permanente ni une licence commerciale ; vérifier les conditions et quotas du modèle sélectionné.
- **Groq** : configurer `AI_PROVIDER=groq`, `AI_API_KEY`, un modèle de la liste blanche et `AI_ZERO_SPEND_CONFIRMED=true` seulement après vérification du compte.
- **Cloudflare** : configurer le Worker dédié séparément avec le binding AI et les secrets système Supabase ; ne pas réutiliser le Worker statique `cash-zone`. Le déploiement est bloqué jusqu'à confirmation du plan gratuit et de l'absence de facturation.
- **Ollama** : nécessite une machine allumée, Ollama installé, un tunnel Cloudflare Access et un service token. Ne jamais exposer le port 11434 publiquement.
- Les valeurs des clés doivent être saisies dans le coffre serveur sécurisé. Ne jamais les transmettre dans le chat ni les intégrer au frontend.


### Cloisonnement Blomp (décembre 2026)

Le stockage IA utilise les secrets Edge Functions `AI_BLOMP_ACCESS_KEY_ID`, `AI_BLOMP_SECRET_ACCESS_KEY` et `AI_BLOMP_BUCKET`. Les sauvegardes PostgreSQL utilisent des secrets GitHub Actions distincts `BLOMP_BACKUP_ACCESS_KEY_ID`, `BLOMP_BACKUP_SECRET_ACCESS_KEY` et la variable `BLOMP_BACKUP_BUCKET`. Ne jamais réutiliser les clés entre comptes.


Pour le routage à deux bots, les deux fonctions d'authentification utilisent la liste autorisée de `botId` et le jeton serveur correspondant. Aucun de ces trois jetons Telegram ne doit porter le préfixe `VITE_`, apparaître dans le frontend, un dépôt, un journal ou un ticket. La préparation est décrite dans [TELEGRAM-DUAL-BOT-ROLLOUT-2026-12-09.md](./TELEGRAM-DUAL-BOT-ROLLOUT-2026-12-09.md).
