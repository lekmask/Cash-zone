# CASH ZONE — Métiers, rôles et permissions des agents

## Autorité et hiérarchie

1. **OWNER ROOT** : seule autorité humaine finale. Accorde les permissions, approuve les opérations sensibles et peut désactiver tout agent.
2. **Chef d’orchestre des tâches** (`automation`) : agent classique déterministe, responsable de la file et de la distribution. Il ne peut pas augmenter ses droits ni ceux d'un autre agent.
3. **Spécialistes IA** : analysent leur domaine, produisent des preuves, risques et plans d'action. Ils sont consultatifs et en lecture seule tant qu'un outil d'exécution n'est pas raccordé à un contrôle de permission.
4. **Agents classiques** : automates déterministes qui exécutent uniquement des contrôles ou workflows préapprouvés. Ils ne prennent pas de décision financière ni juridique.
5. **Validation humaine** : les opérations sensibles restent soumises à une approbation OWNER distincte, même si un agent possède un droit général.

## Direction et hiérarchie

- **OWNER ROOT** : autorité humaine finale.
- **Contremaître CASH ZONE** (`owner-control-agent`) : Directeur général IA et chef de projet ; il reçoit les demandes OWNER, priorise les travaux et coordonne les spécialistes.
- **Contremaître adjoint CASH ZONE** (`deputy-foreman`) : Directeur des opérations IA adjoint ; il seconde le Contremaître principal et lui rend compte directement.
- **20 spécialistes IA métier** : chacun est assisté par un adjoint IA dédié et rend compte au Contremaître adjoint.
- **7 agents classiques** : chacun dispose également d’un adjoint IA dédié ; leurs rapports passent par le Contremaître adjoint.
- **27 adjoints IA métier** : un pour chacun des 20 spécialistes IA et des 7 agents classiques ; chacun est lié explicitement à son agent principal (`assistant_of`) et superviseur direct `deputy-foreman`.
- **Circuit de rapport** : agent principal et adjoint IA (second avis indépendant en parallèle) → Contremaître adjoint → Contremaître CASH ZONE → OWNER ROOT. Un adjoint ne prétend pas avoir relu le rapport du principal si ce contenu ne lui a pas été transmis.

## Répertoire des métiers

Le manifeste contient désormais 58 rôles déclarés : 1 Contremaître principal, 1 Contremaître adjoint, 22 spécialistes IA métier (dont le Cartographe transversal et l’Agent de stratégie), 7 agents classiques et 27 adjoints IA dédiés. Les adjoints IA sont des rôles configurés, pas des processus autonomes déjà déployés. Le manifeste relie chaque adjoint à son agent principal via `assistant_of`. La migration `20261203062651_ai_agent_assistant_links.sql` persiste ce lien dans `public.ai_agent_assistant_links` pendant la synchronisation OWNER/AAL2 ; leur `supervisor_key` pointe vers `deputy-foreman`.

