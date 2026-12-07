# CERVEAU 2 — dossier de préparation au déploiement public

Date de contrôle : 7 décembre 2026  
Dépôt : `lekmask/Cash-zone`  
Environnement : dépôt GitHub public, projet Supabase CASH ZONE, compte Cloudflare connecté  
Autorisation utilisateur : modifications/configurations et déploiement public autorisés.  
État de ce dossier : constat technique et plan de mise en service ; aucun secret n'est consigné.

## Résumé de décision

**Ne pas activer la file de production ni déclarer CERVEAU 2 opérationnel à ce stade.** Le socle applicatif existe partiellement, mais l'infrastructure de distribution Cloudflare et les fonctions Supabase d'orchestration ne sont pas toutes déployées, et l'historique de migrations présente une dérive qui doit être réconciliée avant toute migration de production.

Le site CASH ZONE dispose déjà de chemins de publication. Cela ne vaut pas déploiement public de CERVEAU 2 : le runtime de ce dernier est une capacité serveur distincte.

## Éléments vérifiés

### GitHub
- Dépôt `lekmask/Cash-zone`, branche par défaut `main`.
- Le dépôt contient déjà l'interface d'agents, les politiques de gouvernance, les fonctions Edge d'orchestration, les scripts de tests et les adaptateurs Cloudflare.
- La workflow GitHub Pages `.github/workflows/deploy-pages.yml` ne publie qu'à la suite d'un déclenchement manuel (`workflow_dispatch`) depuis `main`. Les pull requests exécutent le build et les vérifications, mais ne publient pas.
- Les derniers contrôles qualité consultés le 6 décembre 2026 étaient terminés avec succès sur une branche de documentation. Cela ne prouve pas que le commit actuel de `main` ni le runtime CERVEAU 2 ont été testés ou publiés.
- Les migrations SQL locales sont plus nombreuses que les versions distantes ; les fichiers `remote-history.json` sont un instantané daté du 5 décembre et indiquent déjà dix migrations locales en attente à cette date. La liste Supabase en direct comporte depuis trois versions supplémentaires de gel/inspection qui ne sont pas identifiées comme fichiers SQL locaux correspondants. Les noms/versions aliasés et le checksum SQL doivent être réconciliés avant tout `apply`/push. Aucune migration n'a été appliquée pendant ce contrôle.

### Supabase
- Projet CASH ZONE accessible, état `ACTIVE_HEALTHY`, région `eu-west-3`.
- Des fonctions Edge sont actives, dont `owner-agent-worker`. Son code exige une session OWNER, AAL2, un contrôle de permission serveur et une inspection d'architecture avant de réserver une tâche.
- La liste distante consultée ne contient pas les fonctions `owner-agent-runtime`, `owner-agent-command` ni `owner-agent-scheduler`. Leur code existe dans le dépôt, mais leur présence dans le dépôt ne signifie pas qu'elles sont déployées.
- La configuration du worker existant contient un coupe-circuit serveur : si `OWNER_AGENT_ENABLED` n'est pas activé, il répond en indisponibilité et ne réserve pas de tâche. La valeur de ce secret/config n'a pas été lue ni exposée.
- L'advisor Supabase signale la protection contre les mots de passe compromis désactivée, ainsi que des avertissements de fonctions `SECURITY DEFINER` exécutables par `authenticated` et de politiques RLS permissives multiples. Ces alertes demandent une revue fonction par fonction ; aucune révocation globale n'est recommandée sans tests.

### Cloudflare
- Le compte Cloudflare connecté est accessible.
- Un Worker `cash-zone` existe déjà et son sous-domaine Workers.dev est activé. Plusieurs versions ont été publiées ; la dernière version consultée est la 182, datée du 5 décembre 2026.
- Les paramètres du Worker `cash-zone` ne montrent aucun binding.
- Aucune Queue Cloudflare et aucun namespace Durable Object n'ont été trouvés dans le compte lors de la lecture.
- Le Worker public existant ne doit pas être confondu avec le runtime CERVEAU 2. Les dossiers `cash-zone-owner-gateway` et `cash-zone-owner-scheduler` décrivent des composants séparés qui ne sont pas prouvés déployés.
- Le paramètre de compte Cloudflare indique que l'exigence 2FA du compte n'est pas activée. La sécurisation du compte doit précéder les déploiements sensibles.

## Écart de capacité simultanée

La fonction SQL `owner_agent_claim_task` existante comporte un plafond historique de deux tâches simultanées par compte OWNER. La cible de conception discutée est de vingt tâches métier simultanées au total, tous sous-agents et toutes équipes confondus. Cette cible n'est pas configurée ni testée.

Ne pas augmenter le plafond avant :
1. réconciliation des migrations et de la définition réelle de la fonction SQL ;
2. contrôle de concurrence atomique partagé entre tous les Workers ;
3. tests de concurrence, de reprise de bail, d'idempotence et de double livraison ;
4. vérification des quotas Cloudflare, Supabase et fournisseurs IA, et d'un budget maximal ;
5. activation progressive avec coupe-circuit et retour arrière.

Une Queue stocke/absorbe le backlog ; elle ne constitue pas à elle seule une limite métier globale. Le plafond de 20 doit être appliqué dans un mécanisme atomique côté serveur, pas seulement dans la configuration de concurrence d'un Worker.

## Architecture cible

