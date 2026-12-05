# CASH ZONE — readiness backend, permissions et prévisions

Date de contrôle : 2026-12-05  
Base auditée : `main` après fusion du commit `98c7ed177de0d7ed37b48b645635ee8b7ce44b7d`.

## Périmètre et garde-fous

Audit du dépôt GitHub et lectures Supabase uniquement. Aucun appel de fonction métier, aucune mutation SQL, aucune migration, synchronisation de permissions, activation de scheduler, modification de secret, déploiement ou écriture de portefeuille n'a été exécuté. Les corrections de production restent bloquées jusqu'à validation OWNER explicite.

## Résultats confirmés

### GitHub et publication

- PR #280 est fusionnée dans `main`.
- Les workflows de qualité et de file persistante sont passés.
- Le workflow GitHub Pages du run `47565285100` a construit le projet, passé les smoke tests UX/wallet et Offerwall, puis préparé et téléversé un artefact.
- L'étape `Publish to GitHub Pages` a été ignorée (`skipped`) : ce run ne prouve donc pas une nouvelle publication.
- Cette validation de build ne prouve pas l'authentification Telegram, les fonctions Edge, les paiements, les récompenses ni les flux OWNER.

### Écart code / fonctions Supabase

Versions distantes observées :
- `owner-architecture-inspector` : v10.
- `owner-control-agent` : v26.
- `owner-agent-worker` : v7.
- `owner-agent-scheduler` : absent.

Le code fusionné de l'inspecteur et du Contremaître inclut les contrôles de hiérarchie des spécialistes et la journalisation structurée `owner_edge_unhandled_exception`. Les versions distantes v10/v26 ne contiennent pas encore ces changements. Cela constitue une dérive de version prouvée, distincte de la cause historique des 503.

**Solution préparée, non exécutée :** établir un manifeste de déploiement reproductible avec comparaison des versions et empreintes de code, revue des secrets/variables, tests locaux, puis déploiement coordonné des fonctions après autorisation. Ne pas redéployer le worker ou activer le scheduler dans la même opération.

### Registre des agents et hiérarchie

Comparaison du manifeste Git (`owner-agent-domains.json`) et du registre Supabase :
- 62 rôles déclarés au total dans le manifeste : 54 spécialistes, 1 `lead_agent` et 7 agents classiques `normal_agents`.
- Le registre contient 56 rôles ; le rapprochement des trois sections du manifeste confirme exactement 6 profils déclarés mais absents du registre : `system-cartographer`, `assistant-system-cartographer`, `blomp-memory-manager`, `assistant-blomp-memory-manager`, `execution-integration-main`, `assistant-supabase-integration`.
- Le rôle `owner-control-agent` n'est pas un orphelin : il est déclaré séparément dans la propriété `lead_agent` du même manifeste ; les sept rôles AUTOMATION sont déclarés dans `normal_agents`.
- Les trois liens d'assistant correspondant aux profils absents ne peuvent pas être résolus vers un assistant et son parent existants.

Les profils manquants sont consultatifs dans le manifeste. Leur absence du registre signifie que les contrôles d'autorisation doivent continuer à échouer de manière fermée. Le rapprochement correct doit comparer `specialists`, `lead_agent` et `normal_agents`, et non uniquement `specialists`.

**Solution préparée, non exécutée :** générer et comparer le payload complet de synchronisation pour tous les agents et toutes les permissions, détecter les suppressions/remplacements de grants, puis faire valider le diff par l'OWNER. Ne jamais synchroniser seulement les six ajouts : l'API remplace les grants des agents inclus et exige une authentification OWNER récente AAL2. Inclure les sections `lead_agent` et `normal_agents` dans la comparaison de parité du manifeste.

### Scheduler

État antérieurement vérifié en lecture seule : fonction Edge scheduler absente, table anti-rejeu absente, Worker Cloudflare `cash-zone-owner-scheduler` absent et cron non activé.

**Solution préparée, non exécutée :** d'abord appliquer/rejouer les migrations sur une base jetable, valider la table anti-rejeu et les signatures HMAC, vérifier les secrets et drapeaux sans afficher leurs valeurs, puis déployer le scheduler séparément. N'activer le cron qu'après un test signé en environnement isolé et approbation OWNER.

