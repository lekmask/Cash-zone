# Proposition de garde atomique — conversion FREE vers POKER

Statut : **proposition non appliquée, à tester sur base locale jetable**.

## Constat

La fonction actuellement déployée verrouille la ligne FREE puis cherche la ligne POKER. Elle ne vérifie pas explicitement que la ligne POKER existe avant de débiter FREE. En cas de ligne POKER absente, l'UPDATE POKER peut toucher zéro ligne alors que l'écriture du journal continue avec un `balance_after` NULL (colonne nullable). Le trigger de création de compte crée normalement les trois portefeuilles, mais une donnée historique incomplète ou une suppression accidentelle rend ce cas possible.

## Correction proposée

- Vérifier l'existence de la ligne POKER après son verrouillage et avant toute écriture.
- Lever une exception si elle manque : la transaction est annulée et FREE reste intact.
- Ne pas créer automatiquement de portefeuille manquant ni créditer un solde.
- Préserver les contrôles d'authentification, les verrous, le ratio 2:1 et le journal.

## Question métier non tranchée

La fonction utilise `numeric(20,6)` pour le montant POKER. Une entrée FREE avec un nombre impair de micro-unités (ex. `0.000001`) produit une moitié à sept décimales qui sera arrondie. La règle d'arrondi doit être explicitement confirmée par OWNER avant toute correction de précision.

## Tests obligatoires avant intégration

1. Portefeuille POKER absent : exception, aucun débit FREE, aucune transaction.
2. Portefeuille FREE absent : exception, aucun crédit POKER.
3. Solde FREE insuffisant : aucun changement.
4. Conversion valide : deux mouvements symétriques et ratio conforme.
5. Conversions concurrentes : pas de solde négatif ni double dépense.
6. Montants limites à six décimales : résultat conforme à la règle métier choisie.

## SQL candidat

Le fichier `convert-free-to-poker-fail-closed.sql` joint à ce dossier est une proposition uniquement. Il ne se trouve pas dans `supabase/migrations/` et ne doit pas être appliqué tel quel sans tests isolés.
