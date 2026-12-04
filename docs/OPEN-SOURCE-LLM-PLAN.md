# CASH ZONE — Plan d’intégration d’un LLM open source

Date : 2026-12-04

## Décision

Le dépôt possède déjà un routeur IA serveur partagé qui sait appeler Ollama via une URL HTTPS exacte protégée par Cloudflare Access. Cette documentation fixe le chemin d’intégration d’un modèle local sans modifier les Edge Functions, les secrets de production ou les données Supabase.

- **Modèle de départ à tester :** Qwen3 8B Instruct via Ollama. Choisir le tag exact disponible au moment de l’installation et vérifier sa licence sur la fiche officielle du modèle.
- **Pourquoi :** poids ouverts, licence annoncée Apache 2.0 pour les modèles Qwen3 concernés, prise en charge multilingue et exécution locale. Cela ne signifie pas que chaque checkpoint satisfait la définition stricte OSI de l’IA open source (transparence complète des données d’entraînement).
- **Alternative légère :** Qwen3 4B si la machine est limitée ; tester la qualité du français et l’usage d’outils avant toute mise en production.
- **Alternative de recherche strictement ouverte :** Ai2 OLMo 3, à évaluer séparément ; le checkpoint 7B Instruct publié est documenté principalement en anglais, donc ne pas le sélectionner sans tests français.

## Prérequis matériels

Ollama doit tourner sur une machine personnelle ou un serveur qui reste allumé et connecté. Un iPhone seul n’est pas un hôte adapté pour servir simultanément tous les utilisateurs Telegram.

Repères prudents (à confirmer selon quantification et contexte) :
- 4B quantifié : commencer avec 8 Go de RAM disponibles ; vitesse variable sur CPU.
- 8B quantifié : viser 16 Go de RAM disponibles ; GPU compatible recommandé pour une bonne latence.
- Au-delà : dimensionner selon le modèle, le contexte et le nombre d’utilisateurs simultanés.

Ces chiffres sont des repères de démarrage, pas des garanties de performance. Un usage multi-utilisateur exige des tests de charge et des limites de concurrence.

## Installation locale de test

Sur un ordinateur compatible, installer Ollama depuis https://ollama.com/download, puis exécuter :

```bash
ollama pull qwen3:8b
ollama run qwen3:8b
```

Tester en français avec des questions non sensibles. Vérifier la qualité, la latence, la mémoire consommée et la licence du tag téléchargé. Pour une machine plus limitée, tester un tag Qwen3 4B proposé par le catalogue Ollama.

Le serveur Ollama écoute normalement sur le port 11434. **Ne pas publier ce port sur Internet.** Pour un test local uniquement, limiter l’écoute à localhost et ne pas créer de règle de pare-feu entrante.

## Architecture de production visée

Telegram Mini App → Supabase Auth/RLS → Edge Function CASH ZONE → routeur IA partagé → tunnel HTTPS Cloudflare Access → Ollama privé → Qwen3.

Le routeur existant attend les secrets serveur suivants dans Supabase Edge Functions :
- `AI_PROVIDER=ollama`
- `AI_MODEL=qwen3:8b`
- `OLLAMA_MODEL=qwen3:8b`
- `OLLAMA_BASE_URL=https://<hôte exact du tunnel>`
- `OLLAMA_ALLOWED_HOST=<même nom d’hôte, sans schéma ni chemin>`
- `OLLAMA_CF_ACCESS_CLIENT_ID`
- `OLLAMA_CF_ACCESS_CLIENT_SECRET`

Les valeurs entre chevrons sont des emplacements à remplacer. Ne jamais mettre ces secrets dans Vite/React, GitHub, Telegram, une variable `VITE_*`, ni dans une conversation.

Le tunnel doit exiger les service tokens Cloudflare Access. Le routeur vérifie HTTPS, l’égalité exacte de l’hôte et la présence des deux jetons. Ne pas exposer Ollama directement ni accepter un endpoint choisi par le navigateur.

## Sécurité CASH ZONE

- Garder Supabase comme source d’autorité pour l’identité et les autorisations.
- Conserver AAL2 pour les opérations OWNER ; ne jamais demander au modèle de décider s’il est OWNER.
- Le modèle peut proposer une réponse ou une intention d’outil, mais un code serveur déterministe valide chaque action.
- Interdire au modèle tout accès direct aux tables financières, soldes, portefeuilles, transactions, retraits, KYC et paiements.
- Ne pas transmettre de données personnelles, secrets, données bancaires ou KYC au modèle.
- Appliquer quotas par utilisateur, limite de taille, timeout, concurrence limitée et journalisation sans prompts/secrets.
- Si Ollama, le tunnel ou le quota est indisponible : réponse indisponible, sans fournisseur de secours payant.
- Aucun déploiement automatique, aucune activation de secret et aucune modification de données financières dans cette étape.

## Tests obligatoires avant activation

1. Vérifier l’authentification Supabase et le niveau AAL2 pour les routes OWNER.
2. Tester les réponses en français, les sorties vides, les caractères spéciaux et les prompts malveillants.
3. Vérifier qu’un hôte différent, HTTP, localhost ou IP privée est refusé.
4. Vérifier que l’absence d’un des deux jetons Cloudflare Access bloque l’appel.
5. Simuler indisponibilité, timeout, HTTP 429 et réponse malformée : aucun fallback payant.
6. Tester la charge et la concurrence sur la machine cible.
7. Vérifier les logs : aucune clé, aucun prompt privé et aucune donnée personnelle.
8. Confirmer le coût d’hébergement : logiciel et poids peuvent être gratuits, mais matériel, électricité, Internet et maintenance ne le sont pas.

## Références officielles

- Qwen3 : https://github.com/QwenLM/Qwen3
- Ollama : https://ollama.com/download
- API Ollama : https://github.com/ollama/ollama/blob/main/docs/api.md
- Définition OSI de l’IA open source : https://opensource.org/ai/open-source-ai-definition
- Ai2 OLMo : https://allenai.org/olmo

## État

Cette PR ajoute uniquement une documentation d’architecture et de déploiement. Elle ne modifie aucun code d’exécution, secret, configuration Cloudflare, fonction Supabase, portefeuille, solde ou transaction. Elle ne déploie pas de modèle.
