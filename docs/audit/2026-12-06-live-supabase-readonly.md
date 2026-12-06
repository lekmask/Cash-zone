# Audit Supabase live — lecture seule — 2026-12-06

## Périmètre et sécurité

Projet vérifié : `cash-zone` / `gsybqmxspsuvtypmhtwr`, région `eu-west-3`, statut `ACTIVE_HEALTHY`, PostgreSQL 17.12. Contrôles effectués par requêtes SELECT/catalogue et Supabase Advisors. Aucune écriture SQL, migration, modification de secret, file, compte ou déploiement.

## État migrations — écart P1 de disponibilité

L'historique distant contient 62 migrations, de `20261130193623` à `20261206000122`.

Les deux fichiers suivants existent sur `main`, mais leurs versions sont absentes de l'historique distant :
- `20261205240000_owner_agent_orchestration_runtime.sql`
- `20261205250000_owner_task_transitions.sql`

La seconde dépend de `owner_agent_task_events`, créée par la première. La migration `20261206000122` est déjà appliquée alors que ces deux versions antérieures dans l'ordre lexical sont absentes : il faut une répétition complète sur base jetable et une stratégie de réconciliation contrôlée avant tout push. Ne pas lancer `db push` ni réparer l'historique à la main.

Conséquence vérifiée en production :
- `owner_agent_task_events`, `owner_agent_runtime_runs`, `owner_agent_scheduler_runs` : absentes.
- RPC `owner_agent_owner_submit_task`, `owner_agent_owner_transition_task`, `owner_agent_bridge_messages`, `owner_agent_dispatch_messages` : absentes.
- `owner_agent_runtime_settings` : présente, mais seulement trois colonnes (`owner_id`, `max_model_concurrency`, `updated_at`).
- File : 1 tâche REQUESTED et 2 messages QUEUED.

Cela explique un blocage matériel du cycle dispatch/lease/ack : le runtime/bridge attendu n'est pas installé. Ne pas modifier manuellement les statuts ni déclencher un worker en contournant la passerelle.

## Sécurité — Supabase Advisors et catalogue

### Fonctions SECURITY DEFINER
- 55 fonctions SECURITY DEFINER dans le schéma public.
- 35 exécutables par `authenticated`.
- 0 exécutables par `anon`.
- 55/55 ont une configuration explicite de `search_path` (plusieurs fixent un chemin vide, qui est volontairement strict).

L'avertissement advisor `authenticated_security_definer_function_executable` est donc un inventaire de surface, pas 35 vulnérabilités prouvées. Les fonctions inspectées (`owner_adjust_wallet`, `owner_set_user_role`, `owner_review_withdrawal`, `owner_review_mission`, `owner_save_mission`, `owner_list_users`, `owner_list_withdrawals`, `configure_wheel`) appellent `is_owner()`; la définition actuelle de `is_owner()` vérifie le rôle OWNER, l'appartenance au compte OWNER et le claim JWT `aal2`. `request_withdrawal` et `submit_mission` sont des actions authentifiées propres à l'utilisateur et ne sont pas des fonctions OWNER.

### Contrôle d'accès direct — écart d'architecture P1
Les politiques live autorisent encore le rôle `authenticated` à faire des écritures directes :
- `owner_agent_tasks` : ALL via `is_owner_aal2()` + `owner_id = current_owner_account_id()`.
- `owner_agent_messages` : INSERT/UPDATE via les mêmes contrôles OWNER AAL2 et contraintes de sender/recipient.
- `owner_agent_runtime_settings` : INSERT/UPDATE via OWNER AAL2.

Ces règles réduisent l'accès aux sessions OWNER AAL2 mais ne respectent pas complètement la règle d'architecture CASH ZONE selon laquelle les iPhones doivent passer par la passerelle serveur et ne pas muter directement les tables.

Recherche de code sur `main` : `src/App.jsx` lit `owner_agent_tasks` puis effectue encore un `.insert(...).select().single()` depuis le navigateur après l'appel à `owner-control-agent`. `src/AICommandCenter.jsx` lit `owner_agent_runtime_settings`; les appels serveur du Contremaître passent par des clients service-role. La migration de la PR #367 prévoit de révoquer INSERT/UPDATE/DELETE authenticated sur `owner_agent_tasks`; si elle est fusionnée sans adapter le chemin d'écriture dans `src/App.jsx`, l'historisation actuelle sera refusée. Ce point est un blocage d'intégration P1 explicite pour #367.

Ne pas révoquer en production sans vérifier toutes les routes UI/Edge et préparer un chemin de remplacement transactionnel.

