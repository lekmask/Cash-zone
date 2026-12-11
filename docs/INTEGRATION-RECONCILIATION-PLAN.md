# CASH ZONE — plan de réconciliation contrôlée

Relevé GitHub : 2026-12-11. Préparation uniquement; aucune fusion, migration distante ou publication.

## État observé
- Branche intégration : 166 commits en avance et 16 en retard sur main (branche divergente).
- PR #418 (Telegram dual-bot) : ouverte, draft, mergeable=true; HEAD a10336528a6d5c4f25f1cf4499b586608e5ed1dd. Build, smoke checks UX/wallet et Offerwall.GG réussis; scan secrets réussi. Job Publish to GitHub Pages ignoré. Aucun déploiement.
- PR #379 (AAL2 récent et provenance appareil) : ouverte, draft, mergeable=false; HEAD 28dca158fcf789d0bb56345e8ea0234be37cc46f. CI qualité et scan secrets réussis; job de publication ignoré. Le blocage de fusion doit être résolu par réconciliation, pas contourné.
- PR #396 est basée sur une branche de runtime et son run observé ne comprend qu'un scan secrets réussi; ne pas la considérer prête à intégrer sans CI complète sur la chaîne de dépendances.

## Séquence sûre
1. Cartographier les 16 commits main absents de la branche et les 166 commits de la branche; comparer chaque fichier modifié avant toute réécriture.
2. Traiter #379 comme changement sécurité P0 : conserver le contrôle AAL2 frais, le fail-closed et le contrôle worker; vérifier le conflit et la base exacte. Ne pas assouplir les contrôles pour rendre la PR fusionnable.
3. Rejouer la CI complète sur les HEAD actuels de #379 et #396 après résolution isolée; contrôler les tests Deno, migrations, secrets, build et smoke tests.
4. Garder #418 séparée jusqu'à la recette de routage/token par bot avec comptes synthétiques en staging; ne jamais utiliser le preview actuellement lié aux variables de production pour des écritures.
5. Pour Supabase : comparer les migrations du dépôt avec l'historique distant, générer un rapport de drift en lecture seule et tester les migrations candidates sur base jetable. Aucune application distante.
6. Vérifier wallet/retraits/commissions et Blomp avec mocks et tests isolés; aucun paiement réel, écriture ou suppression de données.
7. Produire ensuite un plan de merge ordonné avec conflits précis, commits, CI et rollback; demander validation OWNER distincte avant chaque fusion.

## Interdictions
Pas de merge, push sur main, migration distante, déploiement, configuration de secrets, activation de worker/cron ou écriture Blomp. Budget zéro euro. Les tests CI ne prouvent pas les essais iPhone SE/iPhone 13.
