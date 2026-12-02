# CASH ZONE — architecture hybride des secrets

## Décision

Le stockage des secrets est séparé selon le service qui les consomme. Il n'existe pas de coffre universel qui doive contenir toutes les clés.

- **Supabase Edge Function Secrets** : clés utilisées par les fonctions serveur Supabase.
- **Cloudflare Workers Secrets / Secrets Store** : uniquement les clés réellement consommées par du code Worker.
- **GitHub Actions Environments** : uniquement les identifiants de déploiement et de CI, avec une portée par environnement.
- **OWNER** : inventaire et préparation des opérations. Les valeurs des secrets ne sont jamais envoyées au modèle, au navigateur, aux logs ou à la base métier.

## Environnements

| Environnement | Cloudflare | Supabase | GitHub Actions |
|---|---|---|---|
| Développement local | `.dev.vars` local, ignoré par Git, si un Worker a besoin de secrets | Projet local Supabase ou secrets locaux CLI | Aucun secret de production |
| Préproduction | Worker séparé `cash-zone-staging`; secrets uniquement si un backend Worker en a besoin | Projet Supabase de préproduction dédié, avec ses propres secrets | Environnement protégé `cash-zone-staging`, jeton Cloudflare de préproduction |
| Production | Worker `cash-zone` existant, non modifié ici | Projet existant, aucune modification dans cette intervention | Environnement `cash-zone-production` à créer/protéger avant tout déploiement |

Les valeurs de développement, de préproduction et de production ne doivent jamais être réutilisées entre environnements.

## Inventaire des clés et destination

| Clé / famille | Destination | Règle |
|---|---|---|
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Supabase Edge Function Secrets | Serveur uniquement |
| `TELEGRAM_BOT_TOKEN` | Supabase Edge Function Secrets | Serveur uniquement |
| `AYET_PUBLISHER_API_KEY` | Supabase Edge Function Secrets | Serveur uniquement |
| Clé Supabase service-role / secret key | Supabase Edge Functions seulement si nécessaire | Jamais dans React, Vite ou le navigateur |
| Supabase URL + publishable/anon key | Configuration publique du frontend | Ce ne sont pas des clés administratives |
| `CLOUDFLARE_API_TOKEN` | Secret de l'environnement GitHub Actions de préproduction | Jeton de déploiement, jamais dans le bundle |
| Supabase PAT limité au projet et aux permissions de gestion des secrets Edge Functions | Secret du gestionnaire serveur uniquement, si ce mécanisme est activé | Ne pas utiliser un PAT personnel global |

Le jeton Cloudflare de déploiement n'est pas une clé d'exécution de l'application : il reste dans GitHub Actions. Il ne doit pas être copié dans Supabase ou dans le navigateur.

## Cloudflare : pourquoi aucun coffre n'est créé maintenant

Le Worker `cash-zone` actuellement inventorié sert des assets statiques et n'a pas de module serveur. Le Worker de préproduction est également configuré pour servir les assets Vite. Aucun secret d'exécution Worker n'est donc nécessaire à ce stade.

L'API Secrets Store du compte retourne actuellement zéro coffre. Créer un coffre vide ou y recopier les clés OpenAI, Telegram ou AYET serait inutile et augmenterait la surface d'exposition. Quand un véritable backend Worker consommera une clé, créer des coffres distincts par environnement et limiter le scope de chaque secret au service `workers` concerné.

## Supabase : état et garde-fou

Le projet Supabase existant est le projet de production. Il n'existe actuellement aucun projet de préproduction ni branche Supabase. Les secrets de production ne sont pas modifiés.

La préproduction doit utiliser un projet Supabase distinct et des clés de test. Une branche Supabase peut être envisagée après vérification de son coût et validation explicite de celui-ci. Ne jamais connecter le Worker de préproduction aux données de production pour contourner l'absence de projet de test.

Les secrets des fonctions doivent être configurés depuis le tableau de bord Supabase ou la CLI authentifiée, directement dans le coffre du projet cible. Les valeurs ne doivent pas transiter par GitHub Issues, le dépôt, Vite ou le chat.

## GitHub : séparation des environnements

- `cash-zone-staging` : seul environnement actuellement utilisé par le workflow Cloudflare staging.
- `cash-zone-production` : à créer avec approbateurs obligatoires avant tout futur déploiement de production.
- Ne pas créer de secret de dépôt global si un secret d'environnement suffit.
- Les workflows doivent utiliser des permissions minimales, un déclenchement manuel pour les déploiements et une validation avant production.

## Gestionnaire OWNER : capacités réelles

L'agent `owner-control-agent` déployé est en lecture seule. La fonction `integration-control-agent` et ses tables d'audit ne sont pas installées en production. Le gestionnaire personnalisé ne peut donc pas encore écrire les secrets chez les fournisseurs.

La prochaine étape de cette fonction doit être testée sur un projet Supabase de préproduction : contrôle de l'UUID OWNER côté serveur, MFA récent AAL2, liste blanche des noms de secrets, proposition à durée courte, confirmation explicite, journal d'audit sans valeurs secrètes, tests positifs et négatifs. Aucun accès universel ni lecture de valeur ne doit être ajouté.

## Contrôles automatisés

La commande `npm run security:secrets-check` vérifie que :
- aucun fichier `.env` réel ou `.dev.vars` n'est suivi par Git ;
- aucune variable sensible connue n'est préfixée par `VITE_`.

Ce contrôle complète, mais ne remplace pas, un scanner de secrets dédié et une revue des permissions fournisseurs.

## État au 2 décembre 2026

- [x] Architecture de séparation des responsabilités définie.
- [x] Workflow de déploiement Cloudflare staging préparé, déclenchement manuel uniquement.
- [x] Contrôle local/CI des frontières de secrets ajouté.
- [ ] Secret GitHub `CLOUDFLARE_API_TOKEN` à saisir dans l'environnement `cash-zone-staging`.
- [ ] Projet Supabase de préproduction à créer et configurer.
- [ ] Coffres de secrets Cloudflare à créer uniquement lorsqu'un Worker aura un besoin serveur réel.
- [ ] Gestionnaire OWNER d'écriture à installer et tester en préproduction.
- [ ] Aucun changement de secret, migration, fonction ou donnée Supabase de production effectué.
