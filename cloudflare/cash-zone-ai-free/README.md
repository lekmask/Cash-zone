# CASH ZONE — Cloudflare AI gratuit

Ce Worker est un adaptateur isolé pour l'agent OWNER. Il n'appelle aucun fournisseur IA payant et ne contient aucune clé secrète.

## Sécurité

- Seul le compte OWNER authentifié avec AAL2 peut appeler `POST /v1/responses`.
- Le Worker vérifie la session auprès de Supabase puis appelle le RPC `is_owner_aal2()` avec le JWT de l'utilisateur.
- Il ne possède pas de clé service-role Supabase.
- Les origines navigateur sont limitées à GitHub Pages et au Worker web existant. Les appels serveur-à-serveur sans en-tête Origin restent possibles, mais exigent le JWT OWNER AAL2.
- Les requêtes et réponses ne sont pas journalisées.
- Aucun repli vers OpenAI, Gemini ou un fournisseur facturé : si le quota gratuit est épuisé, la réponse est HTTP 503.

## Modèle

Modèle par défaut : `@cf/zai-org/glm-4.7-flash`. Cloudflare indique que ce modèle est disponible sur Workers Free. L'allocation Workers AI gratuite est de 10 000 Neurons par jour. Le quota se réinitialise à 00:00 UTC. Au-delà, les requêtes échouent sur Workers Free ; sur un compte Workers Paid, l'utilisation au-delà du quota peut être facturée.

## Configuration

Bindings requis lors du déploiement :

- `AI` de type Workers AI.
- `SUPABASE_URL` (variable publique) : `https://gsybqmxspsuvtypmhtwr.supabase.co`.
- `SUPABASE_PUBLISHABLE_KEY` (clé publique publishable déjà utilisée par le frontend).

Aucun secret fournisseur n'est requis. Ne jamais ajouter une clé service-role, une clé OpenAI ou un jeton personnel dans ce Worker.

## Déploiement bloqué par contrôle de coût

Le statut d'abonnement et les politiques de dépenses Cloudflare n'ont pas pu être lus avec les autorisations actuellement accordées à la connexion. **Ne pas déployer ni appeler l'inférence en production tant que le compte Workers Free et l'absence de facturation au-delà du quota gratuit ne sont pas confirmés.** L'accès Billing Read est requis pour cette vérification.

Le Worker web existant `cash-zone` sert des assets statiques et n'a actuellement aucun binding IA. Il ne doit pas être modifié pour héberger cet adaptateur.

## Tests

Depuis la racine du dépôt :

```bash
node --test cloudflare/cash-zone-ai-free/index.test.mjs
```

Le déploiement et le raccordement des Edge Functions Supabase sont des étapes séparées. Ne pas activer les appels tant que les tests AAL2, quota et absence de repli payant ne sont pas validés.
