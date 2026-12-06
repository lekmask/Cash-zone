# CASH ZONE — plan de correction atomique FREE → POKER

Date : 6 décembre 2026  
Statut : **proposition de revue uniquement — non exécutable**  
Cible : branche documentaire `docs/blomp-core-architecture-hardening-2026-12-06`

## Constat vérifié en lecture seule

La fonction actuellement déployée `public.convert_free_to_poker(p_free numeric)` :

1. valide que le montant est positif et respecte six décimales ;
2. verrouille le portefeuille FREE ;
3. recherche le portefeuille POKER, sans vérifier explicitement qu'il existe ;
4. débite FREE, puis tente de créditer POKER ;
5. génère de nouvelles références aléatoires à chaque appel.

Le schéma permet `transactions.balance_after` NULL et les transactions ont une contrainte unique sur `reference`. Les wallets ont une contrainte unique par utilisateur/type.

## Risques à traiter

### P0 — Wallet POKER absent

Si le wallet POKER est absent, l'UPDATE POKER peut toucher zéro ligne après le débit FREE. La fonction doit vérifier la présence d'exactement un wallet FREE et POKER avant toute mutation. Toute anomalie doit lever une exception pour annuler l'ensemble de la transaction.

### P0 — Retry non idempotent

La fonction ne reçoit aucune clé de requête stable. Un retry client après timeout peut répéter la conversion, car les références ledger sont générées aléatoirement à chaque appel.

Il faut définir un contrat idempotent avant toute modification :
- clé fournie par le client et stable entre retries ;
- portée unique par utilisateur et type d'opération ;
- empreinte du payload (montant, devise/unité, facteur) ;
- même clé + même payload : retourner le résultat initial sans nouvelle écriture ;
- même clé + payload différent : refuser ;
- résultat et ledger écrits dans la même transaction PostgreSQL.

Ne pas changer la signature RPC ou l'interface tant que tous les appelants dans le dépôt et les fonctions Edge n'ont pas été recensés.

### P1 — Verrouillage et cohérence

- Verrouiller les deux wallets dans un ordre déterministe pour réduire le risque de deadlock.
- Vérifier les lignes retournées par chaque UPDATE.
- Ne pas autoriser un solde négatif.
- Enregistrer les deux écritures ledger avec des références déterministes dérivées de l'opération.
- Retourner les deux soldes après conversion et l'identifiant d'opération.

## Règle métier à conserver

Le facteur actuellement codé est 2 : pour un débit FREE de X, le crédit POKER attendu est X / 2. Ne pas modifier ce ratio sans décision OWNER distincte.

## Matrice de tests sur base jetable uniquement

| Cas | Résultat attendu |
|---|---|
| Wallet FREE absent | Refus, aucune écriture |
| Wallet POKER absent | Refus, FREE inchangé |
| Montant nul, négatif, NaN, infini | Refus, aucune écriture |
| Solde FREE insuffisant | Refus, aucune écriture |
| Conversion valide | FREE -X et POKER +X/2 |
| Même clé et même montant | Résultat initial, aucun doublon |
| Même clé avec montant différent | Refus, aucun mouvement |
| Deux requêtes concurrentes même clé | Une seule opération enregistrée |
| Deux conversions concurrentes clés distinctes | Aucun solde négatif, ledger cohérent |
| Échec entre débit et crédit | Rollback complet |
| Échec d'insertion ledger | Rollback des deux soldes |
| Requête répétée après timeout | Aucun second débit/crédit |

## Critères d'acceptation

1. Un test prouve que le wallet POKER absent ne peut pas débiter FREE.
2. Chaque conversion réussie possède une opération unique et deux écritures ledger cohérentes.
3. Le retry est idempotent même après perte de la réponse HTTP.
4. Le montant débité et crédité respecte exactement le facteur 2 et les règles d'arrondi.
5. Les tests de concurrence, rollback et invariants passent sur une base jetable.
6. Les appelants sont mis à jour dans la même branche isolée et les tests frontend/API couvrent le nouveau contrat.
7. Le SQL final reste un brouillon documentaire jusqu'à revue OWNER distincte.

## Garde-fous

- Aucun SQL exécuté.
- Aucune migration créée dans `supabase/migrations`.
- Aucune modification de portefeuille, transaction ou utilisateur.
- Aucun déploiement, merge ou push sur `main`.
- Aucun test n'a été exécuté contre les données réelles.

**Décision en attente :** validation du contrat idempotent et de la signature RPC avant de préparer un patch de code isolé.