### Incidents 503

Les sept événements historiques consultés ne contiennent pas de trace applicative permettant d'établir la cause racine. Aucun SQL/RPC corrélé n'a été mis en évidence. Les versions distantes ne disposent pas encore du nouveau diagnostic structuré.

**Solution préparée, non exécutée :** déployer d'abord la journalisation structurée après revue, reproduire le chemin en environnement isolé, puis corréler request_id, stage et error_name. Ne pas attribuer les 503 à une migration, permission ou RPC sans nouvelle preuve.

### Offerwall.GG

Le code attend la fonction `offerwall-gg-rewards`, tandis qu'un appel isolé a ciblé l'ancien chemin `offerwall-rewards` et reçu 404. La liste des fonctions Edge ne montre actuellement aucune fonction Offerwall déployée. Le frontend reste en mode attente tant que la clé publique et le drapeau d'activation ne sont pas fournis.

**Solution préparée, non exécutée :** vérifier l'URL de callback dans le tableau de bord partenaire, confirmer signature et paramètres avec le partenaire, tester les callbacks `test=1` sans crédit, puis valider les écritures idempotentes en environnement isolé. Ne jamais exposer la clé secrète côté navigateur.

## Prévisions et scénarios

Ces prévisions sont des appréciations qualitatives basées sur les constats présents, pas des probabilités statistiques ni des garanties.

| Sujet | Si aucune action | Si la solution est appliquée et validée |
|---|---|---|
| Contremaître / inspecteur | Risque élevé de dérive fonctionnelle entre le code et les versions distantes ; les 503 peuvent rester difficiles à diagnostiquer | Risque réduit ; attribution des erreurs plus rapide, sous réserve de tests et de compatibilité |
| Profils manquants | Les six profils restent indisponibles et exclus ; les assistants associés ne seront pas sélectionnés | Couverture du manifeste restaurée après validation du diff complet des permissions et de la hiérarchie |
| Scheduler | Automatisations planifiées indisponibles | Activation possible après migration jetable, HMAC, anti-rejeu et validation OWNER |
| Offerwall | Aucune offre partenaire réellement créditable tant que fonction, clé publique et partenaire ne sont pas configurés | Parcours activable après callbacks signés, tests de réversion et rapprochement comptable |
| Frontend | Site statique accessible, mais disponibilité métier non démontrée | Parcours validés par tests navigateur/Telegram et vérification des réponses backend |

## Ordre recommandé des prochaines étapes

1. Créer une base Supabase jetable depuis toutes les migrations et rejouer les tests de concurrence/leases/idempotence.
2. Préparer un diff complet du manifeste, du registre et de tous les grants, sans l'appliquer.
3. Vérifier le contrat et les variables des fonctions inspector/foreman, puis préparer leurs artefacts de déploiement sans publication.
4. Mettre en place les tests de diagnostic 503 en environnement isolé.
5. Valider le scheduler indépendamment, puis seulement ensuite envisager son activation.
6. Finaliser Offerwall.GG avec le partenaire et des callbacks de test sans crédit.
7. Exécuter un parcours de bout en bout Telegram : ouverture, connexion, profil, missions, portefeuille en lecture seule, erreurs et déconnexion.

## Critères de sortie avant toute action production

- Tests CI verts sur la branche de préparation.
- Replay de toutes les migrations réussi sur base jetable.
- Diff de permissions complet, sans grant inattendu ni suppression implicite.
- Contrôles OWNER/AAL2 et procédure de retour arrière documentés.
- Aucun secret dans le code ou les journaux.
- Approbation explicite distincte pour chaque changement de production.

## Vérification complémentaire — historique des migrations

Le relevé Supabase distant contient 59 versions. Une comparaison tenant compte des neuf alias `local_file` documentés dans `supabase/migrations/remote-history.json` rapproche 59 des 65 fichiers SQL locaux. **Six fichiers SQL locaux restent sans version distante ni alias** :

