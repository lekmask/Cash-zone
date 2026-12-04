# CASH ZONE — Routeur IA zéro coût

## But et limites

Le routeur commun des Edge Functions n'autorise que des fournisseurs explicitement sélectionnés côté serveur. Il ne contient aucun fallback automatique, ne lit jamais une clé OpenAI et ne choisit jamais un endpoint depuis une entrée utilisateur.

Fournisseurs implémentés :
- Groq : modèles autorisés par liste blanche : openai/gpt-oss-120b, openai/gpt-oss-20b, llama-3.3-70b-versatile.
- OpenRouter : l'identifiant du modèle doit obligatoirement se terminer par :free.

Le routage est déterministe : un seul fournisseur par requête. Erreur réseau, quota 429, modèle refusé ou réponse invalide = arrêt immédiat. Aucun retry vers un autre fournisseur, aucun appel OpenAI, aucune facturation de secours.

## Configuration serveur

Configurer uniquement dans Supabase Edge Functions > Secrets :
- AI_PROVIDER = groq ou openrouter
- AI_API_KEY = clé privée du fournisseur choisi
- AI_MODEL = modèle autorisé ci-dessus (Groq) ou modèle OpenRouter suffixé :free. Pour Groq, AI_ZERO_SPEND_CONFIRMED=true est également requis après vérification que le compte n'engage aucun coût.

Ne jamais placer ces valeurs dans Vite, React, GitHub Pages, Telegram, une variable VITE_ ou le dépôt Git. Ne jamais coller les clés dans une conversation.

Aucune valeur par défaut n'active un fournisseur. Tant que ces trois secrets ne sont pas configurés, les fonctions qui utilisent le routeur doivent répondre indisponible sans appeler un fournisseur.

## Quotas et confidentialité

- Les quotas de compte existants de CASH ZONE restent actifs ; ils ne sont pas remplacés par les quotas fournisseurs.
- Les limites gratuites des fournisseurs peuvent changer et ne garantissent ni disponibilité, ni confidentialité, ni usage commercial autorisé. Vérifier leurs conditions avant l'activation en production.
- Ne pas transmettre de mot de passe, jeton, identifiant Telegram, adresse e-mail, données personnelles, données KYC, portefeuille, solde, transaction ou données de paiement.
- Le routeur ne journalise ni prompt, ni clé, ni réponse. Il limite les sorties à 1 200 tokens.
- Pas de boucle d'agents ni de parallélisme automatique dans le routeur.

## Cloudflare Workers AI et Ollama

L'adaptateur Cloudflare déjà présent est séparé et actuellement réservé à OWNER AAL2 ; il n'est pas activé par ce routeur. Il ne doit pas être utilisé pour les comptes ordinaires tant qu'une voie authentifiée distincte n'a pas été conçue et testée. Ollama reste une option locale nécessitant une machine allumée et entretenue ; ce n'est pas un service hébergé sans coût total.

## Validation

Exécuter : node --test supabase/functions/_shared/ai-provider.test.mjs

Les tests vérifient l'absence de configuration, le blocage des modèles payants/non autorisés, le choix d'un endpoint fixe et l'absence de fallback après quota épuisé.

## État de déploiement

Cette modification de code n'ajoute ni secret, ni migration SQL, ni déploiement Edge Function. Elle ne modifie aucun portefeuille, solde ou transaction. Après fusion, les secrets serveur doivent être configurés séparément et chaque fonction migrée doit être testée avant déploiement.
