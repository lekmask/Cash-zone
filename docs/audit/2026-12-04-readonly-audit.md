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


## Vérifications complémentaires — 2026-12-04 06:18 UTC

### Rejeu des migrations isolées
- Workflow GitHub Actions: `47279908382`.
- Conclusion: `success`.
- Vérification des noms/historique de migrations: réussie.
- Démarrage de Supabase local jetable: réussi.
- Rejeu de toutes les migrations: réussi.
- Assertions de schéma et sécurité: réussies.
- Vérification de l'historique local: réussie.
- La base temporaire a été arrêtée. Aucune migration n'a été appliquée au projet distant.

### Contrôles CI
- Workflow qualité `47279908211`: `success`; typage des Edge Functions, tests OWNER AAL2/Telegram, contrôles callback partenaires sans écriture de portefeuille, validation configuration/migrations, manifeste agents, audit dépendances, build et smoke checks réussis.
- Workflow Pages `47279908205`: build, smoke checks et artefact réussis; job de publication ignoré car déclenchement sur Pull Request. Ceci n'est pas une publication.
- Revue automatique PR: ignorée (`skipped`), pas un résultat de revue favorable.

### Revue ciblée des alertes de sécurité Supabase
- 15 tables signalées « RLS activé sans politique ». Vérification des privilèges: aucune n'accorde SELECT à `anon` ou `authenticated`, et aucune n'accorde INSERT/UPDATE à `authenticated`. Ce résultat est compatible avec un accès backend/service-role uniquement; ne pas ajouter de politiques par défaut.
- 30 fonctions `SECURITY DEFINER` sont exécutables par `authenticated`, mais pas par `anon`. Leur exposition doit être évaluée par fonction, pas corrigée par un REVOKE global.
- Point important confirmé: `public.is_owner()` vérifie uniquement `profiles.role='OWNER'`; il ne vérifie pas le niveau MFA AAL2. Plusieurs RPC sensibles (`owner_adjust_wallet`, `owner_review_withdrawal`, `owner_set_user_role`, `configure_wheel`) s'appuient sur cette fonction. Il faut donc ajouter et tester un contrôle AAL2 au niveau de chaque chemin privilégié avant de considérer les opérations OWNER comme suffisamment protégées. Aucun changement de privilège n'a été appliqué.
- `set_user_jurisdiction` utilise `is_privileged()`, qui se réduit actuellement à `is_owner()`; à inclure dans la même revue.
- Les RPC de conversion FREE/POKER et de demande de retrait contrôlent l'identité et les soldes/juridictions dans leur code consulté; leurs tests de limites et de concurrence restent à compléter.
- La protection Supabase contre les mots de passe compromis est désactivée. Aucune modification du paramétrage Auth n'a été effectuée.
- Les alertes de performance (politiques permissives multiples, initplan, index inutilisés) ne sont pas des preuves de faille; aucune politique ni index n'a été supprimé.

### Décision de sécurité
- Blocage avant publication avec accès OWNER privilégié: vérifier/renforcer l'exigence AAL2 au niveau base/RPC et exécuter des tests positifs/négatifs.
- Conserver les RPC service-role/backend-only sans accès client direct.
- Pas de déploiement production, fusion ou écriture sur les données métier pendant cette revue.


### Correction AAL2 préparée sur la branche isolée
- Migration ajoutée: `20261204070000_owner_rpc_require_aal2.sql`.
- Nouveau helper `public.is_owner_aal2()`: exige un utilisateur authentifié, un JWT avec `aal=aal2` et le rôle OWNER dans `profiles`.
- 16 RPC privilégiées sont durcies par remplacement contrôlé de leur garde existante; la migration échoue si une fonction attendue ou sa garde n'est pas trouvée.
- Les fonctions d'aide RLS générales `is_owner()` et `is_privileged()` restent inchangées pour éviter de bloquer la navigation et les lectures OWNER ordinaires.
- Le changement est uniquement sur la branche audit; non appliqué au projet Supabase distant.
- CI qualité du commit `416bc8c5b4f2d76ec12ec330cf9a1211dfcdae55`: succès (dépendances, build, smoke checks, contrôles UX/accessibilité).
- Le rejeu local de cette nouvelle migration est encore en cours au moment de la rédaction. Aucun résultat de validation SQL ne doit être supposé avant la fin du workflow.
- MFA réel du compte OWNER et tests positifs/négatifs en session authentifiée AAL1/AAL2 restent à confirmer avant fusion/publication.