- `20261203080000_owner_research_worker.sql` — tables et RPC de recherche absentes du schéma distant.
- `20261203120000_offerwall_gg_rewards.sql` — tables/RPC attendues et fonction Edge Offerwall absentes.
- `20261204170000_owner_rpc_require_aal2.sql` — non présente dans l'historique ; toutefois, les helpers distants `is_owner()` et `is_privileged()` appliquent déjà l'appartenance OWNER et le claim AAL2. Cette migration est donc potentiellement redondante et ne doit pas être poussée sans comparaison SQL et replay.
- `20261204193000_owner_agent_scheduler_run_ledger.sql` — table anti-rejeu absente ; scheduler Edge absent.
- `20261205200000_align_owner_task_categories.sql` — la contrainte distante n'autorise encore que les cinq catégories historiques.
- `20261205210000_harden_owner_agent_lease_nulls.sql` — les deux RPC distantes de lease/heartbeat ne rejettent pas explicitement `p_lease_seconds IS NULL`.

Les neuf écarts de timestamp restants sont des alias locaux explicitement documentés et ne sont pas des migrations manquantes. Ce rapprochement compare les noms/versions, pas les empreintes cryptographiques des scripts SQL. Les cinq écarts fonctionnels ci-dessus ont des effets attendus absents dans les objets vérifiés ; la migration AAL2 est un cas distinct à traiter comme candidate redondante.

Ne pas appliquer directement ces six fichiers en production et ne pas marquer artificiellement des versions comme appliquées. Le prochain contrôle doit être un replay complet sur une base Supabase locale jetable, puis une comparaison des définitions SQL, contraintes, index, politiques et grants.
## PR #281 — statut et stratégie

La PR #281 `[DRAFT] Enforce AI memory scope and deletion permissions` a une CI historique réussie, mais sa branche est divergente de `main` : 6 commits en avance et 47 en retard au moment du contrôle. Elle ne doit pas être fusionnée telle quelle. Son correctif mémoire a été repris sur une branche neuve issue du `main` courant dans la PR #285, avec tests dédiés.

## Vérification complémentaire — catalogue des permissions mémoire

Lecture seule du catalogue de production : les cinq codes attendus sont actifs :
- `memory.read.own` et `memory.write.own` : risque moyen, sans approbation OWNER au niveau du catalogue.
- `memory.read.shared` et `memory.write.shared` : risque élevé, approbation OWNER requise.
- `memory.delete` : risque critique, approbation OWNER requise.

Cela confirme que les droits nécessaires existent dans le catalogue. Cela ne prouve pas qu'ils sont attribués aux agents : la correction de la PR #285 les contrôle au moment de chaque opération. Aucun grant n'a été ajouté.

La CI de la PR #285 a réussi sur le commit final contrôlé : typage des fonctions Edge, cinq tests de plan de permissions/périmètre de lecture, audit des dépendances et build. La PR #285 a ensuite été fusionnée le 2026-12-05 à 20:29:11Z ; commit de fusion `cd808b262224b0f0fcb5e2ab6c3c810176a90bcb`.

### Grants mémoire observés

Le registre des grants contient 50 agents avec `memory.read.own` et 50 avec `memory.write.own`. Aucun grant n'a été trouvé pour `memory.read.shared`, `memory.write.shared` ou `memory.delete`. Le catalogue de ces trois permissions est actif et les marque respectivement à risque élevé, élevé et critique avec approbation OWNER requise.

Conséquence prévisible après mise en service du correctif mémoire : les lectures privées continuent pour les agents autorisés, mais les lectures partagées, écritures partagées et suppressions sont refusées par défaut. La solution sûre est d'accorder ensuite les permissions uniquement à une liste d'agents approuvée par l'OWNER, après vérification de leur besoin métier ; aucune attribution n'a été faite pendant cet audit.

### État réel des objets concernés (production, lecture seule)

La comparaison ne s'arrête pas au journal des migrations : les objets distants ont aussi été inspectés.
- `owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)` : fonction absente.
- Les deux fonctions de lease existent, mais leurs définitions actuelles ne contiennent pas le rejet explicite de `p_lease_seconds IS NULL`.
- La contrainte `owner_agent_tasks_category_check` n'autorise actuellement que `CONTENU`, `APPARENCE`, `ERREUR`, `FONCTIONNALITE` et `GENERAL`, pas les catégories additionnelles prévues par le scheduler.
- La file contient actuellement une seule tâche `FONCTIONNALITE / REQUESTED`.

