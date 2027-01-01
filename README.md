# Cash-zone

**Accès actuellement pris en charge :** CASH ZONE est accessible via la Telegram Mini App `@Czfr65bot` ([ouvrir CASH ZONE](https://t.me/Czfr65bot?startapp)). Un accès séparé vers OCTOPUS est prévu via [ouvrir OCTOPUS depuis le bot](https://t.me/Czfr65bot?startapp=octopus) ; ce lien passe par un paramètre de lancement dédié et ne partage ni session, ni `initData`, ni données de portefeuille. Le site web autonome et les applications iOS/Android sont reportés ; les documents d’architecture multiplateforme décrivent une cible future, pas des accès actuellement publiés.

Architecture multiplateforme (Web + Telegram Mini App + iOS/Android) : [docs/MULTIPLATFORM-ARCHITECTURE.md](./docs/MULTIPLATFORM-ARCHITECTURE.md).

Interface React/Vite pour la plateforme de récompenses CASH ZONE.

> **Point d'entrée unique du projet :** ce dépôt GitHub est la source de vérité du code. Ne créez pas de projet de déploiement supplémentaire sans décision explicite.
>
> - **Code :** [lekmask/Cash-zone](https://github.com/lekmask/Cash-zone), branche de référence `main`.
> - **Base et authentification :** projet Supabase `cash-zone`, région Paris (`eu-west-3`), référence `gsybqmxspsuvtypmhtwr`.
> - **Hébergement cible :** Cloudflare Worker `cash-zone`, https://cash-zone.krs93bangbang.workers.dev (recette et bascule du domaine encore à valider). **Publication de secours actuelle :** GitHub Pages, [lekmask.github.io/Cash-zone](https://lekmask.github.io/Cash-zone/).
> - **Carte unique du projet et état vérifié :** voir [docs/PROJECT-MAP.md](./docs/PROJECT-MAP.md).\n> - **Sauvegardes Supabase hors site et restauration :** voir [docs/operations/supabase-backups.md](./docs/operations/supabase-backups.md).
- **Partenaires, prestataires, fournisseurs et intégrations :** voir [docs/integrations/README.md](./docs/integrations/README.md).
- **Arborescence, règles de rangement et plan de modularisation :** voir [docs/ARBORESCENCE-REPOSITORY.md](./docs/ARBORESCENCE-REPOSITORY.md).
- **Alternative mémoire à coût nul (sans stockage objet externe) :** voir [docs/ALTERNATIVE-MEMOIRE-COUT-ZERO.md](./docs/ALTERNATIVE-MEMOIRE-COUT-ZERO.md).
> - **Spécification fonctionnelle :** [docs/CAHIER-DES-CHARGES.md](./docs/CAHIER-DES-CHARGES.md).
>
> **Règle anti-doublon :** les anciennes URL Bolt, les branches Git et les archives ZIP ne sont pas des projets de production supplémentaires. Ne supprimez aucune base, archive ou branche sans vérifier son contenu et sa destination.


## Prérequis

- Node.js **22.12.0 ou supérieur** (Vite 8 et Supabase JS 2.120 l'exigent conjointement)
- npm 10 ou supérieur

## Installation

```bash
npm ci
cp .env.example .env.local
```

Renseignez ensuite les variables Supabase dans `.env.local`.

Pour que la publication de secours GitHub Pages puisse authentifier les utilisateurs, configurez dans
**GitHub > Settings > Secrets and variables > Actions** :

- Variable `VITE_SUPABASE_URL` : URL du projet Supabase.
- Variable ou secret `VITE_SUPABASE_PUBLISHABLE_KEY` (recommandé), ou ancien nom `VITE_SUPABASE_ANON_KEY` : clé publique `publishable`/`anon` du projet. Ces clés sont conçues pour le navigateur et ne sont pas des secrets d'administration.

Le workflow valide la présence et le format de la configuration avant le
build de production. Il refuse notamment les placeholders et les clés Supabase
secrètes (`service_role` / `sb_secret_`) dans une variable `VITE_*`. Ne mettez
jamais une clé secrète dans le dépôt. Les builds de pull request vérifient le
build sans exiger les secrets de déploiement. La publication utilise l'artifact
GitHub Pages officiel : elle ne fait plus de `git push --force` sur `gh-pages`
et ne réécrit donc pas cette branche. La configuration locale Supabase répond
à l'adresse indiquée par `npm run supabase:check`, mais elle est distincte de
celle injectée dans le build GitHub Pages.

### Vérification sans risque

Pour vérifier l'état de la configuration locale sans toucher au projet distant :

```bash
npm run supabase:check
```

N'exportez pas de jeton personnel ou de mot de passe de base pour lancer un
déploiement depuis ce guide. Les commandes `supabase:push` et
`supabase:deploy` sont réservées à une procédure de release validée :
sauvegarde restaurable, revue SQL, dry-run ciblé, contrôles CI et approbation
explicite. Ne contournez jamais les verrous de sécurité.

Le fichier [supabase/setup.sql](./supabase/setup.sql) contient la création
complète du schéma de base pour un projet Supabase neuf uniquement.

**Important — migrations de production :** la réconciliation de la PR #207 a aligné le dépôt sur les **48 migrations** de l'historique Supabase vérifié le 4 décembre 2026. La PR a été fusionnée après rejeu complet des migrations et tests de sécurité sur une base locale jetable. Aucune migration de production n'a été exécutée par cette réconciliation. Conservez les verrous de `npm run supabase:push` : sauvegarde hors site restaurable, dry-run ciblé, revue SQL et approbation explicite restent obligatoires avant toute migration en production. Voir [la carte projet](./docs/PROJECT-MAP.md).

Pour le créer ou le régénérer, ainsi que les bundles temporaires :

```bash
npm run supabase:repair:sql
```

**Attention :** `supabase/setup.sql` est un script d'initialisation destiné
uniquement à une base réellement neuve et vide. Ne l'exécutez jamais sur le
projet CASH ZONE existant : il ne remplace pas une migration versionnée et
pourrait modifier des objets déjà présents. Pour CASH ZONE, conservez le verrou
de `npm run supabase:push` jusqu'à validation d'une sauvegarde restaurable
et d'un dry-run relu pour chaque évolution future.

## Base de données

**Ne lancez pas directement les migrations de production.** L'historique distant et les noms de fichiers locaux doivent d'abord être réconciliés. Le script `npm run supabase:push` contient un verrou de sécurité et refuse l'exécution tant que cette revue n'a pas été validée. N'essayez pas de contourner ce verrou.

Les migrations versionnées se trouvent dans `supabase/migrations/`. Le fichier
actif de configuration locale est `supabase/config.jsonc` ; l'ancien
`config.toml` est conservé sous `config.toml.legacy` et ne doit pas être
réactivé sans revue de compatibilité. Les webhooks
`telegram-auth` et `ayet-rewards` désactivent la vérification JWT Supabase
car ils valident eux-mêmes leurs signatures côté serveur. Les autres fonctions
conservent la vérification JWT.

Elle crée les portefeuilles FREE, POKER et REWARD, les transactions,
les opérations atomiques, les rôles, les roues, les missions, le parrainage,
les bonus OWNER, les retraits, les cartes cadeaux et la structure poker.

Les missions, roues et cartes cadeaux sont configurables dans l'espace OWNER;
aucun montant, récompense ou probabilité n'est inventé par défaut. Les missions
et commandes de cartes passent par validation ou traitement administratif.
L'espace OWNER permet de valider ou refuser les missions en attente. La migration
`014_lock_down_client_mutations.sql` réserve les crédits et statuts aux fonctions
SQL contrôlées; aucune récompense publicitaire n'est activable depuis le client.
La migration `015_api_role_grants.sql` accorde les privilèges SQL nécessaires aux
rôles API; les politiques RLS continuent de limiter l'accès aux données autorisées.
La migration `016_validate_wallet_amounts.sql` rejette les montants non finis,
non positifs, hors limites ou ayant plus de six décimales pour les conversions
et demandes de retrait.
La migration `017_repair_existing_accounts.sql` répare les anciens comptes qui
n’auraient pas de profil ou de portefeuilles, sans modifier leurs soldes existants
ni attribuer de rôle privilégié. La migration `018_restrict_public_helper_functions.sql`
retire l'exécution publique/anonyme des fonctions d'aide `is_owner` et
`is_privileged`, tout en conservant leur usage authentifié pour les règles RLS.
Le poker réel reste bloqué tant que son autorisation n'est pas activée par la
configuration réglementaire.

Si `npm run supabase:check` signale des privilèges API manquants, ne lancez pas une migration isolée sur la production. Vérifiez d'abord le schéma et l'historique distant, puis faites examiner la migration correspondante avant toute application.

## Fonctions et intégrations à configurer

- Les portefeuilles, conversions, historique, demandes de retrait, catalogue et
  commandes de cartes cadeaux utilisent Supabase lorsqu'ils sont configurés.
- Les roues sont activables après saisie de probabilités totalisant 100 % et de
  récompenses dans l'espace OWNER.
- Le portefeuille propose des crédits POKER de démonstration fixes. Ils sont
  gratuits, sans valeur monétaire, non retirables et ne déclenchent aucun paiement.
- Une machine à sous de démonstration utilise uniquement des jetons POKER :
  mise fixe de 10, gain de 50 pour trois symboles identiques. Chaque tour est
  traité côté Supabase et inscrit à l'historique; aucun paiement réel n'est traité.
- L'onglet Crypto présente un simulateur Bitcoin local. Il affiche une puissance
  simulée, accumule des crédits fictifs et ne lance jamais de calcul SHA-256,
  ne se connecte à aucun pool, ne traite aucune cryptomonnaie et ne crée aucune
  valeur monétaire.
- L'onglet Pronostics appelle la fonction serveur `prediction-agent`, qui utilise
  l'API OpenAI Responses avec la recherche
  web pour produire une analyse en français et afficher les citations fournies
  par l'API. Elle ne lit pas « toutes les sources du monde » et ne remplace pas
  une vérification humaine. Une clé API OpenAI et un modèle autorisé doivent être
  configurés côté Supabase avant utilisation; un abonnement ChatGPT ne comprend
  pas automatiquement l'utilisation de l'API, qui peut être facturée séparément.
- L'onglet Assistant privé est réservé aux profils dont le rôle Supabase est
  `OWNER`. La fonction `private-chat` revérifie ce rôle côté serveur et limite
  l'usage à 30 messages par jour. Elle n'enregistre pas l'historique dans les
  tables Cash Zone. Le quota vérifie le rôle OWNER, sans adresse e-mail codée en dur.
- Les parrainages sont rattachés lors de l'inscription par le lien `?ref=...`.
- La page Missions propose des recherches de vidéos éducatives gratuites sur
  YouTube, accessibles sans compte et sans récompense. Les vues ne sont pas
  suivies par Cash Zone.
- Le visionnage publicitaire rémunéré et le poker gratuit restent indisponibles
  sans prestataire vérifié et configuré.
- La rubrique Gains est une page de préparation uniquement : aucun partenaire
  vidéo ni prestataire de versement n'est intégré, et aucun gain ou paiement
  en argent réel n'est créé. Virement, PayPal, Wero et Paysafecard restent des
  options à vérifier; les missions actuelles créditent uniquement des points
  FREE après validation. Les emplacements de bannières rémunérées et de petites
  publicités sont visibles comme désactivés; ils ne diffusent rien et ne
  suivent aucune interaction avant l'intégration d'un partenaire validé.
- L'Agent OWNER répond via l'Edge Function sécurisée `owner-control-agent`
  en mode lecture seule. Pour l'activer, configurer dans Supabase Dashboard >
  Edge Functions > Secrets : `OWNER_AGENT_ENABLED=true`, `OPENAI_API_KEY`
  et `OPENAI_MODEL`. Supabase fournit `SUPABASE_URL` et les clés publiques
  via `SUPABASE_PUBLISHABLE_KEYS` (format JSON), avec compatibilité des anciennes variables ;
  ne pas les recopier dans le frontend. Vérifier également que le profil du
  propriétaire possède le rôle `OWNER`. Sans cette configuration, la fonction
  renvoie volontairement une erreur explicite HTTP 503. L'agent ne modifie pas
  le code, les soldes, les comptes ou les paramètres de production.
- WhiteCasino, les jeux et paiements en argent réel restent en attente de
  vérification fournisseur, contrats et autorisations juridiques.

## Configuration juridictionnelle

Le poker réel utilise une liste blanche par juridiction.
Chaque pays doit être validé séparément dans `compliance_settings`.
L’application ne déduit aucun pays par défaut et ne transforme aucune
configuration juridique locale en autorisation automatique.
La France (`FR`) est enregistrée en attente de vérification : le poker réel reste
désactivé tant qu’une autorisation ANJ applicable et les contrôles requis ne sont
pas documentés et activés par l’administration.

## Prestataire poker whitelabel

WhiteCasino est indiqué comme prestataire envisagé pour le poker en argent réel,
mais il n'est pas connecté ni sélectionné comme fournisseur actif. Le dépôt contient
uniquement un adaptateur de préparation sans prestataire configuré.
Les paiements réels, le KYC, le wallet et le poker réel restent désactivés.
Avant toute intégration ou exploitation réelle, il faut vérifier l'identité et
les capacités du fournisseur, conclure les contrats requis et confirmer les
licences et autorisations applicables, notamment auprès de l'ANJ pour la France.
L'espace OWNER affiche ce statut sans permettre d'activer des paiements réels.

## Espace propriétaire

L'onglet `Espace OWNER` est affiché uniquement pour les profils dont le rôle est
`OWNER`. Les bonus, revenus partenaires, journaux d'administration et paramètres
du prestataire poker sont protégés côté Supabase par une vérification du rôle OWNER.
L'accès applicatif et les règles RLS sont limités aux profils ayant le rôle
`OWNER`. Attribuer ce rôle uniquement au compte propriétaire.

La migration `011_owner_console.sql` ajoute le tableau de bord propriétaire :
gestion et archivage du contenu, consultation des membres, rôles limités,
suspension/réactivation, traitement audité des retraits et corrections motivées
des portefeuilles FREE, POKER de démonstration et REWARD. Les comptes OWNER,
ADMIN et SYSTEM sont protégés ; un OWNER ne peut pas se suspendre ni modifier
son propre rôle. Les corrections sont refusées si elles rendent un solde
négatif. Approuver un retrait ne déclenche aucun paiement.

La suppression d'une mission ou d'une carte ayant un historique est refusée :
archivez-la pour préserver les traces et les commandes. Les changements de rôle
ne peuvent pas attribuer OWNER, ADMIN ou SYSTEM. Les opérations sensibles
passent par des fonctions SQL qui vérifient le rôle et inscrivent leur motif dans
`admin_logs`; le navigateur ne peut pas modifier directement les soldes, profils
ou statuts de retrait.

Les nouveaux profils reçoivent le rôle `USER` par défaut. La migration
`006_single_owner_account.sql` définit le contrôle du rôle, mais ne promeut aucun
compte automatiquement. Pour autoriser le compte propriétaire, vérifiez d'abord
dans **Supabase Dashboard > SQL Editor** que le compte existe et que son adresse
est confirmée :

```sql
select u.id, u.email, u.email_confirmed_at, p.role
from auth.users as u
join public.profiles as p on p.id = u.id
where lower(u.email) = lower('ADRESSE_DU_COMPTE_PROPRIETAIRE');
```

Après vérification de l'adresse et de l'identité du compte, attribuez le rôle
depuis le même SQL Editor en remplaçant le placeholder par cette adresse :

```sql
update public.profiles as p
set role = 'OWNER'
from auth.users as u
where p.id = u.id
  and lower(u.email) = lower('ADRESSE_DU_COMPTE_PROPRIETAIRE')
  and u.email_confirmed_at is not null;
```

La requête ne modifie aucun profil si le compte n'existe pas dans ce projet
Supabase ou si son adresse n'est pas confirmée. Déconnectez-vous puis
reconnectez-vous après l'attribution du rôle. N'ajoutez jamais de clé
`service_role` à l'application ou à une variable `VITE_*`.

Pour un compte créé avec Telegram, appliquez d'abord la migration
`010_telegram_accounts.sql`, puis retrouvez son identifiant et son profil dans
**Supabase Dashboard > SQL Editor** :

```sql
select a.telegram_id, p.id, p.display_name, p.role
from public.telegram_accounts as a
join public.profiles as p on p.id = a.user_id
order by p.created_at desc;
```

Après avoir vérifié que la ligne correspond bien à votre compte Telegram,
attribuez le rôle à cet identifiant précis :

```sql
update public.profiles as p
set role = 'OWNER'
from public.telegram_accounts as a
where p.id = a.user_id
  and a.telegram_id = 'IDENTIFIANT_TELEGRAM_VERIFIE';
```

Déconnectez-vous puis reconnectez-vous dans l'application. Ne donnez jamais le
rôle OWNER automatiquement au premier compte qui se connecte.

### File d'assistance IA

L'espace OWNER permet d'enregistrer des demandes de contenu, d'apparence,
de correction d'erreur ou de fonctionnalité. Chaque demande est conservée dans
`owner_agent_tasks`, accessible uniquement au OWNER concerné.

La file enregistre les demandes mais n'est pas encore reliée à un agent qui
modifie le dépôt. Le navigateur n'accède jamais aux clés ni au dépôt.
L'intégration doit utiliser un runner serveur authentifié qui travaille sur une
branche, exécute les tests, ouvre une proposition de changements et attend une
validation humaine avant fusion ou déploiement.

Le bouton flottant de l'assistant reste disponible sur toutes les pages du compte
OWNER. La fenêtre affiche les demandes enregistrées en temps réel grâce à
Supabase Realtime.

## Démarrage

```bash
npm run dev
```

L’application est disponible sur l’adresse affichée par Vite.

## Agent IA des pronostics

L'onglet **Pronos** envoie le domaine et la question à la fonction Supabase
`prediction-agent`. La fonction exige une session authentifiée (`verify_jwt`),
appelle l'API OpenAI côté serveur avec l'outil `web_search`, puis renvoie le
texte et les citations HTTPS. La clé OpenAI n'est jamais envoyée au navigateur.
L'agent doit signaler les données insuffisantes, ne pas inventer de statistiques
et ne pas présenter une analyse comme un conseil financier ou un résultat garanti.

Pour l'activer, créez une clé API dans la plateforme API OpenAI (elle est
distincte d'un abonnement ChatGPT), puis ajoutez-la dans **Supabase Dashboard >
Edge Functions > Secrets** sous `OPENAI_API_KEY`. Ajoutez aussi `OPENAI_MODEL`
avec l'identifiant exact d'un modèle actuellement disponible et autorisé dans
votre projet API OpenAI. Ne partagez jamais cette clé
dans une conversation ni dans le dépôt. La limite est de 10 analyses par compte
et par jour UTC; la migration 012 doit être appliquée pour activer ce contrôle.

Déployez ensuite les changements dans cet ordre :

```bash
# À exécuter uniquement après réconciliation et validation des migrations :
npm run supabase:push
supabase functions deploy prediction-agent
```

Le fonctionnement de l'API OpenAI est facturé séparément de ChatGPT Plus ou
d'autres abonnements ChatGPT; vérifiez les tarifs et les limites dans votre
compte API. Pour désactiver l'intégration, supprimez le secret `OPENAI_API_KEY`
ou désactivez la fonction dans Supabase.

## Assistant privé

L'onglet **Assistant** est réservé aux profils dont le rôle Supabase
est `OWNER`. Cette règle est appliquée dans l'interface, dans l'Edge Function
`private-chat` et dans le quota serveur. La migration
`020_private_chat_owner_quota.sql` aligne le quota sur ce rôle et limite
l'utilisation à 30 messages par jour. Les messages restent dans l'état temporaire
du navigateur, sont envoyés à l'API OpenAI avec `store: false` et ne sont pas
écrits dans les tables Cash Zone. Ne saisissez pas de mots de passe, de clés
ou d'informations bancaires dans la conversation.

La fonction réutilise les secrets serveur `OPENAI_API_KEY` et `OPENAI_MODEL`, comme l'agent OWNER et l'agent de pronostics. Si `OPENAI_API_KEY` manque, l'Assistant privé renvoie `503 PRIVATE_CHAT_CONFIG_MISSING`. Ajoutez la clé uniquement dans **Supabase Dashboard > Edge Functions > Secrets** ; ne la mettez jamais dans `.env.local`, `VITE_*`, Git ou le chat.
Les fonctions lisent la clé publique depuis `SUPABASE_PUBLISHABLE_KEYS` (format
JSON) et gardent la compatibilité avec les anciennes variables. Appliquez les
migrations puis déployez les trois fonctions IA :

```bash
# À exécuter uniquement après réconciliation et validation des migrations :
npm run supabase:push
supabase functions deploy private-chat
supabase functions deploy owner-control-agent
supabase functions deploy prediction-agent
```

Le compte autorisé est déterminé par le rôle `OWNER` vérifié côté serveur,
pas par le nom affiché ni par une adresse e-mail codée en dur.

## Connexion Google et Apple

Dans Supabase Dashboard :

1. Ouvrez **Authentication > Providers**.
2. Activez **Google** et renseignez son Client ID et son Client Secret.
3. Activez **Apple** et renseignez son Services ID, Team ID, Key ID et secret.
4. Ajoutez les URL autorisées dans **Authentication > URL Configuration** :

Configurez **Site URL** sur `https://lekmask.github.io/Cash-zone/` et ajoutez
ces URL à **Additional Redirect URLs** :

```text
http://127.0.0.1:5173
http://localhost:5173
https://lekmask.github.io/Cash-zone/
```

Autorisez également l’URL Supabase suivante dans Google Cloud et Apple Developer :

```text
https://<project-ref>.supabase.co/auth/v1/callback
```

Ne placez jamais les secrets Google ou Apple dans `VITE_*` ou dans le dépôt.

Les boutons de connexion sociale sont masqués par défaut. Pour les afficher
dans un déploiement, configurez les fournisseurs dans Supabase, puis définissez
les variables publiques de build suivantes dans GitHub Actions (ou dans
`.env.local`) :

- `VITE_AUTH_GOOGLE_ENABLED=true` uniquement si Google OAuth a été testé.
- `VITE_AUTH_APPLE_ENABLED=true` uniquement si Apple OAuth a été testé.

Les valeurs par défaut de `.env.example` sont `false`. L'affichage d'un bouton
ne remplace jamais la configuration ni la validation du fournisseur côté Supabase.

## Vérification

```bash
npm run check:ci
npm run audit:dependencies
npm run preview
```

`npm ci` reproduit les versions du fichier `package-lock.json`. `npm run audit:dependencies` interroge le registre npm pour signaler les vulnérabilités connues; il nécessite un accès réseau et son résultat doit être examiné avant toute mise à jour.

## Déploiement

La publication actuellement testée par CI est GitHub Pages via `.github/workflows/deploy-pages.yml` ; elle reste une solution de secours pendant la migration. La cible de production est le Worker Cloudflare `cash-zone`. Ne basculez le domaine qu'après tests Web, iPhone et Telegram et configuration des URL de redirection Supabase.

## Telegram Mini App

L’application peut être lancée comme Mini App Telegram. À chaque ouverture,
Telegram transmet ses données signées à l’Edge Function `telegram-auth`, qui les
vérifie côté serveur avant de créer ou retrouver le compte CASH ZONE. Le jeton du
bot et la clé `service_role` restent exclusivement côté Supabase.

1. Créez un bot avec `@BotFather`, puis créez sa Mini App et associez-lui l’URL
   HTTPS de l’application déployée.
2. Vérifiez d'abord que le schéma et l'historique du projet distant sont
   synchronisés. **Ne lancez pas `npm run supabase:push` sur le projet existant**
   tant que le verrou de réconciliation n'est pas levé après revue. Configurez
   le secret côté Supabase, puis déployez uniquement après tests sur un projet
   de développement :

   ```bash
   supabase secrets set TELEGRAM_BOT_TOKEN=<jeton-fourni-par-BotFather>
   supabase functions deploy telegram-auth --project-ref <PROJECT_REF>
   ```

3. Configurez dans Supabase l’URL publique de l’application et ses URL de
   redirection comme indiqué dans la section Déploiement.

La première connexion Telegram crée un compte dédié à cet identifiant Telegram.
Elle ne fusionne pas automatiquement un compte e-mail déjà existant : une
association de comptes doit passer par un parcours de vérification distinct.


## Configuration des variables et secrets

La liste complète des variables, leur fonction, les emplacements exacts et les précautions
de sécurité sont documentés dans [docs/CONFIGURATION-SECRETS.md](docs/CONFIGURATION-SECRETS.md).
Le fichier `.env.example` ne contient que les variables publiques du navigateur.
