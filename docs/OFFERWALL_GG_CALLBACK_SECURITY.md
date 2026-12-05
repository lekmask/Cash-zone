# Offerwall.GG — contrat callback et garde-fous CASH ZONE
- HMAC-SHA256 documenté : exactement `userId:transactionId:currencyAmount`.
- Le champ `test` est hors signature. Ne pas l'ajouter au digest.
- Comparer le HMAC en temps constant avant tout crédit.
- `test=1` répond `OK` sans appeler `apply_offerwall_gg_reward`.
- Seul `test=0` peut poursuivre ; toute autre valeur est rejetée.
- Limite : la valeur `test` n'est pas authentifiée cryptographiquement par le HMAC. Avant activation en production, demander un endpoint test distinct ou une garantie anti-rejeu au fournisseur. Ne pas prétendre que le champ est signé.
Références : https://offerwall.gg/developers/postbacks ; https://offerwall.gg/developers/quickstart
