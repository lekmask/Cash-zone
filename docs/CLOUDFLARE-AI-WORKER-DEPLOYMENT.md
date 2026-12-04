# CASH ZONE — Déploiement du Worker IA Cloudflare dédié

## Worker isolé

Le fichier `cloudflare/cash-zone-ai-free/wrangler.toml` déclare le Worker `cash-zone-ai-free` avec le binding Workers AI `AI`. Il ne réutilise ni ne remplace le Worker statique existant `cash-zone`.

## Conditions bloquantes avant déploiement

1. Vérifier dans Cloudflare Dashboard que le compte utilise Workers Free.
2. Vérifier que les dépenses et moyens de paiement ne permettent pas une facturation accidentelle ; l'API actuellement connectée ne dispose pas de Billing Read et ne peut pas confirmer ces éléments.
3. Vérifier que le modèle `@cf/zai-org/glm-4.7-flash` est toujours disponible sur le plan gratuit.
4. Confirmer les conditions d'utilisation commerciale du modèle et du service.
5. Conserver l'allocation journalière gratuite comme plafond dur ; ne jamais basculer vers un plan payant pour contourner un quota.

Workers AI annonce 10 000 Neurons par jour gratuits. Le tarif publié indique 0,011 USD par 1 000 Neurons au-delà de cette allocation sur Workers Paid ; le plan Free échoue au dépassement, alors qu'un plan Paid peut facturer. Cette distinction rend indispensable la vérification du plan du compte avant tout déploiement.

## Déploiement manuel, uniquement après les contrôles

Depuis ce dossier, avec Wrangler authentifié sur le bon compte :

```sh
npx wrangler deploy
```

Configurer les variables/secrets côté Worker, jamais dans le dépôt :

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED=true` uniquement après validation du plan Free.

Le Worker possède une barrière logicielle : sans cette dernière valeur, il répond 503 avant toute inférence. Cette variable n'est pas une preuve du plan Cloudflare ; elle représente une attestation opérateur après vérification dans le tableau de bord.

## Raccordement à Supabase

Après déploiement et tests de l'URL Worker :

- `AI_PROVIDER=cloudflare`
- `AI_CLOUDFLARE_URL=https://cash-zone-ai-free.<sous-domaine>.workers.dev`
- `AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED=true` dans les secrets Edge Functions, seulement après la même vérification.

Le routeur transmet le JWT de la session ; le Worker valide la session Supabase et la RPC `is_owner_aal2()`. Le chat privé OWNER exige également AAL2. Les utilisateurs ordinaires ne peuvent pas utiliser ce Worker.

## État actuel

Le code et les tests sont prêts dans la branche de travail. Aucun déploiement n'a été exécuté, aucun secret Cloudflare n'a été modifié et le plan de facturation reste non vérifié. Ne pas exécuter `wrangler deploy` avant la levée de ces conditions.
