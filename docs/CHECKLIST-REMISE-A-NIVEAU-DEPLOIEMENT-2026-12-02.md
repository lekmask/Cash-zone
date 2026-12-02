# CASH ZONE — Checklist de remise à niveau, migration et mise en production

Date de contrôle : 2026-12-02  
Dépôt : `lekmask/Cash-zone`  
Branche de travail : `fix/root-files-audit-2026-12-02`  
Projet Supabase : `cash-zone` (`gsybqmxspsuvtypmhtwr`, `eu-west-3`)  
Projet Google Cloud : `scenic-edition-516510-v4`

## Règles d'exécution

- Ne jamais exécuter `supabase/setup.sql` sur une base déjà initialisée.
- Ne pas définir `CASH_ZONE_MIGRATIONS_RECONCILED=true` avant une réconciliation vérifiée et revue.
- Ne pas rejouer une migration déjà présente dans l'historique distant.
- Sauvegarde vérifiée et procédure de restauration requises avant toute migration de production.
- Aucun changement des soldes, comptes, rôles OWNER, données utilisateurs ou statuts de retrait pendant les tests.
- Déploiement frontend seulement après validation CI et fusion contrôlée vers `main`.
- Déploiement Edge Functions seulement après comparaison source locale / source distante, revue des secrets et tests de non-régression.
- Poker en argent réel et paiements réels restent désactivés pour la France tant que les validations réglementaires et le partenaire autorisé ne sont pas confirmés.

## Tableau de bord

| Domaine | État | Résultat / action |
|---|---|---|
| Dépôt GitHub | Vérifié | Branche d'audit accessible, droits push disponibles |
| CI précédent | Réussi | Run 46962853369 : 9/9 étapes réussies sur le commit précédent |
| Supabase | Vérifié | Projet `ACTIVE_HEALTHY`, PostgreSQL 17 |
| Historique des migrations | Bloquant | 26 migrations distantes ; les versions locales ne correspondent pas toutes aux versions distantes |
| RLS | Partiellement vérifié | RLS activé sur les tables publiques examinées ; tests d'isolation entre deux comptes encore nécessaires |
| Fonctions SECURITY DEFINER | À revoir | 27 avertissements Supabase ; plusieurs fonctions ont des contrôles OWNER/auth côté serveur, mais revue de grants fonction par fonction nécessaire |
| Auth | À améliorer | Protection des mots de passe compromis désactivée |
| Edge Functions | Inventoriées | 6 fonctions actives ; les sources locales doivent être comparées aux versions déployées avant tout redéploiement |
| Frontend | CI précédent réussi | Nouveau run à vérifier après fusion vers main |
| GitHub Pages | Non déployé depuis cette branche | Workflow ne publie que sur main ou dispatch main |
| Google Cloud | À vérifier | Le projet est connu ; aucun déploiement infra n'a été exécuté pendant cette phase |
| Paiements / poker réel | Bloqué volontairement | Configuration FR : real_money_poker_enabled=false, legal_review_required=true, age_verification_required=true, kyc_required=true |

## 1. Dépôt, dépendances et qualité

- [x] Vérifier le dépôt, la branche et les droits d'accès.
- [x] Vérifier la présence de `package.json` et `package-lock.json`.
- [x] Vérifier la version Node attendue : `>=22.12.0`.
- [x] Vérifier le pipeline qualité existant : installation, audit npm, build Vite, contrôles UX et assets.
- [ ] Relancer CI après le dernier commit documentaire et vérifier le run associé.
- [ ] Examiner les dépendances obsolètes et vulnérabilités résiduelles après le rapport `npm audit`.
- [ ] Épingler les actions GitHub tierces à des SHA vérifiés après contrôle des versions amont.
- [ ] Vérifier les fichiers ZIP volumineux présents à la racine et décider s'ils doivent rester versionnés ; ne pas les supprimer sans décision.
- [ ] Vérifier l'absence de secrets dans l'historique Git, les artefacts et les journaux CI.

## 2. Supabase : base, sécurité et authentification

- [x] Vérifier que le projet est actif et que PostgreSQL répond.
- [x] Inventorier les tables publiques et l'état RLS.
- [x] Identifier six tables RLS sans politique : `ayet_reward_events`, `integration_admin_audit`, `integration_admin_operations`, `prediction_agent_usage`, `private_chat_usage`, `telegram_accounts`.
- [ ] Confirmer que ces six tables ne sont accessibles qu'aux rôles et services attendus via grants SQL et Data API.
- [ ] Tester avec deux comptes jetables : aucune lecture ni modification croisée de profils, portefeuilles, transactions, retraits, commandes cadeau ou données Telegram.
- [ ] Tester que le rôle standard ne peut pas modifier `profiles.role`, soldes, KYC, âge, pays ou transactions.
- [ ] Tester les fonctions OWNER avec un JWT non-OWNER ; résultat attendu : refus.
- [ ] Revoir les 27 fonctions SECURITY DEFINER une par une. Ne pas révoquer en bloc : certaines RPC sont nécessaires à l'application et plusieurs contrôlent le rôle OWNER dans leur corps.
- [ ] Examiner les politiques permissives multiples et les optimiser seulement après tests de non-régression.
- [ ] Activer la protection contre les mots de passe compromis dans Supabase Auth après validation du parcours de changement de mot de passe.
- [ ] Vérifier les durées de session, MFA/AAL2 sur opérations OWNER sensibles, révocation et récupération de compte.
- [ ] Vérifier les vues, fonctions, triggers, Storage buckets et grants sur tous les schémas exposés.
- [ ] Refaire les advisors sécurité/performance/health après chaque correction DDL.

