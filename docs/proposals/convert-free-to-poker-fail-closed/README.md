# Réconciliation du correctif FREE vers POKER

Statut : **correctif canonique déjà présent dans les migrations locales, mais non appliqué à Supabase hébergé**.

## Découverte de la migration existante

Le dépôt principal contient déjà :

`supabase/migrations/20261205270000_guard_missing_poker_wallet.sql`

Cette migration :
- vérifie explicitement que le portefeuille POKER existe après verrouillage ;
- lève une exception avant tout mouvement si le portefeuille manque ;
- conserve les contrôles d'identité, les verrous et le ratio 2:1 ;
- rétablit les droits d'exécution authenticated/service_role après révocation générale ;
- ne crée, ne supprime et ne crédite aucun portefeuille.

Le test de régression `supabase/tests/p0_owner_security_regressions.sql` vérifie statiquement la présence du garde-fou dans la définition SQL.

## Écart constaté

La fonction actuellement déployée sur le projet Supabase CASH ZONE ne contient pas encore le test `if v_poker.id is null`. La migration `20261205270000_guard_missing_poker_wallet.sql` fait partie des 11 migrations locales non représentées dans l'historique distant. Elle ne doit pas être poussée isolément ni marquée comme appliquée sans la réconciliation complète, la sauvegarde restaurable et l'approbation OWNER explicite.

## Couverture runtime ajoutée

Le fichier `supabase/tests/wallet_conversion_fail_closed.sql` est ajouté à la PR #390. Il s'exécute uniquement dans la stack Supabase jetable de CI et couvre :
1. portefeuille POKER absent : exception, aucun débit FREE, aucune transaction ;
2. portefeuille FREE absent : exception, aucun crédit POKER ;
3. solde FREE insuffisant : aucun mouvement ;
4. conversion valide : ratio 2:1 et deux écritures de journal cohérentes ;
5. références de journal distinctes.

La CI Supabase locale doit terminer avec succès avant de considérer ce garde-fou comme validé.

## Précision monétaire

Les portefeuilles et transactions sont en `numeric(20,6)`. La moitié d'un nombre impair de micro-unités FREE nécessite un arrondi. Le comportement actuel de PostgreSQL arrondit à l'échelle de six décimales ; aucune nouvelle règle de rejet ou d'arrondi n'est introduite ici. À clarifier avec OWNER avant une modification métier.

## Ancien SQL candidat

Le fichier SQL adjacent est conservé uniquement pour l'historique de l'analyse. Il est **supersédé** par la migration canonique déjà présente et ne doit pas être appliqué ni copié dans une nouvelle migration.


## Résultat de recette isolée — 10 décembre 2026

<badge>CI locale réussie</badge>

Le job GitHub `Replay migrations in disposable local Supabase` (run `48455778518`) a :
- vérifié 62 migrations distantes et 9 alias de noms locaux ;
- identifié 73 fichiers SQL locaux, dont 11 migrations en attente ;
- rejoué l'ensemble de la séquence locale sur une stack Supabase jetable ;
- exécuté les 19 fichiers pgTAP, soit 215 assertions ;
- confirmé `wallet_conversion_fail_closed.sql ... ok` et `Result: PASS` ;
- arrêté la stack locale.

Le garde-fou et les cas runtime sont donc validés dans l'environnement jetable. **Aucune des 11 migrations en attente n'a été appliquée à Supabase hébergé.** La migration du portefeuille reste dans la liste des 11 en attente, à réconcilier avec la séquence complète, une sauvegarde restaurable et une approbation OWNER explicite.