- **CERVEAU 2** : orchestrateur central de CASH ZONE, sans privilège implicite.
- **Sous-agents spécialisés** : profils et permissions dédiés ; par défaut analyse seule.
- **Équipes de Workers** : consommateurs élastiques à la demande, bornés par un budget global de concurrence.
- **File centrale** : priorités, tentatives bornées, leases TTL, heartbeat, déduplication/idempotence, backpressure, dead-letter queue et audit append-only.
- **État et transactions** : Supabase/PostgreSQL comme source de vérité ; claims et finalisations atomiques.
- **Distribution** : Cloudflare Queues après création/configuration contrôlée ; Durable Objects seulement si un besoin de coordination/partitionnement est confirmé.
- **Sécurité** : secrets dans les coffres de plateforme, jamais dans le dépôt, le navigateur, les logs ou les rapports ; AAL2 OWNER pour les opérations d'administration ; contrôle de permission à chaque outil ; aucune écriture métier ou financière par défaut.
- **Déploiement** : environnements distincts, staging, canary, tests de santé, observabilité sans données sensibles et procédure de rollback.

## Plan de mise en service ordonné

1. **Réconciliation DB (bloquant)** : comparer la totalité des versions locales/distantes, identifier les alias, comparer les définitions SQL et checksums ; restaurer/valider un staging ; écrire une migration additive et idempotente pour le budget global.
2. **Durcissement sécurité (bloquant)** : activer MFA/2FA du compte Cloudflare ; examiner les avertissements Supabase et les permissions effectives ; vérifier l'isolation OWNER, AAL2, CORS, JWT et kill-switch.
3. **Runtime Supabase** : finaliser les dépendances partagées des fonctions runtime/command/scheduler ; déployer d'abord en staging ; vérifier que les fonctions de production sont protégées par JWT ou signature HMAC appropriée.
4. **Infrastructure Cloudflare** : créer la Queue et les consommateurs avec bindings explicitement documentés ; ne pas créer de Workers inactifs en nombre ; activer uniquement le nombre nécessaire, sous contrôle de concurrence et de coûts.
5. **Tests** : tests unitaires, politiques, migrations, tests d'intégration, charge graduelle (2, 5, 10, 20), crash/reprise, doublons, dead-letter, saturation et kill-switch.
6. **Publication** : déployer le runtime CERVEAU 2 sur un sous-domaine public dédié, sans exposer de routes d'administration anonymes ; publier l'interface uniquement après succès des tests et vérifier les endpoints de santé.
7. **Activation graduelle** : démarrer en mode consultatif, puis autoriser chaque outil après revue de permission. Ne jamais activer automatiquement les profils CONFIGURED/PLANNED.
8. **Exploitation** : tableaux de bord de backlog, concurrence, latence, retries, erreurs, coût et taux de succès ; alertes ; limites par équipe/fournisseur ; procédure d'arrêt immédiat.

## Limites de sécurité et de données

- Aucun secret, token, clé de service ou valeur de variable d'environnement n'est inclus dans ce document.
- Aucun portefeuille, solde, retrait, compte utilisateur ou donnée métier n'a été modifié.
- Aucun secret Supabase/Cloudflare n'a été lu.
- Aucun déploiement, migration de production, activation de Cron, création de Queue ou modification de permission n'a été effectué pendant le contrôle.
- Les fonctions IA restent consultatives/lecture seule jusqu'à ce que les autorisations d'outils soient vérifiées individuellement.

## Critères d'acceptation avant annonce « déployé publiquement »

- [ ] Historique DB local/distante réconcilié et staging validé.
- [ ] MFA/2FA du compte Cloudflare activée.
- [ ] Fonctions runtime/command/scheduler présentes en staging et tests d'authentification réussis.
- [ ] Queue, consommateurs et limites globales créés et testés.
- [ ] Le plafond global de 20 est appliqué atomiquement et validé par test de charge.
- [ ] Aucune clé secrète dans Git, bundle frontend, URL, logs ou sortie d'API.
- [ ] Tests de sécurité, idempotence, reprise, saturation et rollback réussis.
- [ ] URL publique dédiée répond correctement ; endpoints sensibles restent authentifiés.
- [ ] Monitoring, kill-switch et limites de coûts vérifiés.

## Sources de contrôle internes

- `docs/AI-AGENT-GOVERNANCE.md`
- `docs/AI-AGENT-PERMISSION-AUDIT-2026-12-05.md`
- `cloudflare/cash-zone-owner-gateway/README.md`
- `cloudflare/cash-zone-owner-scheduler/README.md`
- `supabase/functions/owner-agent-worker/index.ts`
- `supabase/functions/owner-agent-runtime/index.ts`
- `supabase/functions/owner-agent-command/index.ts`
- `supabase/functions/owner-agent-scheduler/index.ts`
- `supabase/migrations/20261203025402_owner_agent_atomic_task_leases.sql`
- `supabase/migrations/20261205240000_owner_agent_orchestration_runtime.sql`
- `supabase/migrations/20261205280000_reconcile_agent_manifest_registry.sql`

---
**État final du contrôle :** socle partiel existant ; déploiement public spécifique CERVEAU 2 non démontré ; mise en production bloquée par dérive des migrations, infrastructure Queue/DO absente, fonctions runtime manquantes et durcissement du compte Cloudflare à effectuer.
