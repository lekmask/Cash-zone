# CASH ZONE — audit technique en lecture seule
Date: 2026-12-04
Branche d'audit: audit/remediation-2026-12-04
Commit de base: 387500e6804a7c805ad094b5077acf1af4810b92

## Périmètre et protection
- Inspection du dépôt GitHub et du projet Supabase `gsybqmxspsuvtypmhtwr`.
- Aucun changement sur `main`.
- Aucune migration, modification de données, de solde, de secret ou de configuration de production.
- Branche isolée créée pour préparer les corrections sans toucher à la version principale.

## Déploiement GitHub Pages
- Le run 47274291696 est annulé.
- Le job « Verify and build » a été annulé pendant « Install dependencies ».
- Les étapes de configuration, build, smoke tests et publication ont été ignorées.
- Conclusion: aucun build/test réussi n'est démontré par ce run. La cause de l'annulation n'est pas déterminée par le résumé des étapes.

## Supabase
- Projet: cash-zone, région eu-west-3, état ACTIVE_HEALTHY, PostgreSQL 17.
- 45 tables publiques; RLS activé sur les 45.
- 15 tables RLS n'ont actuellement aucune politique: à examiner individuellement (elles peuvent être volontairement inaccessibles).
- 35 migrations enregistrées sur la base distante. Le dépôt contient 40 fichiers SQL de migration; ne pas pousser de migration avant comparaison version par version.
- 10 Edge Functions déclarées ACTIVE.

## Alertes Supabase observées
- Protection des mots de passe compromis désactivée.
- 30 fonctions SECURITY DEFINER exécutables par authenticated. L'accès seul n'établit pas une vulnérabilité: plusieurs fonctions vérifient explicitement le rôle OWNER ou l'identité de l'appelant. Audit fonction par fonction requis.
- 19 cas de politiques permissives multiples détectés.
- 5 politiques RLS ont un coût d'évaluation répétée (auth initplan).
- Ne pas appliquer de révocation globale ni de suppression de politiques.

## État de données métier (comptages uniquement)
- profiles: 2
- wallets: 6
- transactions: 4
- missions: 0
- mission_completions: 0
- advertisements: 0
- ad_views: 0
- wheel_rewards: 0
- wheel_spins: 0
- referrals: 0
- gift_cards: 0
- withdrawals: 0

## Fonctions et produits
- Les fonctions Edge observées actives: telegram-auth, link-owner-telegram, ai-permission-control, integration-control-agent, prediction-agent, owner-agent-worker, ayet-rewards, owner-architecture-inspector, owner-control-agent, private-chat.
- Leur état ACTIVE ne prouve pas le fonctionnement de bout en bout ni la présence de secrets/partenaires configurés.
- Le poker en argent réel doit rester désactivé jusqu'à validation juridique et opérateur autorisé.

## Prochaines actions sûres
1. Examiner les 15 tables sans politique et les 30 fonctions SECURITY DEFINER par rôle/contrat d'accès.
2. Comparer les 35 migrations distantes aux 40 fichiers locaux, sans écriture.
3. Activer la protection des mots de passe compromis après validation dans le Dashboard.
4. Corriger les politiques RLS redondantes uniquement après vérification des accès attendus.
5. Réparer le pipeline CI et relancer build/tests sur la branche isolée.
6. Tester les parcours authentification, portefeuille, missions, roue, parrainage, cadeaux, retraits, Telegram et OWNER.
7. Ne fusionner ni déployer qu'après tests réussis et validation explicite.
