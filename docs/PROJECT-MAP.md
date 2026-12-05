# CASH ZONE — Carte du projet et source de vérité

Dernier relevé technique vérifié : **4 décembre 2026**  
Périmètre produit validé : **5 décembre 2026** — [addendum de référence](./PERIMETRE-VALIDÉ-2026-12-05.md)  
Dépôt canonique : `lekmask/Cash-zone`  
Branche de production : `main`

## 1. Une seule source de vérité

| Domaine | Ressource canonique | État vérifié |
|---|---|---|
| Code | [GitHub — lekmask/Cash-zone](https://github.com/lekmask/Cash-zone), branche `main` | Dépôt public, branche principale active |
| Base, Auth et fonctions serveur | Supabase `cash-zone`, `gsybqmxspsuvtypmhtwr`, région `eu-west-3` | `ACTIVE_HEALTHY`, PostgreSQL 17 |
| Publication de secours | [GitHub Pages](https://lekmask.github.io/Cash-zone/) | Workflow de publication configuré |
| Worker | [Cloudflare Worker](https://cash-zone.krs93bangbang.workers.dev) | Script `cash-zone` présent, sous-domaine Workers activé, déploiement enregistré le 4 décembre |
| Telegram | [@Czfr65bot](https://t.me/Agent_cashbot) | Fonctions Telegram déployées ; configuration BotFather et liaison OWNER à confirmer |
| Partenaires et prestataires | [Registre des intégrations](./integrations/README.md) | Source de vérité des fournisseurs et de leurs états |

Les anciennes URL Bolt, les branches Git et les archives ZIP ne sont pas des environnements de production supplémentaires. Ne pas créer de deuxième base ou de deuxième dépôt pour contourner une erreur.

## 2. Déploiement et hébergement

- GitHub Pages reste l'adresse publique de secours connue : `https://lekmask.github.io/Cash-zone/`.
- Cloudflare possède un Worker `cash-zone`, avec le sous-domaine Workers activé et plusieurs déploiements. Les réglages lus exposent un tableau de bindings vide et aucun domaine personnalisé n'est attaché.
- L'existence du Worker ne prouve pas que le build Cloudflare possède les variables publiques Supabase attendues, ni que l'authentification, les callbacks Telegram et les parcours métier ont été testés sur cette URL.
- Aucun domaine personnalisé n'a été confirmé. La bascule Cloudflare comme adresse principale reste donc une porte de livraison, pas une action réputée terminée.
- Le compte Cloudflare connecté ne force pas actuellement l'authentification à deux facteurs au niveau du compte. À corriger par le propriétaire avant les opérations d'administration sensibles.

## 3. Supabase : état réel en lecture seule

| Contrôle | Résultat |
|---|---:|
| État du projet | `ACTIVE_HEALTHY` |
| Version PostgreSQL | 17 |
| Tables du schéma public | 45 |
| Tables avec RLS activé | 45 / 45 |
| Migrations distantes | 35 |
| Fichiers SQL locaux | 40 |
| Fichiers locaux non reliés à une version distante | 5 |
| Edge Functions actives | 10 |
| Avis critiques dans le contrôle Supabase | 0 |

### Migrations : verrou maintenu

Le snapshot `supabase/migrations/remote-history.json` est actualisé avec l'historique distant observé le 4 décembre. Il décrit les versions et leurs fichiers source ; il ne constitue pas une comparaison cryptographique du SQL.

Les cinq fichiers présents dans le dépôt mais absents de l'historique distant observé sont :

1. `20261203030000_memory_cloud_storage.sql`
2. `20261203070000_ai_memory_blomp.sql`
3. `20261203080000_owner_research_worker.sql`
4. `20261203120000_offerwall_gg_rewards.sql`
5. `20261203130000_optimize_remaining_auth_rls_policies.sql`

La migration distante `20261204035149_owner_telegram_identity_link` est reliée au fichier local `20261204040000_011_owner_telegram_identity.sql` par un alias explicite. Ce décalage de nommage n'autorise pas à renommer ou rejouer une migration déjà appliquée.

**Interdiction de livraison automatique :** ne pas exécuter `supabase db push`, `npm run supabase:push` ou `npm run supabase:deploy` tant que les cinq sources en attente n'ont pas été examinées, testées sur une base isolée, rapprochées du schéma distant et couvertes par une sauvegarde restaurable. Ne pas supprimer ni marquer manuellement des versions pour faire disparaître l'écart.

### Fonctions serveur actives

Les dix fonctions observées actives sont :

- `ayet-rewards` v11
- `integration-control-agent` v9
- `prediction-agent` v14
- `owner-agent-worker` v2
- `owner-architecture-inspector` v4
- `owner-control-agent` v19
- `private-chat` v16
- `telegram-auth` v14
- `link-owner-telegram` v1
- `ai-permission-control` v2

Une fonction active n'est pas la preuve que ses secrets, comptes fournisseur, quotas et scénarios de bout en bout sont configurés.

### Données à préserver

Les relevés ont confirmé des profils, portefeuilles, transactions et réglages existants. Toute intervention future doit préserver les comptes, soldes, transactions, historiques, identités OWNER et paramètres métier. Aucune opération de nettoyage ou de réinitialisation de la base n'est autorisée par ce plan.

## 4. État fonctionnel et intégrations

Consulter le [registre détaillé des partenaires et prestataires](./integrations/README.md). En résumé :

| Domaine | Présence | État réel |
|---|---|---|
| Authentification e-mail | Frontend et Supabase Auth | URL de retour, SMTP et protection contre les mots de passe compromis à confirmer |
| Telegram | `telegram-auth` v14 et `link-owner-telegram` v1 actifs | Aucune liaison OWNER enregistrée ; BotFather à vérifier |
| AYET | Fonction `ayet-rewards` v11 active | Compte éditeur, secrets, adslots et test callback non confirmés ; zéro événement observé |
| Offerwall.GG | Composant frontend et migration locale | Fonction distante absente ; migration non enregistrée à distance ; non opérationnel |
| Publicités / PPC | Emplacements visuels de démonstration | Désactivés ; aucun partenaire confirmé |
| Cartes cadeaux | Tables et écran OWNER présents | Zéro catalogue et zéro carte enregistrés ; aucun fournisseur confirmé |
| Retraits / paiements | Modèle de demandes et garde-fous présents | Aucun prestataire de paiement ou de virement confirmé |
| Poker | Adaptateur et paramètres présents | `not_configured`, sandbox ; argent réel, KYC et wallet réel désactivés |
| IA | Fonctions OWNER, chat privé et pronostics actives | Code courant basé sur OpenAI ; clé et quota non vérifiés. PR multi-fournisseurs #108 non fusionnée |
| Mémoire Cloud | Écran et sources expérimentales présents | Fonction et migrations absentes de la production ; choix Blomp vs FTP/SFTP à réconcilier |
| Google / Apple OAuth | Boutons conditionnels | Identifiants et fournisseurs Supabase non confirmés |
| E-mail transactionnel | Messagerie interne présente | SMTP externe non confirmé |
| iOS / Android | Architecture documentée | Aucun projet natif, binaire signé ou publication App Store / Play Store dans l'arborescence actuelle |
| Google Cloud | Terraform et procédures d'audit présents | Provisionnement et exécution en production non confirmés |

## 5. Espace OWNER et agents

- Le registre serveur contient 56 rôles, 618 attributions de permissions et 27 liens principal/adjoint.
- Le registre des spécialistes actifs `owner_agent_specialists` contient zéro entrée.
- Le Contremaître `owner-control-agent` est actif. Le worker `owner-agent-worker` est déployé, mais son rôle d'automatisation reste bloqué tant que le rôle correspondant n'est pas activé selon les contrôles OWNER.
- Les 56 rôles configurés ne signifient pas 56 processus autonomes exécutant des tâches. Les spécialistes restent consultatifs tant que leurs outils et autorisations d'exécution ne sont pas effectivement connectés.
- La table `owner_telegram_links` contient zéro liaison : l'identité Telegram du propriétaire n'est pas encore associée à son compte CASH ZONE.
- Les opérations de secrets et de synchronisation sensibles gardent leurs exigences de session OWNER et MFA AAL2. Aucun contournement de sécurité n'est prévu.

## 6. Alertes de sécurité Supabase à traiter

Le contrôle du 4 décembre ne remonte aucune alerte critique, mais conserve les avertissements suivants :

- protection contre les mots de passe compromis désactivée ;
- 30 fonctions `SECURITY DEFINER` exécutables par des utilisateurs authentifiés, à examiner individuellement ;
- 19 cas de politiques RLS permissives multiples ;
- 5 alertes de performance liées à l'initialisation des politiques RLS.

RLS est activé sur les 45 tables publiques. Cela ne remplace pas l'audit des fonctions privilégiées et des politiques. Ne pas révoquer en bloc les droits : vérifier chaque fonction et chaque parcours avant correction.

## 7. Branches et demandes de fusion

`main` est la seule branche de référence. Les demandes de fusion ouvertes ne sont pas toutes des livraisons prêtes :

- PR #108 : moteur IA multi-fournisseurs, conflit de fusion ; nécessite rebase, revue de sécurité, tests et déploiement serveur séparé.
- PR #104 : plafond de concurrence OWNER, conflit de fusion ; migrations et activation à valider séparément.
- PR #131 : studio d'architecture interactif, stockage local et permissions descriptives ; ce n'est pas un runtime d'agents connecté.
- PR #32 et #35 : anciennes consolidations de `development`, conflits et migrations historiques ; ne pas fusionner en bloc.
- PR #22 : ancienne variante Offerwall, différente de l'intégration actuelle ; ne pas superposer sans réconciliation.
- PR #31 : ancien chantier de gestion sécurisée des intégrations ; les éléments principaux sont déjà présents dans `main`, éviter le doublon.

Les documents de conception et les fonctions utiles doivent être repris proprement dans des PR ciblées, jamais importés en bloc depuis des branches anciennes. Les branches et archives sont conservées tant que leur contenu n'a pas été comparé.

## 8. Ordre de livraison

1. Réconcilier les cinq migrations locales et tester le schéma sur un environnement isolé.
2. Corriger les avertissements de sécurité par petites migrations ciblées, après tests.
3. Confirmer les comptes et contrats partenaires, puis les secrets serveur via les parcours sécurisés OWNER.
4. Tester chaque callback avec des événements de test sans crédit réel, puis rapprocher les événements avec les tableaux de bord fournisseurs.
5. Tester l'authentification, le parcours Telegram, les portefeuilles, missions, roue, parrainage, cadeaux et retraits avec des comptes de test.
6. Finaliser les tests iPhone/Android et les contrôles de publication Cloudflare / Pages.
7. N'activer les paiements, retraits monétaires et jeux d'argent qu'après validation juridique, contractuelle, KYC/AML et des prestataires autorisés.

**Règle de fin :** un écran, une table, une fonction déployée ou un nom de partenaire ne suffit pas à déclarer une fonctionnalité opérationnelle. Il faut une configuration confirmée, un test de bout en bout réussi et une preuve de rapprochement.
