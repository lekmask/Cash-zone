# Cash-zone

Architecture multiplateforme (Web + Telegram Mini App + iOS/Android) : [docs/MULTIPLATFORM-ARCHITECTURE.md](./docs/MULTIPLATFORM-ARCHITECTURE.md).

Interface React/Vite pour la plateforme de récompenses CASH ZONE.

> **État opérationnel vérifié — 2 décembre 2026**
> - Source de code : ce dépôt, branche `main` ; les travaux en cours restent sur `development` jusqu'à revue.
> - Backend unique : Supabase `gsybqmxspsuvtypmhtwr`.
> - Publication principale : GitHub Pages, `https://lekmask.github.io/Cash-zone/`. Vercel reste secondaire/prévisualisation.
> - Le build GitHub Actions passe sur la branche de travail. Cela ne prouve pas que l'authentification, les fonctions Edge ou les paiements sont prêts en production.
> - **Ne lancez pas `supabase db push` pour le moment.** L'historique distant contient 23 versions horodatées, tandis que plusieurs fichiers locaux sont numérotés `001` à `022`. Les identifiants de migration ne sont pas encore réconciliés. Un push aveugle pourrait tenter de rejouer des changements déjà appliqués.
> - Aucune migration supplémentaire ni fonction Edge modifiée n'est à déployer en production avant comparaison des versions, validation en préproduction et tests.
>
> **Point d'entrée unique du projet :** ce dépôt GitHub est la source de vérité du code. Ne créez pas un second dépôt, un second projet Supabase ou un second projet Vercel pour CASH ZONE sans décision explicite.
>
> - **Code :** [lekmask/Cash-zone](https://github.com/lekmask/Cash-zone), branche de référence `main`.
> - **Base et authentification :** projet Supabase `cash-zone`, région Paris (`eu-west-3`), référence `gsybqmxspsuvtypmhtwr`.
> - **Publication principale actuellement utilisée :** GitHub Pages, [lekmask.github.io/Cash-zone](https://lekmask.github.io/Cash-zone/).
> - **Vercel :** un seul projet `cash-zone`, secondaire/inactif pour la publication automatique ; l'étape preview CI est désactivée et aucune publication Vercel Production réussie n'a été confirmée lors du dernier audit.
> - **Architecture, domaines, migrations et état des fonctionnalités :** voir [docs/PROJECT-MAP.md](./docs/PROJECT-MAP.md).
> - **Spécification fonctionnelle :** [docs/CAHIER-DES-CHARGES.md](./docs/CAHIER-DES-CHARGES.md).
>
> **Règle anti-doublon :** les anciennes URL Bolt, les aperçus Vercel, les branches Git et les archives ZIP ne sont pas des projets de production supplémentaires. Ne supprimez aucune base, archive ou branche sans vérifier son contenu et sa destination.


## Prérequis

- Node.js 20.19 ou supérieur (ou 22.12 ou supérieur)
- npm

## Installation

```bash
npm install
cp .env.example .env.local
```

Renseignez ensuite les variables Supabase dans `.env.local`.

Pour que GitHub Pages puisse authentifier les utilisateurs, configurez dans
**GitHub > Settings > Secrets and variables > Actions** :

- Variable `VITE_SUPABASE_URL` : URL du projet Supabase.
- Secret `VITE_SUPABASE_ANON_KEY` : clé publique `anon` ou `publishable` du projet.

Le workflow valide la présence et le format de la configuration avant le
build de production. Il refuse notamment les placeholders et les clés Supabase
secrètes (`service_role` / `sb_secret_`) dans une variable `VITE_*`. Ne mettez
jamais une clé secrète dans le dépôt. Les builds de pull request vérifient le
build sans exiger les secrets de déploiement. La publication utilise l'artifact
GitHub Pages officiel : elle ne fait plus de `git push --force` sur `gh-pages`
et ne réécrit donc pas cette branche. La configuration locale Supabase répond
à l'adresse indiquée par `npm run supabase:check`, mais elle est distincte de
celle injectée dans le build GitHub Pages.

### Dépannage non interactif

Les commandes CI ou les terminaux sans navigateur ne peuvent pas utiliser le
login automatique Supabase. Exportez temporairement un jeton d'accès personnel :

```bash
export SUPABASE_ACCESS_TOKEN="<jeton-personnel>"
export SUPABASE_DB_PASSWORD="<mot-de-passe-de-base>"
npm run supabase:push
npm run supabase:deploy
```

Le CLI utilise directement `SUPABASE_ACCESS_TOKEN` depuis l'environnement.
Si le réseau ne prend pas en charge IPv6, définissez plutôt
`SUPABASE_DB_URL` avec l'URL de connexion **Session pooler** depuis les
paramètres de base de données Supabase, puis relancez `npm run supabase:push`.

N'utilisez pas un jeton personnel global pour automatiser la production. Les
jetons de gestion des secrets Edge Functions et les identifiants de connexion
PostgreSQL sont distincts et doivent être limités au strict nécessaire. Ne
mettez aucun jeton ni mot de passe dans `.env.local`, `.env.example`, `VITE_*`
ou le dépôt. Pour CASH ZONE, la synchronisation des migrations est suspendue
jusqu'à la réconciliation des 23 versions distantes avec les fichiers locaux.

Pour vérifier l'état de la configuration sans les secrets de déploiement :

```bash
npm run supabase:check
```

Le fichier [supabase/setup.sql](./supabase/setup.sql) contient la création
complète du schéma de base, dans l'ordre des migrations, avec suivi des versions.
Il est conçu pour un projet Supabase neuf : si les migrations ont déjà été
appliquées ou si des tables Cash Zone existent, utilisez plutôt
`npm run supabase:push` pour éviter de rejouer le schéma.

Pour le créer ou le régénérer, ainsi que les bundles temporaires :

```bash
npm run supabase:repair:sql
```

Ouvrez `supabase/setup.sql`, copiez son contenu dans **Supabase Dashboard >
SQL Editor**, puis exécutez-le. Le script est transactionnel : en cas d'erreur,
aucune migration partielle ne sera conservée.

## Base de données

Les migrations versionnées se trouvent dans `supabase/migrations/`.

**Important — synchronisation actuellement bloquée :** l'historique distant
contient 23 migrations horodatées. Le dépôt contient également des fichiers
numérotés dont les préfixes ne correspondent pas aux versions distantes. Il
faut comparer chaque nom et son SQL avec l'historique Supabase, puis corriger
les noms locaux sans réexécuter le SQL déjà appliqué. Ne lancez pas
`supabase db push`, `npm run supabase:push` ni le script de réparation SQL
sur la base de production tant que cette réconciliation n'est pas terminée.
Ne relancez jamais `supabase/setup.sql` sur la base de production existante.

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

Si `npm run supabase:check` indique que les droits API manquent, ouvrez
`supabase/migrations/015_api_role_grants.sql` dans le SQL Editor Supabase et
exécutez-le. Cette migration est idempotente et pourra ensuite être reprise par
`npm run supabase:push` sans retirer les politiques RLS.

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
avec un identifiant de modèle pris en charge (par exemple `gpt-6.2-astra` si ce
modèle est disponible pour votre projet OpenAI). Ne partagez jamais cette clé
dans une conversation ni dans le dépôt. La limite est de 10 analyses par compte
et par jour UTC; la migration 012 doit être appliquée pour activer ce contrôle.

Le déploiement de cette fonction est une opération distincte de la compilation
frontend. Avant tout déploiement, vérifier les secrets côté serveur, les
versions de migrations et le fonctionnement en préproduction. Ne lancez pas
les commandes de déploiement directement sur le projet de production pendant
que la réconciliation des migrations est en cours.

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

La fonction réutilise les secrets serveur `OPENAI_API_KEY` et `OPENAI_MODEL`.
Les fonctions lisent la clé publique depuis `SUPABASE_PUBLISHABLE_KEYS` (format
JSON) et gardent la compatibilité avec les anciennes variables. Appliquez les
migrations puis déployez les trois fonctions IA :

Les fonctions doivent être déployées séparément après revue du code, test
MFA OWNER et configuration des secrets côté serveur. La branche de travail
contient des modifications qui ne sont pas encore déployées en production.
Ne lancez pas `supabase db push` ni `supabase functions deploy` sur le projet
principal avant validation de la préproduction.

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

## Vérification

```bash
npm run build
npm run preview
```

## Déploiement Vercel

Le projet contient une configuration Vercel dans `vercel.json`.
Dans le dashboard Vercel, configurez ces variables d’environnement :

```text
VITE_SUPABASE_URL=https://<projet-production>.supabase.co
VITE_SUPABASE_ANON_KEY=<clé-publique-production>
VITE_SITE_URL=https://<nom-de-domaine>
```

Ajoutez ensuite le domaine Vercel ou personnalisé aux redirect URLs Supabase.
Ne configurez jamais `SUPABASE_SERVICE_ROLE_KEY` comme variable `VITE_*`.

## Telegram Mini App

L’application peut être lancée comme Mini App Telegram. À chaque ouverture,
Telegram transmet ses données signées à l’Edge Function `telegram-auth`, qui les
vérifie côté serveur avant de créer ou retrouver le compte CASH ZONE. Le jeton du
bot et la clé `service_role` restent exclusivement côté Supabase.

1. Créez un bot avec `@BotFather`, puis créez sa Mini App et associez-lui l’URL
   HTTPS de l’application déployée.
2. Appliquez la migration et déployez la fonction :

   Dans Supabase Dashboard > Edge Functions > Secrets, ajoutez le secret
   `TELEGRAM_BOT_TOKEN` sans le publier ni le transmettre dans le chat. Le
   déploiement de `telegram-auth` doit être réalisé après revue et test en
   préproduction. Ne poussez pas les migrations de production tant que leur
   historique n'est pas réconcilié.

3. Configurez dans Supabase l’URL publique de l’application et ses URL de
   redirection comme indiqué dans la section Vercel.

La première connexion Telegram crée un compte dédié à cet identifiant Telegram.
Elle ne fusionne pas automatiquement un compte e-mail déjà existant : une
association de comptes doit passer par un parcours de vérification distinct.