Ces écarts confirment que les trois migrations ci-dessus ne sont pas simplement absentes du journal : leurs changements attendus ne sont pas présents dans les objets vérifiés. Le scheduler reste absent, donc il ne faut surtout pas l'activer avant la réconciliation. Le worker existant doit également être vérifié contre ces contrats avant toute activation de nouveaux flux.


## Mise à jour après fusion de la PR #285 — 2026-12-05

- La correction de périmètre mémoire est maintenant présente sur `main` via la PR #285 fusionnée. Le contrôle CI final associé au commit de branche `5ddee64aeec67067410086d077d0e8c67c5bc618` est vert : typage Edge, cinq tests mémoire, audit des dépendances et build.
- La lecture de la fonction Edge `ai-memory` en production montre toujours la version 3 et l'ancien contenu : les imports `getAiMemoryPermissionPlan` / `getAiMemoryReadScopePlan` et les vérifications distinctes `memory.read.shared`, `memory.write.shared` et `memory.delete` sont absents.
- Il existe donc une différence confirmée entre le code fusionné et le code actuellement déployé. La fusion GitHub n'a pas déployé la fonction Supabase.
- Aucun déploiement n'a été exécuté. L'application du correctif reste une opération de production distincte, à préparer avec tests de compatibilité, revue des secrets et autorisation OWNER explicite.
- Le workflow Pages du même run a construit et téléversé un artefact, mais la tâche de publication a été ignorée ; aucune publication ne doit être déduite de ce run.

## Statut des PR après contrôle

- PR #284 : toujours ouverte en brouillon ; sa base est le commit #280. Elle doit être relue et actualisée avant toute fusion.
- PR #285 : fusionnée ; ne plus la traiter comme une PR en attente.
- PR #281 : branche historique obsolète ; ne pas la fusionner.


## Addendum — contrôle après fusion de la PR #285 (2026-12-05 21:30 CET)

### PR #285 — correctif mémoire intégré

- La PR #285 a été fusionnée le 2026-12-05 à 20:29:11 UTC dans le commit `cd808b262224b0f0fcb5e2ab6c3c810176a90bcb`.
- Le workflow `CASH ZONE - Quality checks` du commit candidat a terminé avec succès. Les étapes dédiées au type-check Deno, aux tests des permissions mémoire, à la validation du manifeste, à l'audit npm et au build sont vertes.
- Le correctif protège les lectures privées et partagées par des contrôles distincts et ferme l'accès partagé en cas de permission absente. Les écritures PRIVATE exigent `memory.write.own`; les écritures SHARED exigent aussi `memory.write.shared`; la suppression reste soumise au droit critique et à l'approbation OWNER.
- La fusion GitHub ne déploie pas à elle seule la fonction Edge `ai-memory`. La version de production observée reste v3 au dernier relevé. Ne pas annoncer le correctif comme actif en production avant comparaison de l'empreinte distante et déploiement explicitement approuvé.
- La PR #281 demeure une ancienne branche divergente et ne doit pas être fusionnée.

### CI de l'audit documentaire

La PR #284 reste ouverte et en brouillon. Son workflow qualité le plus récent consulté a terminé avec succès, y compris les contrôles de migration baseline, manifeste, permissions mémoire, build et UX. Le workflow Pages a construit/préparé un artefact, mais l'étape de publication a été ignorée : ce run ne prouve pas une nouvelle publication du site.

### Vérification des incidents 503

Une nouvelle requête en lecture seule sur les journaux Edge des dernières 24 heures (fenêtre 2026-12-04 20:30 UTC à 2026-12-05 20:30 UTC) n'a retourné aucun événement de statut 503. Cela ne démontre pas une résolution : la fenêtre est limitée, et les fonctions Inspector/Contremaître distantes restent aux versions v10/v26, antérieures au nouveau diagnostic structuré du dépôt.

### Contrats de file et migrations

