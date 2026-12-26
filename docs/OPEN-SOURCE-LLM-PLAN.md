# CASH ZONE — IA open-weight hébergée sans machine personnelle

Date : 2026-12-04

## Décision pour l'environnement actuel

Aucun ordinateur ou serveur personnel n'est disponible. Le chemin local Ollama n'est donc pas adapté pour le moment.

La voie préparée est **Qwen3.8-27B hébergé par Cloudflare Workers AI**, appelé depuis le Worker dédié CASH ZONE. Les poids Qwen3.8-27B sont publiés sous licence Apache-2.0. Cloudflare fournit l'infrastructure d'inférence : le modèle est open-weight, mais l'environnement d'exécution n'est pas auto-hébergé ni entièrement open source.

- Modèle : `@cf/qwen/qwen3.8-27b`
- Carte officielle : https://huggingface.co/Qwen/Qwen3.8-27B
- Licence du checkpoint : Apache-2.0.
- Catalogue Workers AI : https://developers.cloudflare.com/workers-ai/models/
- Quota Workers AI Free annoncé : 10 000 Neurons par jour ; au-delà, le plan Workers Paid est requis et des frais par Neuron peuvent s'appliquer. Le quota n'est pas une garantie d'usage illimité.

## Conditions impératives avant activation

1. Confirmer dans le tableau de bord Cloudflare que le compte reste sur Workers Free et qu'aucune option payante n'est activée.
2. Confirmer les limites et la consommation du modèle précis. Les coûts en Neurons varient selon le modèle et la longueur des prompts/réponses.
3. Vérifier qu'au dépassement du quota sur Workers Free, les appels échouent sans possibilité de facturation. Ne jamais passer automatiquement au plan Paid.
4. Le secret `AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED=true` doit rester absent ou faux tant que ces vérifications ne sont pas faites.
5. Le Worker doit conserver la validation de session Supabase, la vérification `is_owner_aal2()`, la limitation des entrées/sorties, la redaction des données sensibles et l'absence de fallback payant.
6. Aucun secret Supabase ou Cloudflare ne doit apparaître dans le frontend, GitHub, Telegram ou les journaux.

## Architecture

Telegram Mini App → Supabase Auth/RLS → Edge Function CASH ZONE → routeur IA partagé → Worker Cloudflare dédié → Workers AI Qwen3.8-27B.

Le Worker dédié est distinct du Worker existant qui sert les fichiers statiques. Ne pas écraser ni modifier ce dernier.

Le routeur Supabase utilise :
- `AI_PROVIDER=cloudflare`
- `AI_CLOUDFLARE_URL=https://<origine exacte du Worker dédié>`
- `AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED=true` uniquement après validation du plan et du garde-fou de dépense.
- Le Worker doit lui aussi avoir `AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED=true` après validation.

Les deux secrets de confirmation sont des barrières de configuration, pas une preuve du statut de facturation Cloudflare. La vérification réelle du plan doit précéder leur activation.

## Sécurité CASH ZONE

- L'IA n'est jamais une autorité de sécurité ou de comptabilité.
- Conserver AAL2 pour les actions OWNER.
- Le modèle peut proposer du texte ou une intention, mais seul le backend détermine les autorisations et valide les opérations.
- Aucun accès direct du modèle aux soldes, portefeuilles, transactions, retraits, paiements ou données KYC.
- Ne pas transmettre de données personnelles, bancaires, secrets, jetons Telegram ou documents KYC.
- Appliquer quotas par utilisateur, limites de taille, timeouts, concurrence limitée et journaux sans prompts ni secrets.
- Si le quota, le Worker ou le modèle est indisponible : afficher « IA temporairement indisponible » et ne jamais appeler un fournisseur payant en secours.

## Autre possibilité non retenue pour la production

Hugging Face Spaces gratuits peuvent servir des démonstrations et certains espaces ZeroGPU, mais le mode gratuit s'endort et les ressources sont limitées. Google Colab gratuit est destiné aux notebooks interactifs, ses sessions expirent et l'hébergement d'un service web distant n'est pas l'usage autorisé. Aucun des deux ne doit être utilisé comme backend permanent de CASH ZONE.

## Test et déploiement

Avant toute mise en service :
- tester le Worker avec un compte OWNER AAL2 réel ;
- tester les erreurs 401/403/429/5xx, les dépassements de taille et les réponses malformées ;
- tester le quota et confirmer qu'il ne déclenche aucun paiement ;
- vérifier le fonctionnement français et la latence ;
- vérifier qu'aucune donnée financière ou sensible n'est transmise ;
- contrôler les journaux et la consommation Cloudflare.

## Portée de cette PR

Cette PR prépare le code et la documentation du modèle Qwen3.8-27B sur le Worker Cloudflare dédié. Elle ne déploie pas le Worker, n'ajoute aucun secret, ne modifie aucun paramètre de facturation et ne touche ni Supabase, ni les soldes, ni les portefeuilles, ni les transactions.

## Références officielles

- Modèle Qwen3.8-27B et licence Apache-2.0 : https://huggingface.co/Qwen/Qwen3.8-27B
- Catalogue Workers AI : https://developers.cloudflare.com/workers-ai/models/
- Tarification Workers AI : https://developers.cloudflare.com/workers-ai/platform/pricing/
- Quotas Workers AI : https://developers.cloudflare.com/workers-ai/platform/limits/
- Définition OSI de l'IA open source : https://opensource.org/ai/open-source-ai-definition
