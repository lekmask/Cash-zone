# CASH ZONE — Plan de remédiation vérifié (4 décembre 2026)

## Portée et sécurité

Ce document est un état de travail établi depuis la branche `audit/remediation-2026-12-04` et le projet Supabase `gsybqmxspsuvtypmhtwr`. Il ne modifie aucune donnée de production, aucun portefeuille, aucune permission, aucun secret, aucune migration distante et aucun déploiement.

Les opérations OWNER protégées restent soumises à une session humaine OWNER avec AAL2. Les agents consultatifs peuvent inventorier, analyser et préparer des correctifs ; ils ne peuvent pas se donner des privilèges ni remplacer l'approbation OWNER.

## Avancement confirmé

- Deux exécutions récentes du workflow `CASH ZONE - Quality checks` ont réussi : installation, vérification Deno/TypeScript des Edge Functions listées, tests de garde MFA/Telegram, vérifications callbacks AYET/Offerwall, audit dépendances, build Vite, contrôles UX/accessibilité et assets.
- Le workflow de replay Supabase existe et rejoue les migrations dans une base locale jetable, puis exécute les tests DB. Il n'a pas été exécuté dans les deux exécutions qualité consultées.
- Le dépôt possède 40 fichiers SQL locaux et l'historique distant Supabase contient 35 versions.
- Le manifeste de migration mappe explicitement 35 fichiers locaux à 35 versions distantes. Cinq migrations locales ne sont pas présentes dans ce manifeste.
- Le dépôt expose 27 demandes de fusion ouvertes au moment du contrôle. Elles doivent être classées par dépendances, base, conflits et couverture de tests ; aucune fusion globale n'est sûre.
- Le linter Supabase remonte 30 fonctions `SECURITY DEFINER` exécutables par `authenticated`. L'avertissement est un signal d'audit, pas à lui seul une preuve de vulnérabilité : certaines fonctions vérifient explicitement `auth.uid()` ou `is_owner()`. Les droits et corps doivent être évalués fonction par fonction.
- Le linter remonte également des politiques RLS permissives multiples sur 19 tables, principalement des avertissements de performance. Ne pas supprimer/resserrer ces politiques en bloc : cela pourrait casser les parcours utilisateur ou l'accès OWNER.

## Blocage 1 — migrations non réconciliées

Fichiers locaux absents du manifeste de correspondance :

1. `20261203030000_memory_cloud_storage.sql`
2. `20261203070000_ai_memory_blomp.sql`
3. `20261203080000_owner_research_worker.sql`
4. `20261203120000_offerwall_gg_rewards.sql`
5. `20261203130000_optimize_remaining_auth_rls_policies.sql`

Ces fichiers ne doivent pas être poussés automatiquement en production. Étapes sûres :
- examiner le SQL, les dépendances et l'idempotence de chaque fichier ;
- comparer leur effet aux objets déjà présents sur Supabase ;
- lancer le workflow local `Supabase local migration test` ou équivalent sur une base jetable ;
- vérifier les tests SQL et le plan de migration ;
- seulement ensuite, faire valider le plan de rapprochement par OWNER AAL2.

Alternative si l'historique distant contient déjà l'effet d'une migration : établir une correspondance contrôlée dans `remote-history.json` avec preuve de l'équivalence, sans réexécuter le SQL. Ne jamais ajouter une version au snapshot pour faire disparaître un écart sans preuve.

## Blocage 2 — audit des fonctions privilégiées

Échantillon de fonctions dont les définitions ont été inspectées :
- `owner_adjust_wallet`, `owner_review_withdrawal`, `owner_review_mission`, `owner_save_mission`, `owner_save_gift_card`, `configure_wheel` vérifient explicitement le rôle OWNER dans le corps consulté.
- `convert_free_to_poker` agit sur le portefeuille de l'utilisateur authentifié et applique le ratio 2 ; ce n'est pas une fonction d'administration OWNER.
- `cashzone_send_message` et `cashzone_mark_message_read` vérifient l'identité et la propriété du destinataire.
- `join_poker_table` contient des contrôles de juridiction, activation, âge et KYC pour le poker réel ; le fournisseur et la conformité doivent néanmoins être configurés avant toute activation réelle.
- `is_owner` retourne le rôle OWNER du profil authentifié.