Les fonctions SQL distantes observées comprennent `owner_agent_claim_task`, `owner_agent_finish_task`, `owner_agent_acquire_resource_lock` et `owner_agent_heartbeat_task`. Les fonctions spécialisées de recherche `owner_agent_claim_research_task` et `owner_agent_record_research_report` ne figurent pas dans l'inventaire distant observé. Les trois migrations listées plus haut restent absentes de l'historique de migrations de production au dernier relevé. Aucun appel de fonction métier ni aucune mutation SQL n'a été exécuté.

### Décision opérationnelle

Le correctif mémoire est intégré au dépôt, mais son activation en production reste non vérifiée. Le prochain lot sûr est un replay complet des migrations sur une base jetable, puis une comparaison des définitions SQL et des contrats worker/queue. Ne pas activer le scheduler, ne pas synchroniser les grants et ne pas déployer les Edge Functions avant ces validations et une approbation OWNER explicite.


## Addendum — déploiements et parcours applicatifs vérifiés (2026-12-05 20:45 UTC)

### Publication GitHub Pages

- Après la fusion #285, le push sur `main` (commit `cd808b262224b0f0fcb5e2ab6c3c810176a90bcb`) a déclenché le workflow Pages `47565673245`.
- Les jobs `Verify and build` et `Publish to GitHub Pages` ont tous deux terminé avec succès.
- Le contrôle live a récupéré la page publiée, confirmé `#root` et le titre CASH ZONE, puis téléchargé avec succès les 5 ressources JS/CSS référencées.
- URL vérifiée par le workflow : https://lekmask.github.io/Cash-zone/
- Le run Pages ultérieur associé à la PR #284 est un build de PR et ne publie pas. Il ne remplace pas le constat du déploiement réussi sur `main`.

### Worker Cloudflare principal

- Le compte Cloudflare connecté contient un Worker `cash-zone` avec des assets statiques ; le script a été modifié le 2026-12-05 à 20:30:35 UTC.
- Le dernier déploiement listé date du 2026-12-05 à 20:30:34 UTC ; il dirige 100 % du trafic vers une version du Worker.
- Le Worker expose un handler `fetch`, contient des assets et n'a aucune route Cloudflare personnalisée déclarée dans l'inventaire consulté. Le fichier `wrangler.jsonc` déclare `./dist` comme répertoire d'assets.
- Cette lecture confirme un déploiement du Worker, mais ne constitue pas un test HTTP de bout en bout de son URL ni de ses ressources backend.
- Le Worker `cash-zone-owner-scheduler` reste absent de l'inventaire ; aucun scheduler ne doit être considéré comme actif.

### Contrat de connexion et accès OWNER

- `src/main.jsx` initialise le shell Telegram via `Telegram.WebApp.ready()` et `expand()`, et un Error Boundary affiche une page de récupération avec bouton de rechargement en cas d'erreur React.
- `src/App.jsx` envoie `initData` à la fonction serveur `telegram-auth`, puis échange le hash à usage unique avec Supabase Auth. Le bot token et la vérification de signature restent côté serveur dans le contrat documenté.
- Le routage OWNER ouvre `OwnerStudio` via `?owner=1` ou le start parameter Telegram `owner`. Le composant exige un profil `OWNER` et un niveau MFA AAL2 avant d'ouvrir la console ; l'URL seule n'accorde aucun privilège.
- Aucun parcours de connexion avec un compte réel n'a été exécuté pendant cet audit.

### Fonctionnalités volontairement non activées

- Offerwall : le composant exige `VITE_OFFERWALL_GG_ENABLED=true` et une clé publique ; le workflow Pages fournit la variable de clé publique mais n'injecte pas le drapeau d'activation. Le frontend reste donc fermé par défaut. La fonction Edge `offerwall-gg-rewards` est absente.
- Poker : `pokerProviderConfig.provider` vaut `not_configured`; le poker en argent réel, KYC et wallet sont désactivés. Même une session FREE retourne `provider_not_configured` tant qu'un fournisseur n'est pas configuré.
- Conformité : `allowRealMoneyPoker=false` et `legalReviewRequired=true`. Ces verrous ne doivent pas être levés avant validation du prestataire, du cadre réglementaire et des contrôles de joueur.
- Ces fonctionnalités ne doivent pas être présentées comme exploitables aujourd'hui.