| Type | Nom métier | Spécialité | État du runtime | Mode |
|---|---|---|---|---|
| IA | **Architecture plateforme** | Directeur technique de plateforme | CONFIGURED | Consultatif, lecture seule |
| IA | **Agent de stratégie CASH ZONE** | Stratégie produit, technique, priorisation, risques et feuille de route | CONFIGURED | Consultatif, lecture seule |
| IA | **Cartographe et auditeur du système CASH ZONE** | Inventaire transversal serveur, dépôt, dépendances, PR, CI et prestataires | CONFIGURED | Consultatif, lecture seule |
| IA | **Architecture PostgreSQL** | Architecte bases de données | CONFIGURED | Consultatif, lecture seule |
| IA | **Sécurité Supabase et RLS** | Responsable sécurité applicative | CONFIGURED | Consultatif, lecture seule |
| IA | **Files et orchestration** | Ingénieur orchestration et files de tâches | CONFIGURED | Consultatif, lecture seule |
| IA | **GitHub et qualité du code** | Ingénieur Git et qualité du code | CONFIGURED | Consultatif, lecture seule |
| IA | **CI et automatisation** | Ingénieur CI/CD | CONFIGURED | Consultatif, lecture seule |
| IA | **Documentation et références** | Responsable documentation technique | CONFIGURED | Consultatif, lecture seule |
| IA | **Interface Web et mobile** | Designer UX et développeur frontend | CONFIGURED | Consultatif, lecture seule |
| IA | **Telegram Mini App** | Ingénieur Telegram Mini App | CONFIGURED | Consultatif, lecture seule |
| IA | **Portefeuilles et comptabilité** | Contrôleur financier et comptable | CONFIGURED | Consultatif, lecture seule |
| IA | **Missions, vidéos et récompenses** | Responsable missions et récompenses | CONFIGURED | Consultatif, lecture seule |
| IA | **Parrainage et commissions** | Responsable parrainage et croissance | CONFIGURED | Consultatif, lecture seule |
| IA | **Poker et conformité** | Responsable conformité jeux et poker | CONFIGURED | Consultatif, lecture seule |
| IA | **Cloudflare et edge** | Ingénieur Cloudflare et edge | CONFIGURED | Consultatif, lecture seule |
| IA | **Vercel et hébergement** | Ingénieur hébergement et déploiement | CONFIGURED | Consultatif, lecture seule |
| IA | **Google Cloud et IAM** | Ingénieur Google Cloud et IAM | CONFIGURED | Consultatif, lecture seule |
| IA | **Intégrations et contrats API** | Ingénieur intégrations et API | CONFIGURED | Consultatif, lecture seule |
| IA | **Anti-fraude et abus** | Analyste risques et anti-fraude | CONFIGURED | Consultatif, lecture seule |
| IA | **Tests et validation** | Ingénieur QA et validation | CONFIGURED | Consultatif, lecture seule |
| IA | **Agent éclaireur commercial** | Analyste partenariats et revenus | CONFIGURED | Consultatif, lecture seule |
| Classique | **Chef d’orchestre des tâches** | Responsable orchestration opérationnelle | PLANNED | Déterministe, périmètre métier |
| Classique | **Contrôleur de Pull Requests** | Contrôleur qualité des Pull Requests | ACTIVE | Déterministe, périmètre métier |
| Classique | **Technicien CI et tests** | Technicien intégration continue | ACTIVE | Déterministe, périmètre métier |
| Classique | **Vérificateur de migrations** | Auditeur de migrations SQL | CONFIGURED | Déterministe, périmètre métier |
| Classique | **Contrôleur de publication** | Contrôleur de release et de déploiement | ACTIVE | Déterministe, périmètre métier |
| Classique | **Gardien des webhooks partenaires** | Contrôleur technique des callbacks partenaires | PLANNED | Déterministe, périmètre métier |
| Classique | **Sentinelle de sécurité** | Scanner de sécurité automatisé | ACTIVE | Déterministe, périmètre métier |

**Statuts :**
- `ACTIVE` : automatisation ou workflow correspondant déjà présent et vérifié dans le dépôt.
- `CONFIGURED` : métier, consignes et permissions définis, mais runtime dédié non vérifié ou non déployé.
- `PLANNED` : code/runtime nécessaire pas encore déployé.
- `DISABLED` : désactivé par OWNER.

Ces statuts décrivent l'état du code et du runtime connu, pas une promesse de disponibilité 24/7.

### Règles des adjoints

Chaque adjoint IA reprend uniquement les compétences d'analyse et de contrôle de son métier principal. Il peut lire les éléments autorisés, vérifier les preuves et produire un rapport. Il ne reçoit aucun droit d'écriture métier, de déploiement, de dépense ou d'administration. Les agents classiques gardent leur mode déterministe ; leur adjoint IA ne peut pas modifier ni piloter leurs exécutions.

## Profils de permissions

### IA spécialiste — `ai_specialist_readonly`
Droits initiaux :
- `roles.read`, `audit.read`
- `web.search`, `web.fetch`, `network.allowlisted`
- `files.read`, `tools.catalog.read`, `tools.invoke.read`
- `models.select`, `data.classify`
- `memory.read.own`, `memory.write.own`

Ces permissions n'autorisent ni l'écriture de code, ni les modifications de base, ni les messages externes, ni les opérations financières. Les appels d'outils ne deviennent effectifs que si le runtime applique le contrôle serveur avant chaque action.

### Chef d’orchestre — `workflow_orchestrator`
Droits initiaux :
- `workflow.run` uniquement pour les workflows préapprouvés
- lecture des journaux, catalogue d'outils et appels explicitement read-only
- mémoire privée de l'agent uniquement

Il ne peut pas modifier un workflow, merger une PR, déployer en production ou toucher à des soldes.

### Agents classiques de contrôle
Droits initiaux strictement limités à :
- lecture des fichiers autorisés ;
- lecture du catalogue et appels read-only ;
- consultation des journaux ;
- exécution de workflows CI approuvés uniquement pour les profils explicitement listés.

