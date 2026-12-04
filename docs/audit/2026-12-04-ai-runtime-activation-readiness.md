# CASH ZONE — Diagnostic d'activation du runtime IA (2026-12-04)

## Périmètre et précautions

Audit réalisé en lecture seule sur le projet Supabase `gsybqmxspsuvtypmhtwr` et le dépôt `lekmask/Cash-zone`, branche `audit/remediation-workplan-2026-12-04`. Aucun secret n'a été lu, aucune donnée financière n'a été modifiée, aucune migration ni fonction n'a été déployée.

## État distant vérifié

- 56 entrées dans `ai_agent_registry` : 49 `AI_SPECIALIST`, 4 automations actives, 2 automations planifiées et 1 autre entrée (à classifier avant toute activation en masse).
- Les 49 spécialistes sont tous `CONFIGURED`, aucun n'est `ACTIVE`; les 49 possèdent le grant `models.select`.
- Les 4 automations marquées `ACTIVE` sont `ci-runner`, `pr-reviewer`, `release-validator` et `security-sentinel`. Leur statut dans le registre n'est pas une preuve d'exécution continue.
- `automation` et `webhook-guardian` sont `PLANNED`; `automation` possède le grant `workflow.run`.
- `owner_agent_specialists` contient 0 ligne active. Le code de `owner-architecture-inspector` synchronise le manifeste `supabase/functions/_shared/owner-agent-domains.json` vers cette table lorsqu'une inspection réussit. La table vide signifie que cette synchronisation n'a pas encore abouti.
- La file `owner_agent_tasks` contient 0 tâche et `owner_agent_runtime_settings` 0 ligne (le code de coordination retombe alors sur son plafond par défaut de 3).
- Les RPC `owner_architecture_inspect`, `owner_can_agent_perform` et `owner_agent_claim_task` existent.
- `public.is_owner_aal2()` est absent. Le runtime Edge Function utilise toutefois le contrôle du claim JWT `aal2` via `hasAal2()`; ne pas remplacer ce contrôle par un contournement.
- Les tables `ai_memory_records` et `ai_memory_audit` sont absentes. La migration de dépôt `20261203070000_ai_memory_blomp.sql` n'apparaît pas dans l'historique distant.
- La fonction Edge `ai-memory` n'est pas déployée. Le worker appelle cette fonction mais sait continuer sans contexte mémoire; la mémoire persistante n'est donc pas active.
- Fonctions présentes avec statut Supabase `ACTIVE` : `owner-control-agent` v19, `owner-architecture-inspector` v4, `owner-agent-worker` v2, `ai-permission-control` v2. Le statut `ACTIVE` signifie déployée, pas validée de bout en bout.
- Aucune invocation des endpoints `owner-control-agent`, `owner-architecture-inspector`, `owner-agent-worker` ou `ai-memory` n'a été trouvée dans la fenêtre de journaux consultée. Les traces disponibles montrent des appels à `telegram-auth`, pas une exécution prouvée du runtime IA.

## Causes racines probables et confirmées

1. **La console affiche surtout des profils, pas des processus.** `src/AICommandCenter.jsx` conserve les bots et workflows dans `localStorage`; `toggleBot()` ne change que cet état local. Elle ne synchronise pas le registre serveur et ne démarre pas un worker.
2. **Le registre métier lu par le contremaître est vide.** L'inspecteur doit réussir pour synchroniser le manifeste vers `owner_agent_specialists`. Son code exige `OWNER_AGENT_ENABLED=true`, `OPENAI_API_KEY`, `OPENAI_MODEL`, les variables Supabase, une session OWNER AAL2 ou une clé CI dédiée. L'absence de lignes dans la table est cohérente avec une inspection jamais terminée.
3. **Le worker de file n'est pas une boucle permanente.** `owner-agent-worker` est une fonction HTTP qui traite une tâche par appel. Il faut un déclencheur planifié fiable ou un orchestrateur externe, et les secrets/permissions correspondants.
4. **La mémoire durable n'est pas raccordée en production.** Migration et fonction manquent dans le projet distant; les variables Blomp sont donc sans effet tant que la migration et le déploiement ne sont pas validés.
5. **Le contremaître est consultatif.** `FOREMAN_RULES` interdit explicitement les outils d'écriture, de shell, GitHub, Supabase et cloud aux sous-agents. C'est une bonne barrière de sécurité, mais cela signifie qu'ils peuvent analyser et recommander, pas effectuer seuls les modifications demandées.

