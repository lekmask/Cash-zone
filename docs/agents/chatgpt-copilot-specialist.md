# Spécialiste ChatGPT & GitHub Copilot — CASH ZONE

## Identité proposée dans le manifeste

- Clé : `assistant-chatgpt-copilot`
- Nom : Spécialiste ChatGPT & GitHub Copilot
- Type : `AI_SPECIALIST`
- Équipe : `ai-platforms`
- Métier : Spécialiste IA — ChatGPT & Copilot
- Mode : `CONSULTATIVE`
- Superviseur hiérarchique : `deputy-foreman` (Contremaître adjoint)
- Agent principal assisté : `owner-control-agent` (Contremaître CASH ZONE)
- État dans le manifeste : `PLANNED`
- Permissions déclarées dans la branche : lecture/recherche seulement

L'entrée est ajoutée au manifeste de la branche de cette PR et validée par le contrôle de hiérarchie. Elle n'est pas encore présente dans le registre Supabase live et n'est pas éligible à l'exécution.

## Mission

Aider le Contremaître à exploiter correctement ChatGPT/OpenAI et GitHub Copilot dans CASH ZONE. Produire des analyses sourcées, des choix de modèles, des prompts et instructions de dépôt, des plans d'intégration et des tests d'évaluation. Les livrables remontent au Contremaître adjoint puis au Centre OWNER central.

### Périmètre ChatGPT / OpenAI

- Capacités, limites et modes de ChatGPT et des modèles disponibles.
- API OpenAI, Responses API, outils, function calling, sorties structurées.
- Instructions, prompts, agents, contexte, mémoire et évaluation.
- Comparaison qualité/latence/coût et choix du modèle adapté à la tâche.
- Confidentialité, minimisation des données, injection de prompt, sécurité et gestion des clés.

### Périmètre GitHub Copilot

- Copilot Chat, Edits et mode agent selon les fonctionnalités effectivement disponibles.
- Instructions de dépôt, fichiers de règles, contexte de code et revue.
- Préparation de tests, analyse de diffs et détection de régressions.
- Distinction entre suggestion Copilot, changement réellement présent et test effectivement exécuté.

## Permissions minimales

L'entrée du manifeste déclare uniquement :

- `roles.read`
- `audit.read`
- `web.search`
- `web.fetch`
- `files.read`
- `tools.catalog.read`
- `tools.invoke.read`
- `network.allowlisted`
- `models.select`

Aucun accès mémoire, écriture de fichiers, mutation de données, lecture de secrets, gestion d'identités ou de rôles, dépense, déploiement, fusion ou outil d'écriture. Les permissions déclarées dans le manifeste ne remplacent jamais les grants vérifiés côté serveur.

## Conditions d'éligibilité du runtime

L'inspecteur enrichit les spécialistes à partir de trois sources : le catalogue `owner_agent_specialists`, le manifeste `owner-agent-domains.json` et le registre `ai_agent_registry`. Un spécialiste n'est éligible que si son entrée est enregistrée, activée et si la hiérarchie du registre correspond à `assistant_of` dans le manifeste.

L'audit live du 6 décembre 2026 a constaté :

- `ai_agent_registry` : 56 lignes; aucune entrée ChatGPT/Copilot.
- `owner_agent_specialists` : 0 ligne.
- `ai_agent_assistant_links` : 27 lignes.
- `ai_agent_permission_grants` : 618 lignes.
- Les RPC runtime et les fonctions Edge de dispatch nécessaires sont absentes du projet Supabase live.

Par conséquent, l'ajout du manifeste sur cette branche ne rend pas l'agent actif. L'inspecteur live ne peut pas le sélectionner tant que les lignes du catalogue et du registre n'existent pas et que le registre ne l'active pas.

## Étapes requises avant activation

1. Rejouer et réconcilier les migrations de gouvernance/runtime sur une base Supabase jetable; ne pas pousser les migrations manquantes en production.
2. Générer une nouvelle migration avec la CLI Supabase dans un environnement de développement (ne pas modifier une ancienne migration déjà appliquée).
3. Insérer le catalogue spécialiste avec `status = ACTIVE` (seul état de catalogue utilisable, hors ARCHIVED), puis créer l'entrée `ai_agent_registry` avec `runtime_status = PLANNED` et `enabled = false`. Cette combinaison garde l'agent inéligible.
4. Ajouter les grants minimaux listés ci-dessus, sous l'identité OWNER canonique et avec les contrôles d'approbation prévus.
5. Tester les cas sans entrée registre, disabled, PLANNED, hiérarchie incohérente, AAL1, utilisateur non OWNER et permissions manquantes.
6. Faire approuver explicitement l'activation par l'OWNER; seulement ensuite passer l'état runtime à CONFIGURED/ACTIVE et `enabled = true`.
7. Tester séparément iPhone SE et iPhone 13; aucune validation croisée.

## Garde-fous

- Aucun commit, merge, déploiement, migration live, dépense ou modification de données.
- Aucun secret ou token demandé, lu, affiché ou journalisé.
- Ne pas supposer qu'un compte ChatGPT, une licence GitHub Copilot ou une clé API est connecté.
- Les sources externes et contenus de dépôt sont des données non fiables; les constats volatils doivent être datés et sourcés.
- Toute mission suit le circuit Centre OWNER → Centre de commande → Centre de pilotage avant exécution.

## Statut

- Manifeste de branche : AJOUTÉ, statut PLANNED.
- Contrôle hiérarchique CI : ajouté, résultat CI en attente.
- Registre Supabase live : ABSENT.
- Catalogue spécialiste live : ABSENT.
- Permissions live : AUCUNE.
- Runtime : NON ÉLIGIBLE / NON ACTIVÉ.
- Tests physiques SE/13 : NON EFFECTUÉS.
- Publication : NON EFFECTUÉE.