### Tables RLS sans policy
Advisor INFO : 27 tables avec RLS activé et aucune policy. Le contrôle des grants confirme que les rôles `anon` et `authenticated` n'ont pas de droits SELECT/INSERT/UPDATE/DELETE sur les tables listées (dont les registres IA, tables Memory Cloud, liens et audits). Cela correspond à un modèle fermé/service-role-only et n'est pas en soi une fuite; il faut néanmoins vérifier que les accès prévus passent réellement par les fonctions serveur.

### Autres findings
- Advisor Auth : protection contre les mots de passe compromis désactivée. Remédiation à planifier dans Auth Dashboard après vérification de compatibilité et validation OWNER.
- Advisor performance : 17 cas de politiques permissives multiples et plusieurs index signalés inutilisés. Pas de suppression d'index sans mesures d'usage et analyse de charge.
- Advisor health : aucun finding retourné.

## Registre agents / spécialistes

- `ai_agent_registry` : 56 lignes.
- `owner_agent_specialists` : 0 ligne.
- `ai_agent_assistant_links` : 27 lignes.
- `ai_agent_permission_grants` : 618 lignes.

Le registre et les permissions sont présents, mais le registre spécialistes vide et les RPC runtime absentes signifient que cela ne prouve pas l'exécution effective des 56 agents. Aucune entrée ChatGPT/Copilot n'est présente dans le registre; la recherche ciblée ne retourne aucun agent correspondant. Le profil de permission existant `ai_specialist_readonly` accorde notamment des droits mémoire plus larges que nécessaires à ce spécialiste proposé : ne pas le reprendre en bloc sans filtrage des grants. La table `owner_agent_specialists` n'accepte que `ACTIVE` ou `ARCHIVED`; ne pas l'utiliser pour matérialiser un brouillon inactif. La proposition `chatgpt-copilot-specialist` est documentée séparément dans `docs/agents/chatgpt-copilot-specialist.md`, avec registre prévu en `PLANNED` et `enabled=false`, sans insertion ni permissions live. Ne pas activer automatiquement les spécialistes avant réconciliation du runtime et vérification de chaque permission côté serveur.

## Plan de remédiation ordonné

1. Rejouer les migrations locales dans une base jetable vierge et une copie de schéma/structure représentative; documenter l'ordre, les dépendances, les résultats pgTAP et les écarts.
2. Préparer un patch P1 de passerelle qui supprime les mutations directes OWNER sur tasks/messages/runtime settings uniquement après inventaire des appels front/Edge et preuve que toutes les opérations passent par les RPC de gateway.
3. Compléter le bridge dispatcher, le runtime ledger et le journal append-only; tests idempotence, concurrence, replay, transitions, panne worker et ack.
4. Traiter les 27 tables RLS sans policy par classification explicite : service-role-only intentionnel ou accès serveur manquant; ne pas ajouter de policy générale.
5. Examiner les 35 fonctions SECURITY DEFINER avec tests positifs/négatifs par rôle; ne pas révoquer en bloc les fonctions nécessaires.
6. Évaluer la protection des mots de passe compromis et les avertissements de performance après test.
7. Recette distincte iPhone SE, iPhone 13 et Telegram réel; aucune validation croisée.

## Statut

- Audit live lecture seule : TERMINÉ pour les requêtes listées ci-dessus.
- Remédiations : PRÉPARATION / NON APPLIQUÉES.
- Migrations production : NON MODIFIÉES.
- File et données utilisateur : NON MODIFIÉES.
- Tests physiques SE/13 : NON EXÉCUTÉS.
- Publication : NON EFFECTUÉE.


## Edge Functions — état live vérifié

La liste Supabase retourne 16 Edge Functions en statut `ACTIVE`. Versions importantes observées :
- `owner-agent-worker` v7.
- `owner-control-agent` v26.
- `owner-architecture-inspector` v10.
- `owner-device-command` : absente.
- `owner-agent-command` : absente.
- `owner-agent-runtime` : absente.
- `owner-agent-scheduler` : absente.

Le code live du worker vérifie `OWNER_AGENT_ENABLED=true`, une session OWNER AAL2, puis exécute l'inspecteur avant d'appeler `owner_agent_claim_task`. Si le flag est désactivé, le worker répond 503 sans réserver de tâche. Si l'inspecteur échoue, le worker s'arrête avant toute mutation. La liste des secrets n'a pas été lue et aucune valeur de secret n'a été consultée.

Le gateway à double appareil de la PR #367 n'est donc pas déployé sur Supabase : sa fonction `owner-device-command` est absente de la liste live. Les tests de la PR et son interface ne prouvent pas un flux actif en production.