## Plan de remise en service recommandé

### P0 — Préconditions serveur (sans activation large)

- Dans Supabase Edge Function Secrets, vérifier la présence (sans afficher les valeurs) de `OWNER_AGENT_ENABLED`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` ou `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Garder la clé service et la clé OpenAI exclusivement côté serveur.
- Vérifier que le compte OWNER a un facteur MFA vérifié et peut obtenir un jeton AAL2 récent. Tester via un parcours OWNER réel; ne jamais simuler AAL2.
- Exécuter un test contrôlé de `owner-architecture-inspector` avec une session OWNER AAL2; confirmer un `snapshot_id`, un rapport non vide et la synchronisation du manifeste. Contrôler que les spécialistes sont bien actifs dans `owner_agent_specialists`.
- Appeler `ai-permission-control?action=status` et `action=list`; ne synchroniser les droits qu'après validation OWNER AAL2 récente et revue des droits.

### P1 — Exécution limitée

- Activer d'abord un seul spécialiste métier en mode consultatif, avec `models.select` uniquement et sans droits d'écriture.
- Tester le contremaître avec une demande non destructive; exiger un rapport, l'identifiant du snapshot, les noms des spécialistes exécutés et les erreurs par spécialiste.
- Configurer le plafond serveur souhaité à 2 (dans la limite SQL autorisée) et vérifier le verrouillage concurrent en base, pas seulement le sémaphore en mémoire d'une instance.
- Activer le worker de file uniquement après un déclencheur planifié documenté, avec cadence modérée, lease, retry borné, journalisation et arrêt d'urgence. Le worker doit continuer d'exiger OWNER AAL2 et `workflow.run`.

### P2 — Mémoire et automatisations

- Réconcilier la migration `20261203070000_ai_memory_blomp.sql` avec l'historique distant; la rejouer d'abord sur une base jetable, puis faire approuver explicitement son application distante.
- Déployer `ai-memory` uniquement après validation de migration et configuration Blomp côté serveur; vérifier lecture, écriture privée, audit et suppression approuvée avec données de test non financières.
- Garder `webhook-guardian` désactivé jusqu'à la disponibilité de webhooks signés et de tests anti-rejeu.
- Ne pas accorder `tools.invoke.write`, `files.write`, `messages.send`, `billing.spend`, `deploy.production` ou des permissions de suppression aux agents généralistes. Ajouter des outils précis, isolés et approval-gated uniquement après tests.

## Critères d'acceptation avant de déclarer les agents actifs

- L'inspection OWNER AAL2 réussit et le registre métier n'est plus vide.
- Au moins un spécialiste consultatif est sélectionné et renvoie un résultat non vide avec preuve de snapshot.
- Le contremaître renvoie les états individuels des agents (succès/échec) et ne masque pas les échecs.
- Une tâche de test est créée, réservée, exécutée, finalisée et auditée; une deuxième tâche concurrente confirme la limite configurée.
- Aucun agent ne peut contourner le contrôle de permissions, AAL2, les leases ou l'approbation humaine.
- La mémoire n'est déclarée active qu'après tests de bout en bout; aucune clé secrète n'est exposée au navigateur.
- Le tableau de bord lit les états serveur et distingue clairement `déployé`, `configuré`, `actif`, `en attente`, `bloqué`, `échec` et `terminé`. Un bouton local ne doit jamais afficher un agent comme actif côté serveur.

## Conclusion

Le socle existe et plusieurs Edge Functions sont déployées, mais le runtime multi-agents n'est pas opérationnel de bout en bout. Le premier déblocage n'est pas d'activer 49 profils en masse : c'est de faire réussir une inspection OWNER AAL2, de synchroniser le manifeste, puis de valider un spécialiste consultatif et un worker sur une tâche de test. La production reste inchangée tant que ces preuves ne sont pas obtenues.