La présence de `authenticated=X` dans l'ACL doit être comparée à la fonction précise et à son usage client. Prochaine étape : établir un inventaire complet des 30 fonctions (signature, ACL, search_path, vérification utilisateur/OWNER, tables touchées, tests) et traiter uniquement les cas où le contrôle est absent ou insuffisant. Pas de révocation générale.

## Blocage 3 — agents et Contremaître

- Le manifeste du dépôt et les tables opérationnelles ne sont pas encore réconciliés.
- Le registre `owner_agent_specialists` et les paramètres runtime nécessitent la synchronisation OWNER/AAL2 prévue par le produit.
- Le worker exige un compte OWNER, AAL2, le contrôle de permission `workflow.run` et une inspection d'architecture avant de réserver une tâche.
- Les spécialistes restent consultatifs ; la file et le worker ne sont pas une autorisation d'exécution libre.

Alternative sûre : produire d'abord un rapport de différences slug par slug entre manifeste, registre IA, automatisations et liens principal/adjoint ; puis faire valider la synchronisation par OWNER dans l'interface protégée. Ne pas créer des agents dupliqués ni modifier leurs grants à l'aveugle.

## Blocage 4 — intégrations et produits

- Vérifier séparément les adaptateurs, les secrets serveur et les callbacks idempotents des partenaires AYET/Offerwall ; tests de callbacks sans écriture de vrais soldes en CI.
- Conserver le ledger comme source de vérité ; tester crédit, rejet, reversal, doublon, signature invalide et replay.
- Alternative si un partenaire n'est pas activé : garder le module en mode sandbox/désactivé et proposer une intégration fournisseur indépendante, sans simuler des revenus réels.
- Retraits et paiements réels : pas de versement tant que le prestataire, KYC/AML, rapprochement, contrôles antifraude et tests de bout en bout ne sont pas validés.
- Poker réel en France : rester désactivé tant que le conseil juridique et le partenaire dûment autorisé n'ont pas confirmé la faisabilité et les contrôles territoriaux.

## Blocage 5 — applications et publication

- Web : build réussi ne prouve pas l'intégralité des parcours connectés ni le fonctionnement en production.
- Telegram : valider l'authentification initData côté serveur, les deep links, le retour de session et les tests Mini App.
- iOS/Android : vérifier l'existence et l'état réel des projets Capacitor, certificats, configurations de bundle, signatures et parcours de publication ; ne pas déclarer des applications natives livrées avant les builds et tests sur appareils.
- Exécuter les parcours de bout en bout : inscription, connexion, profil, mission, vidéo, roue, portefeuille, parrainage, catalogues, demande de retrait, console OWNER et contrôles d'accès.
- Préparer une préproduction isolée, un plan de retour arrière et un rapport QA. Déploiement production uniquement après validation OWNER explicite.

## Critères de sortie « prêt à publier »

- historique des migrations réconcilié et replay local complet ;
- audit des fonctions privilégiées et politiques RLS terminé, sans régression ;
- synchronisation des agents validée par OWNER/AAL2 ;
- intégrations partenaires configurées et testées en sandbox puis en production contrôlée ;
- flux monétaires testés de bout en bout avec rapprochement et idempotence ;
- parcours Web et Telegram validés ; builds natifs réellement produits si les apps natives sont dans le périmètre de lancement ;
- contrôles sécurité, conformité, accessibilité, sauvegarde et rollback validés ;
- préproduction approuvée, puis déploiement de production distinctement autorisé.

## Prochaine séquence recommandée

1. Rejouer toutes les migrations dans une base jetable et obtenir les erreurs exactes.
2. Produire le diff détaillé des cinq migrations en attente.
3. Auditer les 30 fonctions privilégiées, puis écrire des tests de non-régression avant toute correction.
4. Réconcilier les agents par identifiant stable et produire une liste d'actions OWNER.
5. Classer les 27 PR en lots cohérents et dépendants ; ne fusionner qu'après vérification des checks.
6. Tester chaque intégration en sandbox et chaque parcours produit.
7. Préparer la préproduction et le dossier de publication.

**État à cette date : non prêt à publier.** Les checks de compilation et de qualité consultés sont réussis, mais le replay des migrations, les intégrations réelles, les parcours complets, les builds natifs et la validation OWNER restent à démontrer.
