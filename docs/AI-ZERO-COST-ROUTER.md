# CASH ZONE — Routeur IA zéro coût

## But et limites

Le routeur commun des Edge Functions n'autorise que des fournisseurs explicitement sélectionnés côté serveur. Il ne contient aucun fallback automatique, ne lit jamais une clé OpenAI et ne choisit jamais un endpoint depuis une entrée utilisateur.

Fournisseurs implémentés :
- Groq : modèles autorisés par liste blanche : openai/gpt-oss-120b, openai/gpt-oss-20b, llama-3.3-70b-versatile ; bloqué sans confirmation explicite de zéro dépense.
- OpenRouter : l'identifiant du modèle doit obligatoirement se terminer par :free.
- Cloudflare Workers AI : Worker séparé, session OWNER AAL2 obligatoire, URL workers.dev exacte et secret AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED=true obligatoire. Le modèle reste fixé dans le Worker.
- Ollama : exécution sur une machine contrôlée, via tunnel HTTPS Cloudflare Access avec service token ; pas de serveur public ni de port 11434 exposé directement.

Le routage est déterministe : un seul fournisseur par requête. Erreur réseau, quota 429, modèle refusé ou réponse invalide = arrêt immédiat. Aucun retry vers un autre fournisseur, aucun appel OpenAI, aucune facturation de secours.

## Configuration serveur

Configurer uniquement dans Supabase Edge Functions > Secrets :
- AI_PROVIDER = groq, openrouter, cloudflare ou ollama
- AI_API_KEY = clé privée Groq/OpenRouter seulement (inutile pour Cloudflare/Ollama)
- AI_MODEL = modèle autorisé Groq, modèle OpenRouter suffixé :free, libellé de configuration Cloudflare ou modèle Ollama.
- Groq : AI_ZERO_SPEND_CONFIRMED=true seulement après contrôle de la facturation Groq.
- Cloudflare : AI_CLOUDFLARE_URL = origine HTTPS exacte du Worker dédié ; AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED=true uniquement après vérification du plan Workers Free et des garde-fous de dépenses.
- Ollama : OLLAMA_BASE_URL, OLLAMA_ALLOWED_HOST, OLLAMA_MODEL, OLLAMA_CF_ACCESS_CLIENT_ID et OLLAMA_CF_ACCESS_CLIENT_SECRET.

Ne jamais placer ces valeurs dans Vite, React, GitHub Pages, Telegram, une variable VITE_ ou le dépôt Git. Ne jamais coller les clés dans une conversation.

Aucune valeur par défaut n'active un fournisseur. Tant que ces trois secrets ne sont pas configurés, les fonctions qui utilisent le routeur doivent répondre indisponible sans appeler un fournisseur.

## Quotas et confidentialité

- Les quotas de compte existants de CASH ZONE restent actifs ; ils ne sont pas remplacés par les quotas fournisseurs.
- Les limites gratuites des fournisseurs peuvent changer et ne garantissent ni disponibilité, ni confidentialité, ni usage commercial autorisé. Vérifier leurs conditions avant l'activation en production.
- Ne pas transmettre de mot de passe, jeton, identifiant Telegram, adresse e-mail, données personnelles, données KYC, portefeuille, solde, transaction ou données de paiement.
- Le routeur ne journalise ni prompt, ni clé, ni réponse. Il limite les sorties à 1 200 tokens.
- Pas de boucle d'agents ni de parallélisme automatique dans le routeur.

## Cloudflare Workers AI et Ollama

Le routeur peut maintenant appeler le Worker Cloudflare séparé avec le JWT de la session ; le Worker revalide lui-même le compte OWNER et AAL2 avant l'inférence. Le Worker possède son propre verrou AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED et son propre binding AI. Le fichier cloudflare/cash-zone-ai-free/wrangler.toml cible un nouveau Worker cash-zone-ai-free ; il ne remplace jamais le Worker statique cash-zone. Déploiement interdit tant que le compte et ses garde-fous de facturation ne sont pas vérifiés.

Ollama peut être appelé depuis les Edge Functions uniquement si une machine reste allumée et accessible derrière un tunnel HTTPS Cloudflare Access. Le routeur exige un hôte exact en liste blanche et les deux secrets de service Cloudflare Access. Ne jamais exposer directement le port Ollama 11434 à Internet. Un iPhone seul ne peut pas héberger ce service en continu ; le coût marginal de l'inférence peut être nul mais le matériel, l'électricité et la connexion ne le sont pas.

## Validation

Exécuter : node --test supabase/functions/_shared/ai-provider.test.mjs

Les tests vérifient l'absence de configuration, le blocage des modèles payants/non autorisés, les barrières de facturation Cloudflare, le transfert du JWT AAL2, l'hôte Ollama exact, l'authentification Cloudflare Access et l'absence de fallback après quota épuisé.

## État de déploiement

Cette modification de code n'ajoute ni secret, ni migration SQL, ni déploiement Edge Function. Elle ne modifie aucun portefeuille, solde ou transaction. Après fusion, les secrets serveur doivent être configurés séparément et chaque fonction migrée doit être testée avant déploiement.


## Cinq chantiers de finalisation

1. **Fournisseur IA** : le code supporte OpenRouter :free et Groq sous garde-fou. Aucun secret fournisseur n'est disponible dans le dépôt ; l'activation réelle reste bloquée tant que le propriétaire n'a pas saisi les valeurs directement dans le coffre Supabase.
2. **Cloudflare** : le Worker isolé dispose maintenant d'un verrou de dépense et d'un fichier Wrangler dédié. Le déploiement reste bloqué tant que l'accès Billing Read ne permet pas de confirmer Workers Free et l'absence de risque de facturation.
3. **Pronostics** : la fonction reste en échec fermé. Open-Meteo Free est exclu car son offre gratuite est réservée à l'usage non commercial. Météo-France Vigilance est enregistré comme candidat : son API nécessite un compte OAuth et annonce 60 requêtes/minute ; le tarif exact de l'accès API et les conditions commerciales doivent être vérifiés avant activation. Aucun fournisseur sportif gratuit commercial n'est validé.
4. **Ollama** : le routeur accepte une instance privée via Cloudflare Access. L'hôte doit être exact et HTTPS ; une machine toujours disponible est requise. L'intégration ne s'active pas automatiquement.
5. **Tests et déploiement** : CI teste les fournisseurs et les garde-fous. Aucun déploiement de Worker ou Edge Function n'est lancé depuis cette branche. Fusion et activation restent séparées du code et nécessitent une validation de production.
