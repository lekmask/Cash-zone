# CASH ZONE — Mainline consolidation and backend readiness

Date de vérification : 5 décembre 2026

## Fusion des changements validés

Les PR suivantes sont intégrées à `main` :

- #298 — migration OWNER research worker et assertions pgTAP.
- #301 — publication GitHub Pages réservée à un déclenchement manuel.
- #307 — runtime OWNER consultatif, commande AAL2, journal de tâches et source du gateway Cloudflare.
- #308 — protection de conversion FREE vers POKER lorsque le portefeuille destination manque.
- #310 — ergonomie OWNER/centre IA et navigation mobile.
- #313 — groupes de concurrence Pages isolés par PR.
- #315 — réconciliation OWNER des six rôles manquants, avec fonction scoped et tests pgTAP non vacuums.

La qualité CI, les builds et les rejeux complets Supabase locaux correspondants ont réussi. Les workflows Pages de PR ont construit et téléversé les artefacts, mais l'étape `Publish to GitHub Pages` a été ignorée. La publication automatique sur push reste désactivée.

## État Supabase de production — lecture seule

- Projet : `gsybqmxspsuvtypmhtwr` — `ACTIVE_HEALTHY`, région `eu-west-3`.
- Historique distant : 59 migrations, dernière version `20261205165504`.
- Le workflow local de rejeu complet rapporte 10 migrations locales en attente ; la liste exacte figure dans `supabase/migrations/remote-history.json`.
- Aucune de ces dix migrations n'a été appliquée à la production.
- Aucune fonction `owner-agent-runtime`, `owner-agent-command` ou `owner-device-command` n'est déployée.
- Le Worker Cloudflare `cash-zone-owner-gateway` n'est pas déployé.

## Garde-fous et limites

- Le runtime OWNER livré est consultatif : les adaptateurs GitHub sont en lecture seule et les agents non `ACTIVE` restent bloqués.
- La réconciliation des six rôles crée des profils `CONFIGURED` et `CONSULTATIVE` uniquement ; elle ne les active pas.
- Les secrets ne sont ni lus ni modifiés par ces PR.
- Aucun solde, portefeuille, compte, rôle, transaction, retrait ou lien Telegram réel n'a été modifié.
- Aucun déploiement, migration distante ou activation de scheduler n'a été effectué.

## Ordre de release futur

1. Revoir individuellement les dix migrations et confirmer leurs dépendances sur une copie de production.
2. Sauvegarder et vérifier la restauration avant toute migration réelle.
3. Déployer d'abord les fonctions Edge nécessaires, puis le Worker Cloudflare seulement après validation des origines, HMAC et secrets.
4. Effectuer une recette OWNER AAL2 et une recette Telegram iOS/Android.
5. Obtenir une autorisation OWNER explicite avant migration ou publication de production.
