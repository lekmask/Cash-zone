# CASH ZONE — Playbook d’orchestration IA et d’exécution parallèle

Statut : proposition opérationnelle versionnée, non activée automatiquement. Date : 2026-12-10.

## Objectif et mesure

Réduire le délai de traitement de bout en bout sans sacrifier la sûreté. « 10× plus vite » est une cible d'optimisation, pas une performance mesurée ni garantie. Mesurer avant/après : délai médian et P95 par tâche, temps d'attente outil, nombre d'appels, reprises, taux de succès, régressions et coût par tâche.

## 1. Décomposer chaque demande en graphe de tâches

Le Contremaître transforme la demande en tâches atomiques avec : identifiant, résultat attendu, dépôt/projet/environnement, fichiers ou ressources concernés, dépendances, niveau de risque, budget d'appels/coût, preuve attendue, délai, clé d'idempotence et condition d'arrêt.

Construire un DAG :
- Exécuter simultanément les lectures indépendantes (inventaire, état CI, documentation, audit des configurations).
- Déclencher une tâche dès que ses dépendances sont satisfaites, sans attendre les branches sans lien.
- Sérialiser les écritures qui touchent une même branche, un même fichier, une même migration ou une même ressource distante.
- Regrouper les tâches partageant le même contexte et la même source, sans mélanger leurs permissions.

## 2. Orchestration multi-agents sans collisions

| Rôle | Responsabilité | Autorité |
|---|---|---|
| Contremaître principal | Priorités, DAG, arbitrage et synthèse | Orchestration ; aucune auto-approbation |
| Contremaître adjoint | Vérification indépendante des preuves et conflits | Contre-audit |
| Spécialiste domaine | Une tâche bornée (GitHub, Supabase, Telegram, infra, conformité…) | Permissions minimales du domaine |
| QA / sécurité | Tests, revue de diff, menaces et régressions | Peut bloquer |
| OWNER | Décisions irréversibles, accès, dépenses et mise en production | Approbation explicite |

Règles :
1. Un seul agent écrivain par ressource à un instant donné ; les autres travaillent en lecture ou sur des branches isolées.
2. Les agents ne se transmettent pas seulement une conclusion : ils transmettent les preuves, SHA, logs expurgés et commandes/tests exécutés.
3. Le contre-auditeur ne reprend pas aveuglément le raisonnement du premier agent ; il vérifie les faits et les hypothèses.
4. Les tâches sans dépendance avancent en parallèle ; les décisions risquées restent séquentielles.
5. En cas de divergence, verrouiller l'écriture, comparer les versions et demander arbitrage plutôt que fusionner automatiquement.

## 3. Optimiser le coût et le temps de calcul

- Routage de modèle : petit modèle rapide pour classification, extraction, triage et tâches déterministes ; modèle plus capable seulement pour architecture, sécurité, ambiguïtés et décisions complexes.
- Ne pas faire « réfléchir » un modèle sur une opération qu'un test, un parseur, un diff ou une requête structurée peut trancher.
- Préférer un appel groupé par fournisseur pour les lectures indépendantes ; éviter les appels séquentiels redondants.
- Réutiliser les résultats déjà vérifiés dans la même session avec leur horodatage/SHA ; invalider le cache après changement de branche, de ressource ou d'état.
- Limiter la taille des contextes aux fichiers et plages utiles ; conserver un résumé de reprise avec décisions, preuves, blocages et prochaines tâches.
- Définir une concurrence maximale par fournisseur et un backoff sur limites de débit ; ne pas lancer une tempête de requêtes.
- Éviter les répétitions : une tâche terminée n'est relancée que si sa preuve est périmée, invalide ou explicitement contestée.

## 4. Pipeline standard de changement logiciel

1. Lire l'état de la branche cible, les PR liées, les fichiers et les protections.
2. Créer une branche isolée par lot cohérent ; ne jamais éditer le même chemin depuis deux branches d'agents sans coordination.
3. Faire un diff minimal, sans réécriture opportuniste ni suppression de données.
4. Lancer les tests ciblés pendant que les autres tâches indépendantes continuent.
5. Lancer ensuite les tests d'intégration, build, sécurité et migrations locales.
6. Faire une revue indépendante du diff et des preuves CI.
7. Fusionner uniquement une PR non brouillon, approuvée, à jour, sans conflit et avec checks requis réussis.
8. Déployer d'abord en prévisualisation/staging isolé ; smoke tests et rollback vérifié.
9. Production et migration de données seulement après validation explicite OWNER, sauvegarde vérifiée, plan de retour arrière et fenêtre d'intervention.

## 5. Garde-fous non négociables

- Pas de déploiement, fusion, migration distante, suppression, changement de secret, dépense, contrat ou changement d'accès sans autorisation adaptée.
- Aucun secret dans les prompts, logs, diffs ou rapports ; ne montrer que présence/absence et métadonnées non sensibles.
- Une migration doit être additive si possible, relue, testée sur copie/staging, idempotente, sauvegardée et accompagnée d'un rollback.
- Ne jamais utiliser un preview connecté à la base de production pour des tests interactifs ou des écritures.
- Les tests doivent utiliser des données synthétiques et environnements jetables.
- Distinguer systématiquement préparé, testé localement, validé en staging et actif en production.

## 6. Priorisation CASH ZONE

Ordre de traitement proposé, avec exécution parallèle à l'intérieur de chaque lot :
- P0 : intégrité des portefeuilles et conversions FREE/POKER, sécurité Auth/RLS, sauvegardes et protection des données.
- P1 : continuité Telegram à deux bots, routage strict, identité et liaison OWNER/AAL2.
- P1 : fiabilité du build, écran noir, publication et cohérence GitHub/Cloudflare/Render/Vercel.
- P2 : agents IA, permissions, évaluations, observabilité, coûts et registre fournisseurs.
- P2 : intégrations récompenses/offerwalls, paiements et cartes cadeaux.
- Bloqué conformité : poker en argent réel, jusqu'à validation juridique, licence/partenaire, KYC/AML, géolocalisation et jeu responsable.

Les lots P0 ne sont pas contournés pour gagner du temps. Les lots indépendants P1/P2 peuvent être préparés en parallèle, mais une seule file de fusion coordonne les changements qui partagent les mêmes fichiers.

## 7. Tableau de pilotage minimal

Chaque tâche doit finir avec l'un de ces états : `BLOCKED`, `READY`, `RUNNING`, `REVIEW`, `STAGING_VALIDATED`, `OWNER_APPROVAL_REQUIRED`, `DONE`.

Le rapport de reprise contient uniquement :
- résultat concret et lien/identifiant ;
- état avant/après et preuve horodatée ;
- tests exécutés et résultat exact ;
- risques ou dépendances restantes ;
- prochaine action indépendante ;
- action nécessitant OWNER.

Ne pas annoncer un lot « terminé » si une preuve manque. Ne pas confondre vitesse d'exécution et réduction des contrôles.

## 8. Déploiement progressif de l'orchestration

Phase A — documentation et instrumentation sans changement d'autorité.
Phase B — exécution parallèle en lecture seule, mesure des temps et collisions.
Phase C — branches isolées et tests automatisés, sans merge automatique.
Phase D — automatisation limitée des merges sans risque uniquement après protections de branche, checks requis et audit.
Phase E — staging automatisé ; production reste sous approbation OWNER.

Le passage d'une phase à l'autre exige des mesures, des tests et une revue de sécurité. La présence d'un rôle dans un manifeste ne prouve pas qu'un agent runtime est actif.
