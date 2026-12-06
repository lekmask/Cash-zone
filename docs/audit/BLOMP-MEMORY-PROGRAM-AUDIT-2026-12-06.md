# Audit initial et plan coordonné — mémoire Blomp CASH ZONE

Date du relevé : 6 décembre 2026
Périmètre : audit en lecture seule de Supabase production et du dépôt GitHub.
Branche de travail : `feat/blomp-memory-program-audit-2026-12-06`

## Garde-fous
- Aucun changement de production, aucune migration, aucun db push, aucun déploiement.
- Aucun compte Blomp ajouté, aucun secret lu ou affiché, aucun fichier transféré.
- Aucun changement d'activation des écritures.
- Les validations iPhone SE et iPhone 13 restent à réaliser sur appareils réels ; aucun résultat physique n'est présumé.

## Constat Supabase observé
Les tables suivantes existent et RLS est activé : `ai_memory_records`, `ai_memory_audit`, `memory_storage_objects`, `memory_storage_audit`, `memory_storage_accounts`, `memory_storage_routes`, `memory_storage_settings`, `memory_storage_accounts_audit`.

Comptages observés pendant la lecture seule :
| Table | Lignes |
|---|---:|
| ai_memory_records | 0 |
| ai_memory_audit | 0 |
| memory_storage_objects | 0 |
| memory_storage_audit | 0 |
| memory_storage_accounts | 0 |
| memory_storage_routes | 0 |
| memory_storage_settings | 0 |
| memory_storage_accounts_audit | 0 |
| owner_agent_messages | 2 |
| owner_agent_tasks | 1 |

La table `memory_storage_settings` ne contient aucune ligne. Le gestionnaire applique donc des valeurs par défaut désactivées en l'absence de réglage explicite ; ne pas assimiler absence de ligne à une activation. Les tables mémoire/Blomp sont RLS-on ; les grants observés sur ces tables donnent les privilèges applicatifs à `service_role`, pas à `anon` ou `authenticated`.

## Architecture et limites vérifiées dans le code
- Blomp est appelé via l'API objet S3-compatible à `https://storage.blomp.com`, région `us-east-1`. Le code observé n'est pas un client FTP/SFTP.
- Les secrets d'accès sont récupérés côté serveur depuis les wrappers Vault ; le code exige OWNER et AAL2 avant les opérations protégées.
- Le runtime chiffre les objets en AES-GCM, avec IV aléatoire et AAD dérivée de l'identifiant du compte et de la clé d'objet.
- Les fonctions `ai-memory`, `memory-cloud` et `blomp-account-manager` et l'interface Memory Cloud existent dans le dépôt. Leur présence ne prouve ni raccordement d'un compte réel, ni fonctionnement bout-en-bout.
- Le code expose un parcours de test aller-retour (objet témoin chiffré, lecture, déchiffrement, comparaison puis suppression), mais aucun compte configuré, objet archivé, horodatage de round-trip ou restauration réelle n'a été observé lors de cet audit.
- La fonction `ai-memory` permet les opérations `context`, `list`, `remember` et `delete`. Le worker OWNER appelle `context` pour `automation` et tente d'enregistrer un résumé de mission ; cela ne constitue pas un branchement automatique de toutes les conversations ou de tous les agents.
- Les recherches dans le dépôt ont retrouvé des appels frontend depuis `AIMemory.jsx` et un contrôle de statut depuis `AIOperations.jsx`, ainsi que les appels worker ci-dessus. Aucun branchement général de l'archivage des conversations vers Blomp n'a été confirmé.
- Les lectures partagées sont conditionnées par le grant `memory.read.shared` et ne ramènent, dans le code examiné, que les enregistrements partagés de l'agent `orchestrator`. L'écriture `SHARED` exige les permissions `memory.write.own` et `memory.write.shared` ainsi qu'une validation OWNER explicite.
- Les tables de messages et tâches OWNER contiennent respectivement 2 et 1 lignes ; l'existence de lignes ne prouve pas une livraison ou une exécution terminée.

## Dix chantiers et critères de sortie

