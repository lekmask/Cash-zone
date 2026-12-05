# CASH ZONE CLOUD — Audit technique initial

Date : 5 décembre 2026  
Dépôt de référence : `lekmask/Cash-zone`  
Projet Supabase : `gsybqmxspsuvtypmhtwr`  
Branche de travail documentaire : `docs/cash-zone-cloud-v2-audit-2026-12-05`

## 1. Périmètre et méthode

Audit en lecture seule des éléments disponibles via GitHub, Supabase, Cloudflare et Vercel. Aucun compte, rôle, solde, transaction, secret, paramètre métier, migration ou ressource de production n'a été modifié. Les tests nécessitant une session utilisateur, Telegram réel, un appareil iPhone, un prestataire externe ou des secrets ne sont pas déclarés réussis.

## 2. Synthèse exécutive

**Décision : NO-GO pour réactivation commerciale complète. GO pour poursuivre la stabilisation en environnement contrôlé.**

| Domaine | État observé | Décision |
|---|---|---|
| Code source | React 19 + Vite, dépôt GitHub existant | Conserver, ne pas reconstruire |
| CI / GitHub Pages | Des workflows de build, smoke tests et publication ont réussi sur le commit examiné dans l'historique | Secours publié ; recette fonctionnelle mobile à refaire |
| Vercel | Un déploiement récent en erreur ; un déploiement antérieur READY et alias de production existants | Diagnostiquer la cause, ne pas remplacer le domaine |
| Cloudflare Worker `cash-zone` | Version 130 déployée à 100 %, mais paramètres Worker sans bindings | Vérifier le rôle du Worker et son intégration avant de le déclarer backend |
| Supabase | Projet existant, migrations distantes listées, RLS activé sur les tables publiques | Conserver le projet et les données |
| Edge Functions | 11 fonctions actives listées ; `memory-cloud` absente | Vérifier contrats, JWT, secrets et appels |
| Sécurité SQL | 16 tables RLS sans policy signalées ; 32 fonctions SECURITY DEFINER accessibles à authenticated signalées | Audit fonction par fonction, aucune révocation globale |
| Portefeuilles | 3 lignes wallets en public contre 6 dans la sauvegarde ; 4 transactions dans chaque inventaire | Rapprochement prudent avant toute restauration |
| Agents IA | Registre 56 agents, 618 attributions, 27 liens assistant, 1 tâche et 2 messages | Gouvernance présente ; exécution autonome réelle à prouver |
| Mémoire IA | Index documentaire GitHub présent ; connexion automatique des agents non implémentée | Concevoir une mémoire privée et versionnée |
| Blomp | Écran expérimental ; fonction Edge absente ; transferts désactivés | Ne pas activer avant validation API, quotas, sécurité et restauration |
| Telegram | Fonctions telegram-auth et link-owner-telegram actives ; 1 liaison OWNER en base | Tester initData, liaison, expiration, rejeu et BotFather |
| Paiements / poker réel | Dépendances contractuelles et réglementaires non validées | Garder désactivés |

## 3. Constatations détaillées

### 3.1 Déploiements
- Le dépôt contient `wrangler.jsonc` avec des assets statiques issus de `dist`.
- Les paramètres du Worker interrogés ne déclarent aucun binding.
- La version Worker 130 est répartie à 100 % du trafic selon l'API Cloudflare.
- Vercel expose un déploiement récent en état ERROR et un déploiement de production antérieur en état READY.
- GitHub Pages dispose d'une publication réussie dans l'historique CI. L'ouverture de l'URL depuis l'outil de consultation n'a pas pu être confirmée ; ne pas assimiler succès CI et recette sur iPhone.

**Action :** identifier le pipeline canonique, le commit réellement servi, les variables de build et la destination des routes ; choisir un domaine principal après recette.

### 3.2 Supabase et migrations
- Le projet Supabase existant répond aux inventaires.
- 48 migrations distantes sont listées à la date de l'audit.
- Tables publiques exposées : RLS activé selon l'inventaire.
- La sauvegarde `cashzone_backup_20261204_01` contient des copies des tables ; le schéma de sauvegarde n'a pas RLS. Il doit rester non exposé aux rôles API publics.
- 16 tables publiques sont signalées par l'advisor comme ayant RLS sans policy. L'absence de policy bloque normalement l'accès direct par ces rôles, mais peut être intentionnelle si l'accès passe exclusivement par des RPC contrôlées.
- 32 fonctions SECURITY DEFINER sont signalées exécutables par authenticated. Certaines peuvent être nécessaires à l'application ; leur corps, leurs contrôles d'identité, leurs grants, leurs search_path et leurs effets doivent être examinés individuellement.
- Plusieurs fonctions sensibles concernent OWNER, wallets, poker, retraits, récompenses et missions. Aucun test d'autorisation multi-comptes n'a été exécuté dans cet audit.

**Action :** comparer migrations locales/distantes ; examiner chaque policy, grant et fonction privilégiée ; exécuter des tests d'accès USER/OWNER avec comptes de test dédiés.

### 3.3 Intégrité des portefeuilles
- Inventaire agrégé : 3 wallets actifs et 6 wallets dans la sauvegarde.
- Les trois wallets supplémentaires sont associés à des profils qui existent dans la base active, selon le contrôle précédent.
- Les inventaires de transactions donnent 4 lignes dans chaque environnement.
- Ces chiffres ne suffisent pas à déterminer si la sauvegarde est plus récente, si des lignes ont été déplacées ou si un historique a été modifié.

**Action :** comparer les clés, dates, types, références de ledger, transactions et soldes ligne par ligne en lecture seule ; produire un rapport de rapprochement signé. Ne rien restaurer avant validation.

