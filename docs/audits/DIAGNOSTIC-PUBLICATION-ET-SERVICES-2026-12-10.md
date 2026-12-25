# CASH ZONE — Diagnostic publication et réconciliation technique
Date : 10 décembre 2026
Dépôt canonique : lekmask/Cash-zone
Branche audit : audit/pages-publish-root-cause-2026-12-10
Portée : lecture seule et documentation ; aucun déploiement, aucune modification de production.

## Constat principal : pourquoi le site Pages reste ancien

Le fichier `src/main.jsx` sur `main` importe déjà :
- `./style.css`
- `./cash-zone-experience-refresh.css`

Le template de rafraîchissement existe donc dans le code canonique et est déjà raccordé à l'entrée React. La cause ne doit pas être diagnostiquée comme un simple oubli d'import CSS.

Le workflow `.github/workflows/deploy-pages.yml` contient :
- déclencheur `pull_request` vers `main` pour construire et vérifier ;
- déclencheur `workflow_dispatch` pour un lancement manuel ;
- job de publication conditionné à `github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'`.

Il n'y a pas de déclencheur `push` sur `main`. Un push/merge sur `main` ne publie donc pas automatiquement GitHub Pages avec ce workflow. Un build PR ne publie pas le site non plus. Le site peut rester sur l'ancien artefact jusqu'à une publication manuelle autorisée. Cette configuration est le premier point à corriger, mais aucun lancement manuel n'est déclenché dans cet audit car il publierait en production.

## État des validations GitHub

Pour le commit main de référence `03f06322b3e2a4c1dc3d09e9865936a956f1e0c7`, le dernier run push retourné pour CASH ZONE Quality checks est SUCCESS (run 5638). Plusieurs exécutions précédentes sont CANCELLED ; Secret scan et Serialized Task Queue Agent ont aussi des runs SUCCESS sur le commit consulté. Cela ne constitue pas un test de la publication Pages en direct.

## État des services

### Supabase CASH ZONE
- Projet `cash-zone`, ref `gsybqmxspsuvtypmhtwr`, ACTIVE_HEALTHY, eu-west-3, PostgreSQL 17.
- Les tables métier sont présentes ; les relevés contiennent des données réelles : profiles 2, wallets 3, transactions 5, admin_logs 8, registre IA 57, permissions 43 et grants 618.
- Les tables missions, missions terminées, annonces, vues, roue, parrainages, commissions, retraits, catalogues cadeaux et poker sont présentes mais plusieurs sont à 0 ligne.
- Les tables gift_catalogs, gift_cards et gift_orders sont à 0 ligne dans ce relevé ; leur schéma/migrations doivent rester préservés conformément au périmètre validé tant que la désactivation UI réversible n'est pas terminée.
- Migrations distantes observées jusqu'à `20261206000122 owner_architecture_inspector_readonly`.
- Les fonctions Edge incluent notamment memory-cloud, blomp-account-manager, private-chat, ayet-rewards, owner-agent-worker, telegram-auth, conversation-archive-guarded, ai-memory, link-owner-telegram, integration-control-agent, prediction-agent, owner-architecture-inspector, owner-architecture-config et user-assistant. Les statuts ACTIVE ne prouvent pas à eux seuls que les parcours utilisateurs sont recettés.

### Supabase CENTRAL BLUMP
- Projet `central-blump`, ref `mudinaanjnmzsnqeqfvo`, ACTIVE_HEALTHY, eu-west-3, PostgreSQL 17.
- Deux tables conversation/messagerie dans public, migrations spécifiques, et Edge Functions blomp-storage-manager, claim-owner-invite, central-assistant.
- Les deux projets doivent rester séparés : ne pas fusionner identités, données, clés ou historiques.

### Vercel
- Les cinq derniers déploiements production incluent un dernier état ERROR, puis plusieurs READY historiques.
- Le dernier ERROR référence un commit main de GitHub, mais aucune sortie d'événement de build n'a été fournie par l'API au moment du contrôle.
- Un déploiement READY antérieur est marqué rollback candidate. Ne pas lancer de rollback ou de redéploiement automatiquement.

