# Revue technique CASH ZONE — 2 décembre 2026

## Périmètre et précautions

Revue du dépôt `lekmask/Cash-zone` et du projet Supabase `cash-zone` (région `eu-west-3`). L'inspection distante a été effectuée en lecture seule. Aucun solde, compte, secret, réglage distant, schéma ou déploiement de production n'a été modifié.

## Vérifications positives

- Projet Supabase actif et sain ; PostgreSQL 17.
- 26 migrations enregistrées sur le projet distant.
- Six Edge Functions actives : `telegram-auth`, `ayet-rewards`, `prediction-agent`, `private-chat`, `owner-control-agent`, `integration-control-agent`.
- Les fonctions Telegram et AYET ont déjà `verify_jwt=false` en production ; les autres exigent un JWT.
- `telegram-auth` vérifie les données Telegram côté serveur ; `ayet-rewards` vérifie une signature HMAC et utilise une clé d'idempotence.
- Les mises à jour du profil sont limitées au niveau SQL à la colonne `display_name` pour `authenticated` ; les colonnes `role`, `country_code`, `age_verified` et `kyc_verified` ne sont pas modifiables par un utilisateur ordinaire.
- Les fonctions OWNER vérifient le rôle côté base ou Edge Function ; l'agent d'intégration exige une authentification récente et un second facteur AAL2.
- Aucun avis Supabase de sévérité critique n'a été remonté par le contrôle de sécurité au moment de la revue.

## Corrections apportées à la branche de revue

1. Ajout de `supabase/config.toml`, format pris en charge par la CLI Supabase, avec les six fonctions et leurs règles JWT correspondant à l'état distant vérifié.
2. Correction de `scripts/supabase-deploy.sh` : utilisation de l'option documentée `--project-ref` au lieu de `--remote`.
3. Ajout d'un contrôle CI de syntaxe Bash et de présence des réglages CLI essentiels.
4. Clarification du README : `supabase/setup.sql` ne doit être utilisé que pour une base réellement neuve ; ne pas le lancer sur le projet existant.
5. Le verrou de sécurité des migrations reste volontairement actif.

## Observations des journaux d'exécution (fenêtre récente de 24 h)

- Sept réponses `503` sur `private-chat` provenaient d'appels depuis un iPhone en France. Le journal applicatif confirme explicitement `Private chat configuration missing: OPENAI_API_KEY`. Cause confirmée : le secret serveur OpenAI manque.
- Six réponses `503` sur `owner-control-agent` proviennent également d'appels iPhone. Le code peut les renvoyer si `OWNER_AGENT_ENABLED` n'est pas à `true` ou si `OPENAI_API_KEY` / `OPENAI_MODEL` manque ; les journaux disponibles ne permettent pas de départager ces cas.
- Des `404` sur `/functions/v1/offerwall-rewards` et des `OPTIONS` sans origine sur `integration-control-agent` ont aussi été observés. Le dépôt ne contient pas d'appel actif à `offerwall-rewards`, et les agents utilisateurs observés ressemblent surtout à des navigateurs/sondes ; ne pas créer un alias ni modifier le callback AYET sans confirmer l'URL configurée dans le compte partenaire.

## Points à traiter avant production

### P0 — commissions automatiques non démontrées

Les fonctions SQL `record_owner_bonus` et `record_referral_commission` sont accordées uniquement à `service_role`, mais leur corps attend un contexte utilisateur OWNER (`auth.uid()` / `is_privileged()`). Elles ne disposent d'aucun appelant retrouvé dans le code examiné. Elles ne constituent donc pas encore un circuit de commissions opérationnel démontré.

Avant correction, il faut confirmer :
- la source de vérité du chiffre d'affaires brut (ne pas assimiler automatiquement une récompense utilisateur à un revenu partenaire) ;
- la règle de calcul OWNER déjà définie à 30 % du revenu brut éligible ;
- le taux de parrainage, qui reste à confirmer ;
- les événements partenaires donnant lieu à crédit, les remboursements/chargebacks et les clés d'idempotence.

La correction doit être faite dans une migration testée sur une base de développement, puis raccordée à un service serveur authentifié. Aucun crédit manuel ni automatique n'a été effectué.

### P0 — historique des migrations

Le serveur connaît 26 versions horodatées, tandis que plusieurs fichiers locaux portent des préfixes courts (`001_...` à `020_...`). Les libellés permettent de proposer une correspondance, mais cela ne prouve pas que le contenu actuel de chaque fichier est identique au SQL appliqué en production. Le script `npm run supabase:push` reste donc bloqué. Ne pas contourner le verrou, ne pas rejouer `setup.sql`, ne pas réinitialiser la base.

### P1 — Authentification

Le contrôle Supabase signale que la protection contre les mots de passe compromis est désactivée. À activer dans les réglages Auth du tableau de bord, après vérification des impacts sur l'inscription et la connexion. Cette option distante n'a pas été modifiée pendant cette revue.

### P1 — fonctions SECURITY DEFINER

Supabase remonte 27 fonctions exécutables par `authenticated`. L'avertissement est générique : plusieurs fonctions sont des RPC voulues et comportent des contrôles OWNER ou `auth.uid()`. Les fonctions sensibles doivent néanmoins rester vérifiées une par une ; ne pas révoquer en bloc les droits, car l'application appelle certaines RPC directement.

### P2 — performance et politiques RLS

- 19 cas de politiques permissives multiples : plusieurs sont des combinaisons attendues (lecture personnelle + administration OWNER), mais elles peuvent être rationalisées après tests de non-régression.
- 24 clés étrangères sans index dédié signalées : prioriser les colonnes fréquemment filtrées ou jointes, puis mesurer avant d'ajouter des index.
- 6 tables avec RLS activé et aucune policy : elles semblent réservées aux fonctions serveur/service-role ; conserver cette isolation si c'est bien le modèle d'accès attendu.
- 5 index signalés comme inutilisés : ne pas les supprimer sur la seule base de ce signal, car le trafic est encore faible.

### P0 — poker en argent réel

Le projet distant indique un prestataire `not_configured`, le mode réel désactivé et la juridiction FR avec revue légale, vérification d'âge et KYC requis. Le poker réel doit rester désactivé jusqu'à validation réglementaire et intégration d'un opérateur autorisé. Le mode gratuit reste distinct.

## Validation CI

La branche a passé les contrôles GitHub de build, smoke UX et contrôle de publication de Pull Request. Ces contrôles ne remplacent pas des tests fonctionnels réels sur iPhone, Telegram, les parcours de paiement, les callbacks partenaires ou une base de développement.

## Suite recommandée

1. Activer la protection contre les mots de passe compromis dans Supabase Auth.
2. Créer une base de développement isolée et comparer les migrations sans toucher à la production.
3. Corriger et tester les RPC de commissions, puis définir leurs appelants serveur.
4. Ajouter des tests d'intégration pour Telegram, AYET, missions, roue, conversion, cartes cadeaux et retraits.
5. Vérifier les règles RLS avec des comptes USER et OWNER distincts.
6. Mesurer puis traiter les index et politiques redondantes.
7. N'autoriser une mise en production qu'après validation humaine et revue réglementaire des fonctionnalités concernées.
