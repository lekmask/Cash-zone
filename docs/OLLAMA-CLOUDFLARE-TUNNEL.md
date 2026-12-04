# CASH ZONE — Ollama local via Cloudflare Access

## Objectif

Utiliser un modèle Ollama installé sur une machine contrôlée, sans envoyer les prompts à un fournisseur d'inférence tiers. La machine doit rester allumée et connectée. Le coût d'inférence marginal est local, mais le matériel, l'électricité, la connexion et la maintenance ont un coût.

## Pré-requis

- Un ordinateur ou serveur privé, pas un iPhone utilisé comme hôte permanent.
- Ollama installé et un modèle téléchargé localement.
- Un domaine Cloudflare et un tunnel Cloudflare configuré.
- Une application Cloudflare Access protégeant le nom d'hôte Ollama.
- Un service token Cloudflare Access distinct pour l'Edge Function.

## Sécurité obligatoire

- Ne jamais publier directement le port TCP 11434.
- Ollama reste lié à `127.0.0.1:11434` sur la machine.
- Le tunnel ne doit exposer que l'origine locale Ollama derrière Cloudflare Access.
- L'accès externe doit exiger le service token ; ne pas créer de règle Access « Everyone ».
- Le routeur Edge Function exige HTTPS, un nom d'hôte exact dans `OLLAMA_ALLOWED_HOST`, et les deux secrets de service token.
- Les prompts sont expurgés des e-mails, numéros de téléphone français, IBAN, numéros longs et secrets courants avant envoi.
- N'envoyer aucune donnée KYC, financière, portefeuille ou transaction à ce serveur tant que le périmètre et les journaux de la machine n'ont pas été audités.

## Configuration Supabase Edge Function

Configurer directement dans le coffre de secrets serveur :

- `AI_PROVIDER=ollama`
- `AI_MODEL=ollama-local` (valeur technique non utilisée pour sélectionner le modèle local)
- `OLLAMA_MODEL` = nom exact du modèle installé
- `OLLAMA_BASE_URL` = URL HTTPS publique du hostname Cloudflare Access
- `OLLAMA_ALLOWED_HOST` = nom d'hôte exact, sans protocole ni chemin
- `OLLAMA_CF_ACCESS_CLIENT_ID`
- `OLLAMA_CF_ACCESS_CLIENT_SECRET`

Ne jamais coller les secrets dans GitHub, le frontend ou cette conversation. Aucun secret n'est préconfiguré dans le dépôt.

## Disponibilité

Si l'ordinateur s'éteint, perd Internet ou si le tunnel est indisponible, l'appel échoue sans bascule vers OpenAI, Groq ou OpenRouter. Le routeur ne lance aucun fournisseur de secours.

## Références officielles

- Ollama écoute par défaut sur 127.0.0.1:11434 et documente les tunnels Cloudflare : https://github.com/ollama/ollama/blob/main/docs/faq.mdx
- Cloudflare Access : https://developers.cloudflare.com/cloudflare-one/applications/configure-apps/