### Critères d'exploitation révisés

1. Confirmer le site Pages via le test live déjà réussi et effectuer un vrai parcours navigateur/Telegram avec un compte de test.
2. Valider le Worker Cloudflare par une requête HTTP réelle et tester les dépendances Supabase sans écriture métier.
3. Rejouer les migrations sur une base jetable, après accord sur le coût éventuel de cette branche.
4. Déployer séparément les fonctions Edge corrigées, après tests et autorisation OWNER.
5. Configurer Offerwall uniquement après confirmation partenaire et tests de callbacks sans crédit réel.
6. Maintenir le poker réel désactivé jusqu'à validation réglementaire et fournisseur agréé.

## Addendum — corrélation des 503 sur journaux Edge (lecture seule)

Contrôle direct des journaux Supabase, fenêtre glissante de 24 heures au 5 décembre 2026 :

- 8 réponses POST 503 de `owner-architecture-inspector`, version distante v10 ; la dernière observée est à 20:05:31 UTC.
- 1 réponse POST 503 de `owner-control-agent`, version v25, le 4 décembre à 22:02:18 UTC. La version actuellement listée est v26.
- Dans la fenêtre récente de six heures, 4 réponses 503 de l'inspecteur v10 sont visibles ; aucune réponse 500, 502 ou 504 n'a été comptabilisée pour ces fonctions.
- Les réponses inspecteur portent le code gateway `EDGE_FUNCTION_ERROR`. Les enregistrements HTTP ne contiennent ni le corps JSON de réponse ni la stack applicative ; les journaux disponibles ne permettent pas d'identifier la branche précise ayant renvoyé 503.
- Le code v10 récupéré depuis Supabase contient plusieurs sorties 503 distinctes (drapeau désactivé, configuration serveur incomplète, lecture du rôle OWNER, unicité OWNER, RPC d'inspection, registre des spécialistes). Les valeurs des secrets/variables n'ont pas été consultées ; aucune de ces branches ne peut être déclarée cause racine.
- Le code GitHub `main` contient désormais un identifiant de diagnostic, un stade d'exécution et une télémétrie structurée d'exception absents du code distant v10. La dérive source/déploiement est confirmée, mais ce diagnostic n'est pas actif en production.
- Le Contremaître v26 transforme tout échec non-2xx de l'inspecteur en réponse 503 `ARCHITECTURE_INSPECTION_REQUIRED`. Le 503 historique du Contremaître v25 est compatible avec cette dépendance, sans preuve suffisante pour établir une causalité.

**Conclusion :** les 9 réponses 503 historiques sont confirmées, mais leur cause racine reste non démontrée. L'absence de nouveaux événements après 20:05:31 UTC ne prouve pas une résolution : aucun test de reproduction n'a été lancé et l'inspecteur distant reste en v10. Ne pas contourner l'inspection, ne pas activer le worker/scheduler et ne pas déployer sans validation OWNER.

## Addendum — capacité effective du worker OWNER

Vérification SQL en lecture seule du registre et de la fonction `owner_can_agent_perform` :

- Le registre contient une seule tâche `REQUESTED`, aucune tâche `PROCESSING`, `FAILED` ou `COMPLETED`.
- Le rôle `automation` est `PLANNED`, `enabled=true`, et possède une ligne de grant `workflow.run`.
- La fonction de contrôle serveur impose explicitement `runtime_status='ACTIVE'` pour `workflow.run`. Le grant présent ne suffit donc pas : le worker manuel v7 sera refusé avant le claim tant que le rôle reste `PLANNED`.
- Le rôle `owner-control-agent` est `CONFIGURED` et possède `models.select`.
- Le scheduler Supabase n'est pas déployé ; aucun cron actif n'a été confirmé.

**Décision :** ne pas activer `automation`, ne pas changer son statut et ne pas modifier ses grants dans cet audit. La tâche en attente est bloquée par conception jusqu'à une activation OWNER explicite, puis devra encore passer les contrôles d'inspection, de permissions, de bail et d'approbation.

## Validation locale des migrations — résultat final

Le workflow `Supabase local migration test` du HEAD `f3797b3ad16e3a0b39a5145fcf3a04b5185d01a7` s'est terminé avec succès :

- vérification des noms/alias par rapport au snapshot distant : SUCCESS ;
- démarrage d'une instance Supabase jetable : SUCCESS ;
- rejeu complet de toutes les migrations locales : SUCCESS ;
- assertions de sécurité et de schéma pgTAP : SUCCESS ;
- vérification de l'historique local : SUCCESS ;
- arrêt de l'instance jetable : SUCCESS.

Ce résultat valide le rejeu propre du dépôt dans une base jetable. Il ne valide pas l'application des migrations manquantes à la base de production, ni l'équivalence des données et permissions déjà présentes à distance. Aucune migration de production n'a été exécutée.

## Addendum — RLS, SECURITY DEFINER et barrières financières

### SECURITY DEFINER

L'inventaire Supabase remonte 35 fonctions `SECURITY DEFINER` exécutables par `authenticated`. Le contrôle structurel de leurs définitions montre que les 35 ont un `search_path` épinglé et qu'elles comportent soit une vérification d'identité `auth.uid()`, soit un appel à un helper OWNER (`is_owner`, `is_owner_aal2`, `is_privileged`). `is_privileged()` délègue à `is_owner()`, qui exige l'appartenance OWNER et le claim AAL2. Ce constat réduit le risque de fonctions manifestement non protégées, mais ne remplace pas la revue métier complète de chaque corps SQL ; ne pas révoquer en masse les RPC utilisateur légitimes.

### Politiques permissives

Le linter signale 17 tables avec des politiques permissives multiples. La revue des tables financières et OWNER montre principalement des combinaisons intentionnelles : lecture de ses propres lignes et lecture/gestion OWNER via `is_owner()` ou `is_privileged()` (qui est AAL2). Les tables poker publiques sont limitées aux parties/tables `FREE`; l'accès `REAL` est restreint à OWNER et à `real_money_authorized=true`. Une politique SELECT OWNER de `owner_bonuses` duplique exactement la condition de la politique OWNER `ALL` : nettoyage possible, sans urgence de contournement. Les lectures publiques de `compliance_settings` et `wheel_configurations` sont `USING true` ; confirmer qu'aucune donnée secrète n'est stockée dans ces tables.

### Paramètres d'authentification

Le conseiller Supabase signale `Leaked Password Protection Disabled`. Il s'agit d'un réglage Auth du projet, pas d'une migration SQL. Le changement n'a pas été effectué ; il doit être planifié dans les paramètres Auth après revue d'impact.

### Poker, retraits et portefeuille

Lecture SQL de production, sans lire les soldes :

- Fournisseur poker : `not_configured`, environnement `sandbox`, jeu gratuit activé, argent réel désactivé, KYC fournisseur désactivé et portefeuille fournisseur désactivé.
- Conformité FR : argent réel désactivé, revue juridique requise, vérification d'âge requise et KYC requis.
- Tables poker : 0 ; parties : 0 ; demandes de retrait : 0 ; bonus OWNER : 0.
- La fonction `request_withdrawal` bloque les retraits si la revue juridique est requise, puis vérifie pays, âge et KYC. Les retraits sont donc bloqués dans la configuration FR actuelle.
- `simulate_poker_deposit` écrit explicitement une transaction de simulation avec `payment_processed=false` ; ce n'est pas un dépôt réel.
- `spin_wheel` utilise `extensions.gen_random_bytes(4)`, vérifie la limite quotidienne et le total des probabilités avant d'enregistrer le résultat.
- La conversion FREE→POKER conserve le ratio 2:1, mais une revue a détecté l'absence de garde explicite si le portefeuille POKER cible manque. Aucun compte actuel n'a FREE sans POKER ; un correctif défensif est préparé séparément dans la PR brouillon #287. Aucun portefeuille ni solde n'a été modifié.

## Checklist de configuration pour lever les 503 (noms seulement, valeurs non consultées)

Le code distant v10 teste les variables dans cet ordre : `OWNER_AGENT_ENABLED === "true"`, puis configuration Supabase et configuration du fournisseur IA. Les clés et valeurs n'ont pas été lues. Vérifier dans les secrets Edge du projet, sans les copier dans GitHub ni dans le navigateur :

- socle : `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, et une clé publishable `SUPABASE_PUBLISHABLE_KEY` ou `SUPABASE_ANON_KEY` ;
- activation : `OWNER_AGENT_ENABLED=true` ;
- modèle : `AI_PROVIDER` et `AI_MODEL` ;
- si fournisseur `groq` ou `openrouter` : `AI_API_KEY` ;
- si fournisseur `cloudflare` : `AI_CLOUDFLARE_URL` et `AI_CLOUDFLARE_ZERO_SPEND_CONFIRMED=true` ;
- si fournisseur `ollama` : `OLLAMA_BASE_URL`, `OLLAMA_ALLOWED_HOST`, `OLLAMA_CF_ACCESS_CLIENT_ID`, `OLLAMA_CF_ACCESS_CLIENT_SECRET` ;
- pour l'ingestion CI uniquement : `OWNER_INSPECTOR_INGEST_KEY` ;
- pour CORS et le dépôt source : `OWNER_AGENT_ALLOWED_ORIGINS`, `OWNER_GITHUB_REPOSITORY`.

Un contrôle manuel des noms présents et de la configuration choisie est nécessaire pour trancher entre `OWNER_AGENT_DISABLED` et `INSPECTOR_CONFIG_MISSING`. Ne pas définir un fournisseur ou activer l'agent automatiquement : cela engage le choix du modèle, la facturation potentielle et l'accès OWNER.

## Addendum — rapprochement exact du manifeste IA et du registre

Comparaison du manifeste GitHub `owner-agent-domains.json` avec les lignes SQL du registre :

- Manifeste : 54 rôles IA, dont 30 assistants dédiés.
- Registre : 56 lignes, dont 27 assistants.
- Les 27 assistants présents dans le registre ont chacun un lien ; il ne s'agit pas de liens orphelins.
- Six entrées du manifeste sont absentes du registre : `system-cartographer`, `assistant-system-cartographer`, `blomp-memory-manager`, `assistant-blomp-memory-manager`, `execution-integration-main`, `assistant-supabase-integration`. Cela correspond à trois spécialistes et leurs trois assistants manquants.
- La table dynamique `owner_agent_specialists` contient actuellement 0 ligne ; elle n'a pas été alimentée par une inspection réussie.
- Les 8 entrées supplémentaires du registre sont les agents classiques et le contrôleur OWNER ; elles ne sont pas des doublons des 54 rôles du manifeste IA.

Le correctif n'est pas d'ajouter manuellement des agents dans la base. Il faut d'abord rétablir l'inspecteur, comparer le manifeste versionné, puis exécuter son processus d'enrichissement avec l'OWNER AAL2 autorisé.

## Addendum — effets de bord des synchronisations OWNER

Deux RPC distinctes doivent être traitées différemment :

1. `public.owner_architecture_inspect(...)` n'est pas strictement en lecture seule. La définition distante fait un UPSERT des spécialistes reçus dans `owner_agent_specialists`, réactive les entrées présentes, archive les entrées absentes du manifeste et insère un snapshot. L'inspecteur et le Contremaître l'appellent dans leur parcours normal. Cette écriture n'a pas été déclenchée pendant l'audit.
2. `public.owner_sync_ai_agent_permissions(...)` est la synchronisation sensible du registre d'agents et de leurs permissions. Elle appelle une fonction de base qui UPSERT les rôles, supprime les grants existants des agents fournis puis recrée les grants et les liens assistants. L'Edge Function `ai-permission-control` expose cette action `sync` uniquement avec un AAL2 récent. Elle n'a pas été appelée.

La première synchronisation touche le roster descriptif et les snapshots ; la seconde peut modifier les capacités effectives des 56 agents. Ne pas les confondre. Avant toute synchronisation de permissions, comparer intégralement les 54 rôles du manifeste et les 2 000 grants maximum attendus, puis faire approuver explicitement le payload OWNER. Aucune de ces deux RPC n'a été exécutée par cet audit.