## Compléments de vérification — dernier cycle de travail

- Le contrôle CI du commit précédent a isolé une erreur de syntaxe dans `20261204070000_owner_rpc_require_aal2.sql` : deux blocs PL/pgSQL étaient fermés par `$;` et le second commençait par `do $`, au lieu des délimiteurs `$$` requis. La correction est commitée sur cette branche au commit `97df95c8ec8217a125bc607afdcb4db045cab074`; le fichier relu via GitHub contient désormais les trois fermetures `$$;` et les deux ouvertures `do $$`. Le nouveau replay CI n'est pas encore apparu au moment de ce relevé : la correction n'est donc pas déclarée validée.
- Le endpoint `ai-permission-control?action=status` retourne explicitement `server_enforced:false`. Le registre et les grants sont stockés côté serveur, mais cela ne prouve pas que chaque outil d'agent est effectivement protégé. Le worker appelle un contrôle `workflow.run`; les autres outils doivent être branchés au même contrôle avant d'être autorisés.
- La liste serveur `ai-permission-control?action=list` permet au tableau de bord de lire les statuts du registre. Elle ne doit pas être remplacée par les statuts locaux sauvegardés dans `localStorage`. Les actions `sync` exigent une session OWNER AAL2 récente (5 minutes).
- La console `src/AICommandCenter.jsx` conserve toujours des boutons de statut local. Les intitulés locaux ne doivent pas être interprétés comme une activation serveur; le prochain correctif UI doit afficher les états du registre et séparer explicitement « préférence locale » de « runtime serveur ».


## Correctif console et état de validation

- La console OWNER lit désormais le registre via `ai-permission-control?action=list`, affiche les compteurs issus de Supabase et distingue l'état serveur de la préparation locale. Les libellés de boutons ont été renommés pour ne plus présenter une préférence `localStorage` comme une activation serveur. Correctifs dans `src/AICommandCenter.jsx`, commits `d9b887d` et `15ffe19`.
- Le tableau de bord ne modifie toujours pas le registre par cette lecture. La synchronisation/permission reste une action séparée, protégée par AAL2 récent.
- Le dernier HEAD de la branche est `15ffe19b1d424d96cb548ab333960fcc444b60ad`. Aucun workflow GitHub Actions n'est encore associé à ce SHA au moment du contrôle; les corrections SQL et UI restent donc à valider par CI avant fusion. La PR #163 reste ouverte en brouillon.
- Le projet Supabase distant n'a pas été modifié pendant cette séquence : 56 lignes de registre, 0 spécialiste actif, 49 spécialistes configurés, 0 entrée dans le roster spécialiste actif, helper `is_owner_aal2()` absent et tables de mémoire absentes. Les fonctions Edge déjà déployées sont actives en version, mais leur présence ne prouve pas une exécution réelle.


## Précision sur les 49 spécialistes

- L'inspection `owner_architecture_inspect` insère/met à jour chaque profil du manifeste dans `owner_agent_specialists` avec le statut de roster `ACTIVE` (et archive les profils retirés). Ce statut signifie « disponible dans le catalogue consultatif », pas « processus autonome permanent ».
- `owner-control-agent` charge ensuite ce roster, sélectionne les spécialistes pertinents par mots-clés avec un noyau obligatoire, puis les appelle comme exécutions de modèle distinctes. Le code limite la sélection dynamique à 12 spécialistes par demande et contrôle chaque appel via `requireAgentPermission(..., "models.select")`; les responsables/sous-agents d'équipe sont également exécutés en parallèle.
- Le registre `ai_agent_registry.runtime_status` est une couche distincte. Il reste à 49 spécialistes `CONFIGURED`; le worker de tâches de fond exige séparément que l'automatisation ait `runtime_status=ACTIVE` et le grant `workflow.run`. Il ne faut donc pas confondre roster métier actif, statut de configuration, worker déployé et processus exécuté.
- Conséquence : après le succès de l'inspection AAL2, il sera possible de tester la vraie orchestration consultative des spécialistes sans activer 49 workers permanents. L'automatisation de file restera bloquée jusqu'à une activation séparée, testée et approuvée.