## 3. Migrations — blocage avant production

### État observé

- Historique distant : 26 versions enregistrées dans Supabase.
- Le dépôt contient 26 fichiers SQL, mais plusieurs fichiers locaux ont des préfixes courts (`001_...` à `020_...`) au lieu des versions timestamp de l'historique distant.
- Le fichier local `020_private_chat_owner_quota.sql` correspond au nom distant `private_chat_owner_quota`, mais l'historique distant l'enregistre en version `20261202034515`.
- Les fichiers `20261202090000_secure_poker_entrypoints.sql` et `20261202090100_require_auth_for_missions_and_gifts.sql` ne portent pas les versions distantes observées `20261202075556` et `20261202075627`.
- Le script `scripts/supabase-push.sh` contient donc une barrière explicite qui bloque le push tant que la réconciliation n'est pas approuvée. Cette protection doit rester active.

### Procédure obligatoire

- [x] Comparer les inventaires de fichiers et l'historique distant.
- [ ] Établir une table exhaustive version distante ↔ fichier local ↔ nom ↔ SHA-256 du SQL.
- [ ] Comparer le contenu de chaque migration locale à la définition réelle du schéma distant ; détecter les migrations déjà appliquées sous un autre numéro.
- [ ] Repérer les DDL destructifs : DROP, TRUNCATE, DELETE, réinitialisation de données, remplacement de fonctions, modifications de contraintes et changements de grants.
- [ ] Produire une migration de réconciliation non destructive uniquement si nécessaire.
- [ ] Tester l'ensemble sur un projet Supabase de staging cloné/restauré, jamais directement en production en premier.
- [ ] Vérifier la sauvegarde et tester la restauration.
- [ ] Exécuter un dry-run/plan et faire relire le SQL.
- [ ] Appliquer les migrations en petites étapes, avec vérification après chacune.
- [ ] Vérifier l'historique distant et les advisors après chaque étape.

**Interdiction temporaire :** aucun `supabase db push`, aucun `apply_migration`, aucun `supabase/setup.sql` et aucun `supabase/verify-repair.sql` en production avant clôture des étapes ci-dessus. L'historique local/distant n'est pas encore réconcilié ; une application globale pourrait rejouer des opérations et endommager les données.

## 4. Edge Functions et agents IA

Fonctions actives observées : `ayet-rewards`, `owner-control-agent`, `integration-control-agent`, `prediction-agent`, `telegram-auth`, `private-chat`.

- [x] Inventorier les six fonctions actives et leurs paramètres `verify_jwt`.
- [ ] Comparer le code local à la version déployée (version et hash) pour chaque fonction.
- [ ] Tester les réponses 401/403 sans JWT et avec JWT invalide sur les fonctions JWT protégées.
- [ ] Tester le rôle OWNER et l'AAL2 sur les opérations d'intégration.
- [ ] Tester quotas, limites de taille, validation d'entrées, erreurs fournisseur et protection anti-abus.
- [ ] Tester les signatures Telegram et AYET invalides/expirées dans un environnement de test, sans déclencher de crédit réel.
- [ ] Vérifier les secrets requis côté serveur, sans les afficher dans les logs ni les commits.
- [ ] Déployer les fonctions uniquement si le hash local est revu et si le changement est compatible.

## 5. Frontend, UX et plateformes

- [ ] Vérifier les parcours signup/login, réinitialisation mot de passe et liaison Telegram.
- [ ] Vérifier l'affichage iPhone, Android, tablette et desktop.
- [ ] Tester chaque route et chaque action : Accueil, Missions, Vidéos, Casino démo, Parrainage, Portefeuille, Profil, cadeaux et espace OWNER.
- [ ] Vérifier états de chargement, erreurs réseau, absence de données, accessibilité clavier et lecteurs d'écran.
- [ ] Vérifier qu'aucune clé `service_role` / `sb_secret` n'est embarquée dans le bundle Vite.
- [ ] Vérifier l'URL de base et le chemin GitHub Pages `/Cash-zone/`.
- [ ] Tester Telegram Mini App dans un vrai client Telegram avec `@Agent_cashbot`.
- [ ] Préparer Capacitor iOS/Android seulement après stabilisation de l'application web.

## 6. Portefeuille, récompenses et conformité