1. **Raccordement Blomp** — prérequis : confirmer que l'API S3-compatible satisfait le besoin de stockage. Sinon, évaluer séparément FTP/SFTP sans remplacer Blomp ni casser l'intégration existante.
2. **Archivage automatique** — définir les événements admissibles, filtres de données personnelles/secrets, idempotence, rétention et limites de taille ; démarrer en mode simulation. Le branchement de toutes les conversations et réponses d'agents n'est pas présent dans le flux actuellement observé.
3. **Mémoire partagée des agents** — matrice agent/espace/lecture-écriture, permissions serveur, séparation privé/partagé et audit des accès. Étendre le scope partagé de façon contrôlée au-delà de `orchestrator` après tests de permissions.
4. **Recherche intelligente** — index Supabase des métadonnées, recherche texte puis sémantique si un moteur autorisé existe ; citations de provenance et suppression/révocation.
5. **Chiffrement et restauration** — test isolé avec données synthétiques, vérification intégrité/AAD, restauration vers espace temporaire et preuve de suppression du témoin.
6. **Historique des missions** — corrélation tâche/message/agent/horodatage/statut/preuve ; distinguer demandé, livré, commencé, terminé et vérifié.
7. **iPhone SE / iPhone 13** — tests responsive et parcours OWNER sur les deux appareils, sans dépendance d'exécution à l'un ou l'autre.
8. **Mémoire à long terme** — résumés versionnés, provenance, date d'expiration, règles de correction et mécanisme de non-rétention.
9. **Tableau OWNER** — état des comptes/routes/espaces/quotas connus, écritures verrouillées par défaut, historique des tests et restauration.
10. **Audit global** — critères transverses sécurité, confidentialité, coûts, tests, restauration, observabilité et plan de retour arrière.

## Ordre d'exécution proposé
A. Finaliser l'inventaire des fonctions, schémas, permissions et flux d'agents.
B. Construire une suite de tests locale/isolée avec données synthétiques et Blomp simulé.
C. Développer par sous-chantiers dans cette branche ou des branches filles, sans toucher à la production.
D. Exécuter CI, tests Deno/Node, tests de sécurité, tests d'intégration isolés et revue de code.
E. Après autorisation distincte, préparer une recette réelle avec un compte Blomp de test et un petit objet synthétique ; effectuer le round-trip puis restauration vers un espace temporaire.
F. Tester les interfaces sur iPhone SE et iPhone 13.
G. Présenter toutes les preuves et les écarts avant toute demande de mise en service.

## Blocages actuels
- Aucun compte Blomp, route ou objet configuré dans les tables inspectées.
- Aucun round-trip ni restauration réel démontré.
- Le site officiel Blomp indique que le stockage expose les standards S3 et OpenStack Swift et présente SFTPGo comme un serveur FTP/SFTP/WebDAV adossé à Blomp S3 ; cela confirme l'adéquation du connecteur S3 actuel au protocole objet Blomp, mais pas l'existence d'un endpoint FTP/SFTP natif. Source : https://www.blomp.com/ (consultée le 6 décembre 2026).
- Aucun test physique iPhone n'est fourni par cet audit.
- La règle de réponse globale du PR #336 impose encore deux actions ; elle devra être harmonisée avec la nouvelle exigence de dix propositions cliquables, y compris les parseurs UI et tests de contrat.

## Prédictions (hypothèses, non garanties)
- Si l'API S3 Blomp est acceptable, le raccordement pourra probablement réutiliser le runtime existant avec une recette de bout-en-bout plutôt qu'une réécriture du stockage.
- Si l'exigence FTP/SFTP est stricte, un adaptateur distinct sera nécessaire ; il faudra vérifier le support réel de Blomp avant toute conception.
- Le principal risque de la mémoire partagée sera probablement l'autorisation inter-agents et la prévention des fuites entre espaces privés et partagés.
- L'automatisation ne devra être activée qu'après la réussite d'un cycle sauvegarde/restauration indépendant.

## Statut
Audit initial documenté dans une branche isolée. Aucun changement de production, transfert Blomp ou déploiement effectué. Ce document est un plan et un relevé ponctuel, pas une validation de service.
