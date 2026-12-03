# Contrat de sortie réseau — agent éclaireur CASH ZONE

Statut : exigence de sécurité pour la branche de correction. Aucun proxy n'est présumé déployé.

## Règle de sécurité

Le worker de recherche ne doit jamais appeler directement une URL fournie par une idée OWNER. Il appelle uniquement l'URL de proxy HTTPS configurée dans `RESEARCH_EGRESS_PROXY_URL`, avec le secret `RESEARCH_EGRESS_PROXY_TOKEN`. Si l'une de ces variables manque ou si l'URL n'est pas HTTPS et valide, le worker échoue en mode fermé avant de prendre une tâche.

## Requête worker → proxy

Méthode : `POST`, redirections désactivées.

En-têtes :
- `Authorization: Bearer <RESEARCH_EGRESS_PROXY_TOKEN>`
- `Content-Type: application/json`
- `Accept: text/html, text/plain;q=0.9`

Corps :
```json
{
  "target_url": "https://domaine-approuve.example/page",
  "max_response_bytes": 256000,
  "follow_redirects": false
}
```

Le proxy répond avec le corps brut limité et les en-têtes :
- `x-cz-upstream-status` : statut HTTP de la source distante ;
- `x-cz-upstream-content-type` : type MIME de la source distante.

Le proxy doit renvoyer un statut HTTP 2xx à l'appelant uniquement si la transaction proxy a été traitée correctement. Les erreurs proxy doivent utiliser un statut non-2xx. Les redirections du proxy ou de la source sont refusées.

## Obligations non négociables du proxy

1. Parser et normaliser l'URL cible ; accepter uniquement HTTPS, port 443, sans identifiants.
2. Appliquer une allowlist stricte de domaines fournie par le worker et/ou configurée côté proxy ; ne jamais accepter une destination arbitraire.
3. Résoudre tous les enregistrements A et AAAA et rejeter toute adresse non publique, privée, loopback, link-local, multicast, réservée, documentation, benchmark, IPv4-mapped IPv6 ou metadata.
4. Épingler l'adresse IP publique validée pour la connexion réelle, tout en conservant le hostname validé pour SNI et la vérification TLS. Une résolution DNS suivie d'un fetch normal sur le hostname est insuffisante contre le DNS rebinding.
5. Désactiver les redirections HTTP. Ne jamais suivre une redirection, même vers un autre domaine approuvé.
6. Imposer un timeout strict, une limite de taille réellement appliquée au flux, un nombre de requêtes et un débit maximum.
7. N'accepter que `text/html` et `text/plain`; rejeter les archives, images, exécutables et types inconnus.
8. Ne pas transmettre de cookies, d'identifiants, d'en-têtes utilisateur ou d'accès aux réseaux internes.
9. Authentifier le worker par secret rotatable, limiter l'origine réseau si possible et journaliser les décisions sans stocker le secret.
10. Ne pas utiliser un service facturé sans approbation OWNER explicite ; budget nul par défaut.

## État de livraison

- Le worker de cette branche n'effectue plus de fetch direct de la source.
- L'absence du proxy et de son secret provoque un refus 503 avant la prise de tâche.
- Le proxy lui-même reste à construire/déployer et à tester indépendamment. Tant qu'il ne satisfait pas tous les points ci-dessus, le worker doit rester désactivé.
- Aucun secret n'est ajouté au dépôt ; les deux valeurs sont des secrets serveur uniquement.