### 3.4 Fonctions serveur et intégrations
Les fonctions actives listées sont : prediction-agent, owner-architecture-inspector, ai-permission-control, owner-control-agent, ayet-rewards, private-chat, telegram-auth, link-owner-telegram, owner-agent-worker et integration-control-agent — soit 10 noms dans la réponse d'inventaire, malgré un total antérieurement rapporté de 11. Ce différentiel doit être réconcilié ; ne pas publier un compte contradictoire. La fonction `memory-cloud` n'apparaît pas dans la liste.

Les statuts ACTIVE et les numéros de version prouvent la présence d'un déploiement, pas le succès de chaque opération métier. Les fonctions publiques sans vérification JWT doivent être vérifiées pour authentification interne, HMAC, limitation de débit et anti-rejeu.

### 3.5 Agents IA et mémoire
Le registre et les autorisations sont présents, mais la présence de rôles ne prouve pas l'existence de processus autonomes actifs. Les agents doivent avoir des contrats d'outils, quotas, journaux, sous-agents, tâches idempotentes, verrous, checkpoints et approbations humaines adaptées au risque.

La mémoire documentaire GitHub est publique : elle ne peut contenir que des informations non sensibles. La mémoire personnelle OWNER et les mémoires individuelles des agents nécessitent un stockage privé, cloisonné, chiffré et régi par des droits. Blomp peut être un stockage de fichiers, pas le moteur d'exécution ni la base transactionnelle.

### 3.6 Authentification et interface
- Le client Supabase refuse les URLs non HTTPS, les placeholders et les clés service_role / sb_secret.
- React possède une Error Boundary de premier niveau.
- Le code initialise Telegram WebApp, mais le commentaire indique que l'initData n'est pas échangé ici contre une session ; la vérification serveur reste à démontrer bout en bout.
- Le projet contient un parcours OWNER distinct et des passkeys expérimentales ; ne pas confondre passkey et exigence MFA AAL2.
- Les variables de redirection et fournisseurs OAuth doivent être contrôlées pour chaque domaine.

## 4. Risques classés

| Priorité | Risque | Mesure |
|---|---|---|
| P0 | Écart des wallets entre actif et sauvegarde | Rapprochement avant toute restauration |
| P0 | RPC SECURITY DEFINER et policies non auditées | Audit de chaque fonction, grant et policy |
| P0 | Domaine / déploiement canonique incertain | Commit et URL de production identifiés |
| P0 | OWNER / Telegram pas validé de bout en bout | Tests d'identité, AAL2, initData et refus USER |
| P1 | Worker sans bindings | Vérifier s'il sert seulement les assets ou doit héberger des API |
| P1 | Mémoire partagée non intégrée | Conception privée, indexation et tests de cloisonnement |
| P1 | Blomp non opérationnel | Contrat S3, quotas, chiffrement et restauration |
| P1 | Agents déclarés mais autonomie non démontrée | Tests d'exécution et permissions |
| P2 | Fonctionnalités partenaires non connectées | Contrats, callbacks signés et rapprochement |
| P2 | Applications natives absentes | Après stabilisation du client Telegram/web |

## 5. Plan de correction

### Phase A — Sauvegarde et preuve
1. Confirmer l'existence, la date et l'intégrité de la sauvegarde.
2. Tester une restauration dans un environnement isolé gratuit, si disponible.
3. Produire le rapprochement wallets/transactions.
4. Capturer les versions de code, fonctions, migrations et déploiements.

### Phase B — Sécurité
1. Auditer les 32 fonctions SECURITY DEFINER individuellement.
2. Auditer les 16 tables RLS sans policy et confirmer l'accès prévu.
3. Vérifier les grants PUBLIC/anon/authenticated et les search_path.
4. Tester USER vs OWNER, AAL2 et accès inter-comptes.
5. Contrôler les secrets sans jamais les afficher.

### Phase C — Application et déploiement
1. Corriger le pipeline de build / publication en branche dédiée.
2. Vérifier les variables Supabase et redirections Auth.
3. Vérifier le Worker statique et les routes API réellement nécessaires.
4. Tester le domaine principal, le secours, Telegram et les appareils.
5. Prévoir rollback et surveillance.

### Phase D — Agents et mémoire
1. Stabiliser le Contremaître IA et son registre.
2. Connecter les assistants de chaque spécialiste.
3. Ajouter une mémoire privée cloisonnée, une mémoire partagée non sensible et une mémoire d'exécution.
4. Autoriser les audits croisés et propositions d'amélioration ; soumettre toute mutation risquée à approbation.
5. Ajouter un gestionnaire multi-comptes Blomp sans limite logicielle arbitraire, avec quotas et limites fournisseur affichés.

### Phase E — Modules métier
Activer progressivement les missions, roue, vidéos partenaires, parrainage, cadeaux et retraits après tests de ledger, idempotence, contrats et conformité. Garder les paiements réels et poker réel désactivés jusqu'à validation réglementaire et contractuelle.

## 6. Critères de GO
- aucun écart de données inexpliqué ;
- sauvegarde restaurée en environnement isolé ;
- aucune faille critique ou élevée non traitée ;
- tests USER/OWNER et isolation réussis ;
- connexion OWNER confirmée sur le domaine de production et Telegram ;
- build et smoke tests réussis sur le commit publié ;
- parcours iPhone validé ;
- chaque module externe porte un statut exact : non connecté, test, actif ;
- coûts additionnels nuls, sans dépassement payant ;
- rollback documenté et testable.

## 7. Limites de cet audit
Cet audit est un état technique initial, pas une certification de sécurité, un audit juridique, une validation comptable ou une recette utilisateur complète. Les secrets, données personnelles et soldes individuels n'ont pas été affichés. Les tests d'authentification nécessitant des comptes réels et l'accès iPhone/Telegram n'ont pas été simulés.