- [x] Confirmer que la configuration française bloque le poker en argent réel.
- [x] Confirmer les exigences de revue juridique, âge et KYC pour la France.
- [ ] Tests de calcul avec fixtures : conversions, commissions OWNER, récompenses, remboursements et arrondis.
- [ ] Vérifier idempotence des callbacks et protections anti-double crédit.
- [ ] Vérifier rapprochement transactionnel et journal immuable des mouvements.
- [ ] Tester retraits uniquement en environnement fictif, sans transfert bancaire.
- [ ] Confirmer les conditions AYET et autres fournisseurs, anti-fraude et chargebacks.
- [ ] Obtenir validation juridique et partenaire autorisé avant tout argent réel ou poker en France.

## 7. Google Cloud et infrastructure

- [ ] Vérifier les rôles IAM effectifs, comptes de service, principe du moindre privilège et comptes inutilisés.
- [ ] Vérifier Workload Identity Federation GitHub Actions et les conditions de confiance du dépôt/branche.
- [ ] Vérifier APIs activées, budgets, alertes coûts, journaux et politique de rétention.
- [ ] Exécuter Terraform fmt/validate/plan en lecture seule ; ne pas appliquer sans plan relu.
- [ ] Vérifier Cloud Run / secrets / réseau seulement si ces services sont effectivement utilisés.
- [ ] Ne pas accorder Owner/Editor au compte humain ou aux workflows pour contourner un défaut IAM.

## 8. Déploiement

### Frontend GitHub Pages

- [ ] Relancer le pipeline sur la branche de travail.
- [ ] Ouvrir une Pull Request vers `main`.
- [ ] Exiger CI vert et revue du diff.
- [ ] Fusionner vers `main` après validation.
- [ ] Vérifier le workflow Pages et l'URL publique après déploiement.
- [ ] Contrôler les routes, assets, console navigateur et connexion Supabase.

### Supabase

- [ ] Finir la réconciliation des migrations et le staging.
- [ ] Sauvegarde vérifiée + plan de restauration.
- [ ] Déployer les Edge Functions uniquement après comparaison de sources et vérification des secrets.
- [ ] Appliquer les migrations validées en séquence contrôlée.
- [ ] Vérifier Auth, RLS, RPC, Storage, logs et advisors après déploiement.

### Google Cloud

- [ ] Valider le plan Terraform.
- [ ] Revoir IAM et coûts.
- [ ] Appliquer seulement les ressources explicitement approuvées et nécessaires.

## Décision de mise en production

**État actuel : NO-GO pour migration globale et déploiement global de production.**

Raisons :
1. Historique local et distant des migrations non réconcilié.
2. Pas de preuve de sauvegarde/restauration de production dans cette session.
3. Pas de tests croisés avec deux comptes de test.
4. 27 avertissements SECURITY DEFINER à trier ; ne pas les corriger par révocation globale.
5. Le workflow Pages publie depuis `main`, pas depuis la branche d'audit.
6. Les Edge Functions locales doivent être comparées aux versions réellement déployées.

**GO possible par étapes :** CI et build → PR → staging → tests → sauvegarde → migration contrôlée → Edge Functions → fusion/déploiement frontend → smoke tests post-déploiement.

## Journal des actions de cette session

- Audit Supabase en lecture seule : terminé.
- Inventaire de l'historique migrations distant : 26 entrées.
- Vérification du verrou de migration `CASH_ZONE_MIGRATIONS_RECONCILED` : actif.
- Aucun SQL d'écriture exécuté.
- Aucun déploiement effectué.
- Aucun compte, rôle, solde ou donnée utilisateur modifié.


## Addendum — contrôles et corrections du 2 décembre 2026

- [x] Comparaison en lecture seule des 26 migrations locales avec les 26 migrations Supabase distantes.
- [x] Équivalence SQL confirmée pour les 26 migrations après normalisation des commentaires, espaces et délimiteurs dollar ; le fichier d'administration des intégrations a été corrigé pour inclure `DROP TRIGGER IF EXISTS`.
- [ ] Réconcilier les noms de fichiers : 20 fichiers utilisent encore les préfixes courts `001` à `020`, et les fichiers Poker / missions-cadeaux utilisent des timestamps différents de ceux enregistrés à distance.
- [x] Renforcer le générateur de bundles : refus des noms non timestampés et des versions dupliquées ; setup SQL désactivé par défaut ; garde SQL bloquant si l'historique ou le schéma public ne sont pas vides.
- [x] Conserver le verrou de production `CASH_ZONE_MIGRATIONS_RECONCILED` tant que les noms ne sont pas alignés.
- [x] CI qualité PR #61 : compilation, dépendances, smoke tests UX et contrôles de configuration réussis (run #554).
- [x] Build GitHub Pages sur PR réussi ; publication ignorée car la branche est une PR, pas `main`.
- [x] Validation Terraform Google Cloud réussie ; plan ignoré faute de lancement avec credentials.
- [ ] Staging, sauvegarde/restauration vérifiée, dry-run Supabase, migration et déploiement de production restent à faire.

**État final :** aucune migration SQL, Edge Function, modification de portefeuille ou donnée utilisateur n'a été appliquée en production. La PR #61 reste en brouillon et ne doit pas être fusionnée avant la réconciliation des noms et les tests staging.