### Render
- Le service historique est encore distinct et pointe vers un dépôt GitHub ancien/non canonique.
- Les déploiements récents consultés sont déclenchés par des commits de novembre, dont le dernier live supprime `Public/Public.html`.
- Conserver le service et ses réglages pendant la récupération de l'ancien historique ; ne pas relier au dépôt canonique sans décision spécifique.

### Cloudflare
- Le compte expose le Worker CASH ZONE et un autre Worker `spring-forest-a369` à identifier.
- L'appel de listing Cloudflare Pages a renvoyé une erreur 400 liée aux options de pagination ; ne pas conclure à l'absence de projets Pages sur ce seul appel.
- Le PR #400 contient déjà un audit documenté du Worker et du Render historique, ainsi que des aperçus de branche ; ne pas confondre un aperçu de PR avec la production.

### Railway
- Aucun projet n'a été retourné par la connexion Railway consultée.

## Décisions de périmètre à respecter et points contradictoires à résoudre

- Les deux bots Telegram sont officiels dans le PR #393 : @Agent_cashbot comme principal et @Czfr65bot comme secondaire de continuité ; ils doivent partager le même compte et les mêmes portefeuilles. Les secrets correspondants et URLs BotFather ne sont pas confirmés configurés ; aucun token ne doit être affiché.
- Le périmètre validé du 5 décembre retire les catalogues cadeaux des parcours actifs, tout en préservant les tables, migrations et historiques. Des notes de cadrage antérieures évoquaient deux catalogues distincts ; ce conflit doit être résolu à partir de la décision OWNER la plus récente avant tout changement d'interface.
- Les objectifs FREE/POKER au ratio 2:1, roue à tirage serveur, bonus OWNER 30 % des revenus bruts éligibles effectivement encaissés et rapprochés, retraits réels et poker argent réel sous réserve de conformité sont consignés dans le périmètre validé. Ne pas modifier les soldes ni activer des flux monétaires simulés.
- Le poker en argent réel reste désactivé tant que fournisseur autorisé, validation France/territoires, KYC/AML, géolocalisation et jeu responsable ne sont pas démontrés.

## PRs déjà ouvertes à examiner séparément

- #393 : deux bots Telegram ; CI annoncée SUCCESS sur son HEAD dans sa description, mais secrets BotFather/Supabase et URLs Mini App restent des opérations OWNER.
- #400 : réconciliation Render historique et Worker Cloudflare ; documentation uniquement, accès au dépôt historique manquant.
- #401 : tests runtime pgTAP pour conversion FREE→POKER ; en brouillon, doit passer le replay Supabase local et tous les contrôles.
- #402 : gouvernance IA et mentor fournisseurs ; documents/manifeste en proposition, runtime non activé.
- #403 : inventaire historique des prestataires ; documentation en brouillon.

Ne pas fusionner ces PR en bloc. Examiner fichiers modifiés, CI du HEAD courant, risques, conflits et dépendances une par une.

## Plan d'action sans production

1. Revoir la configuration Pages et proposer une correction de workflow qui construit les PR et publie uniquement depuis main avec garde de validation OWNER. Ne pas exécuter workflow_dispatch.
2. Exécuter un build/test isolé sur le HEAD exact de main et vérifier le rendu compilé des CSS, sans écrire sur la production.
3. Vérifier la configuration GitHub Pages, l'artefact réellement publié et le hash des assets du site actuel ; comparer avec les assets du build main.
4. Diagnostiquer Vercel à partir de ses détails de déploiement et du dépôt ; pas de rollback automatique.
5. Récupérer l'accès ou l'archive du dépôt Render historique, puis comparer avant toute modification.
6. Identifier le second Worker Cloudflare et reprendre le listing Pages avec les paramètres de pagination acceptés par l'API.
7. Continuer l'audit Supabase en lecture seule : politiques RLS, fonctions SECURITY DEFINER, privilèges, RPC, secrets par présence uniquement et tests locaux. Ne pas lancer de migration distante.
8. Recetter séparément authentification, Telegram iOS/Android, missions, vidéos, roue, wallets, conversions, parrainage, retraits, espace OWNER et agents IA avec environnement de staging et données synthétiques.

## Protection absolue
Aucun déploiement production, rollback, migration distante, suppression, fusion de PR, modification de solde, changement de secret, changement de fournisseur ou modification de compte externe n'est effectué par ce rapport. Ne jamais afficher de valeur de clé ou de token.
