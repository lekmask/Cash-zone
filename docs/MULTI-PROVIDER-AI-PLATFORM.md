# CASH ZONE — plateforme multi-fournisseurs IA

Date : 3 décembre 2026  
Branche : `feature/multi-provider-ai-runtime-2026-12-03`

## Objectif

CASH ZONE utilise un registre unique côté serveur pour accéder à plusieurs fournisseurs IA. L'application et les agents n'appellent jamais directement un fournisseur et ne reçoivent jamais ses clés. Le routeur sélectionne un fournisseur configuré, applique le mode sans paiement par défaut, gère les erreurs et peut basculer vers un autre fournisseur éligible.

## Fournisseurs pris en charge par le registre

| Fournisseur | API / protocole | Configuration serveur |
|---|---|---|
| OpenAI | Responses API | `OPENAI_API_KEY`, `OPENAI_MODEL` |
| OpenRouter | Chat Completions compatible OpenAI | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` |
| Groq | Chat Completions compatible OpenAI | `GROQ_API_KEY`, `GROQ_MODEL` |
| Cerebras | Chat Completions compatible OpenAI | `CEREBRAS_API_KEY`, `CEREBRAS_MODEL` |
| Google Gemini | Gemini GenerateContent | `GEMINI_API_KEY`, `GEMINI_MODEL` |
| Anthropic Claude | Messages API | `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` |
| Mistral | Chat Completions compatible OpenAI | `MISTRAL_API_KEY`, `MISTRAL_MODEL` |
| DeepSeek | Chat Completions compatible OpenAI | `DEEPSEEK_API_KEY`, `DEEPSEEK_MODEL` |
| Together AI | Chat Completions compatible OpenAI | `TOGETHER_API_KEY`, `TOGETHER_MODEL` |
| Cloudflare Workers AI | API Workers AI | `CLOUDFLARE_AI_TOKEN`, `CLOUDFLARE_AI_MODEL`, `CLOUDFLARE_ACCOUNT_ID` |

Le catalogue est extensible en ajoutant un adaptateur serveur explicite. La liste ne signifie pas que tous les modèles du monde sont disponibles automatiquement : chaque fournisseur exige un compte, une clé valide, un identifiant de modèle et l'acceptation de ses conditions.

## Mode sans paiement par défaut

- `AI_ALLOW_PAID_PROVIDERS` est absent ou différent de `true` par défaut : les fournisseurs/modèles classés payants ou variables restent bloqués.
- Le routage automatique accepte les quotas gratuits éligibles de Groq, Cerebras et Gemini.
- OpenRouter n'est éligible au mode sans paiement que si `OPENROUTER_MODEL` se termine par `:free`.
- Les quotas gratuits sont limités, soumis à disponibilité, géographie, politique anti-abus et évolution des conditions. Une clé rattachée à un compte facturé peut comporter un risque de facturation selon les conditions du fournisseur ; vérifier le tableau de bord de facturation avant utilisation.
- Pour autoriser un fournisseur susceptible d'être facturé, l'OWNER doit explicitement définir `AI_ALLOW_PAID_PROVIDERS=true) via le gestionnaire sécurisé de secrets. Cette bascule n'est pas activée par défaut.

Ordre facultatif : `AI_PROVIDER_ORDER`, liste séparée par virgules (ex. `groq,cerebras,gemini,openrouter`). L'ordre ne contourne jamais le verrou anti-paiement.

## Architecture et sécurité

1. `ai-gateway` est réservé au compte OWNER et exige AAL2.
2. `private-chat` et `owner-control-agent` utilisent le même registre serveur.
3. Les clés API ne sont jamais intégrées au bundle React, au dépôt, aux logs ou aux prompts.
4. Les endpoints fournisseurs sont codés en liste blanche ; aucun endpoint arbitraire fourni par le navigateur (protection SSRF).
5. Les requêtes sont bornées en taille, longueur de conversation, tokens de sortie et délai.
6. Le quota existant `consume_private_chat_quota` protège le laboratoire de test.
7. Le pool d'appels du coordinateur OWNER est limité à trois appels modèle simultanés par exécution. La file de tâches de fond garde sa limite SQL existante de deux tâches PROCESSING par OWNER.
8. Les agents restent consultatifs ; les actions de production, financières, de sécurité ou irréversibles restent soumises à approbation humaine.
9. Les mémoires persistantes restent centralisées sur Blomp via Memory Cloud ; les comptes, autorisations et index restent gérés par Supabase.

## Mise en service

1. Déployer la fonction `ai-gateway` et les fonctions modifiées après revue des tests.
2. Dans Supabase → Edge Function Secrets, ajouter les variables des fournisseurs choisis. Ne jamais coller les valeurs dans GitHub ou le chat.
3. Pour commencer sans paiement, configurer au moins un fournisseur avec un quota gratuit et un modèle compatible (Groq, Cerebras ou Gemini ; OpenRouter uniquement avec un modèle `:free`).
4. Laisser `AI_ALLOW_PAID_PROVIDERS` absent ou à `false`.
5. Ouvrir le centre OWNER → Catalogue IA, actualiser le catalogue, puis tester le moteur.
6. Vérifier les quotas, la politique de facturation et les logs de chaque fournisseur avant de lancer de gros traitements.

## Limites explicites

- Aucun accès illimité ou gratuit à des modèles payants n'est créé par ce logiciel.
- Le routeur n'obtient pas de crédits gratuits et ne contourne pas les limites des fournisseurs.
- Ollama / LM Studio ne sont pas encore reliés au cloud : ils nécessitent un bridge local sécurisé ou un serveur privé accessible. Un navigateur iPhone ne peut pas appeler arbitrairement un serveur local derrière un réseau NAT.
- Le catalogue couvre des fournisseurs majeurs et des API compatibles ; il n'est pas une promesse d'intégration automatique de toutes les IA existantes.
- Les agents ne deviennent pas omniscients : leur qualité dépend du modèle réellement connecté, des données autorisées, des outils, des quotas et de la validation des résultats.

## Tests attendus avant production

- Vérifier le build React/Vite et le typage Deno de toutes les fonctions.
- Vérifier refus sans session, refus non-OWNER, refus sans AAL2 et refus sans quota.
- Vérifier que les modèles payants restent bloqués sans `AI_ALLOW_PAID_PROVIDERS=true`.
- Vérifier le routage gratuit, le fallback après 429/5xx, les réponses vides et les timeouts.
- Vérifier qu'aucune valeur de secret n'apparaît dans les réponses, logs ou bundle frontend.
- Ne pas déployer sur production tant que les tests, la configuration des secrets et la revue OWNER ne sont pas terminés.