Le contrôleur de PR peut commenter une revue via son workflow GitHub, mais ne peut pas merger. Le contrôleur de publication vérifie un déploiement, mais ne peut pas le déclencher en production.

## Permissions interdites par défaut

Aucun agent ne reçoit automatiquement :
- `identity.manage`, `roles.assign`, `permissions.grant`, `policy.edit` ;
- `memory.read.shared`, `memory.write.shared`, `memory.read.private`, `memory.export`, `memory.delete` ;
- `web.submit`, `messages.read`, `messages.send`, `files.write`, `files.share` ;
- `tools.invoke.write`, `code.run.host`, `network.unrestricted`, `workflow.edit` ;
- `secrets.read`, `secrets.use.scoped`, `billing.spend` ;
- `deploy.production`, `system.restart`, `system.delete`.

Les permissions à risque élevé ou critique nécessitent une demande, une approbation OWNER fraîche AAL2, une portée précise et une durée limitée. Une permission permanente globale ne doit jamais être accordée pour simplifier le travail.

## Contrôle technique

- Source des métiers : `supabase/functions/_shared/owner-agent-domains.json`.
- Registre, catalogue et attributions : migration `20261203062635_ai_agent_governance.sql`.
- Contrôle serveur : RPC `owner_can_agent_perform` via `requireAgentPermission`.
- API OWNER : Edge Function `ai-permission-control` v2 ; lecture réservée à OWNER avec JWT valide, modifications protégées par une session AAL2 récente.
- Journal d'audit : `ai_permission_audit`.
- Le navigateur ne possède aucun accès direct aux tables de gouvernance.
- Toute erreur du contrôle d'autorisation bloque l'action (fail closed).

## Déploiement restant

## État de production vérifié — 3 décembre 2026

Les migrations de gouvernance sont appliquées sur le projet Supabase actif. Le registre contient **56 rôles**, **27 liens principal/adjoint** et **618 attributions de permissions**. Aucun droit nécessitant une approbation spéciale ni aucun droit interdit (secrets, dépenses, déploiement production, suppression système, réseau illimité, mémoire privée, écriture arbitraire) n'est accordé.

Edge Functions déployées :
- `ai-permission-control` v2 — lecture du registre OWNER et synchronisation des permissions.
- `owner-architecture-inspector` v4 — inspection et synchronisation des 48 spécialistes/adjoints.
- `owner-control-agent` v19 — coordination des spécialistes, maximum 12 rôles par demande et 3 adjoints.
- `owner-agent-worker` v2 — worker déployé, mais il reste bloqué par le statut PLANNED du rôle `automation`.

Statuts réels :
- 50 rôles IA : CONFIGURED. Ce sont des profils spécialistes/adjoints invoqués par le Contremaître, pas 49 processus autonomes.
- 4 agents classiques ACTIVE : `ci-runner`, `pr-reviewer`, `release-validator`, `security-sentinel`.
- 1 agent classique CONFIGURED : `migration-auditor`.
- 2 agents classiques PLANNED : `automation`, `webhook-guardian`.

**Dernière activation OWNER requise :** le registre de permissions est déjà en base, mais `owner_agent_specialists` contient encore 0 entrée. Le bouton OWNER « Synchroniser et inspecter » remplit ce registre depuis le manifeste après authentification AAL2. Le compte OWNER a actuellement 0 facteur MFA vérifié ; il faut d'abord activer le MFA (TOTP) dans Supabase Authentication. La consultation du registre reste possible avec une session OWNER valide, mais la synchronisation et toute modification des droits sont bloquées sans AAL2 récent.

Les versions de migration locales sont alignées sur l'historique Supabase ; cinq versions historiques distantes sont reliées explicitement à leurs fichiers SQL locaux via `remote-history.json`.


## Cartographe transversal — 4 décembre 2026

Le spécialiste `system-cartographer` est désormais déclaré dans `supabase/functions/_shared/owner-agent-domains.json`. Il est rattaché à `deputy-foreman`, utilise `ai_specialist_readonly` et reste consultatif. Le déploiement du manifeste ne prouve pas à lui seul sa synchronisation dans `owner_agent_specialists`, son invocation réelle ni sa capacité à inspecter tous les fournisseurs distants. Ces étapes exigent une inspection OWNER authentifiée AAL2 et des connecteurs/API explicitement autorisés. Jusqu'à preuve d'exécution, son état est `CONFIGURED`, pas `ACTIVE`.
