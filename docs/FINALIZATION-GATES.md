# CASH ZONE — registre de finalisation et portes OWNER

Date du relevé : 2026-12-11. Ce document est un registre de préparation, pas une preuve de recette ni une autorisation de production.

## État Git constaté
- Branche de travail : `integration/cash-zone-finalisation`.
- Comparaison avec `main` : branche divergente, 165 commits en avance et 16 en retard au moment du relevé.
- Ne pas fusionner directement. Repartir d'une réconciliation explicite des deux historiques, préserver les deux côtés, examiner les conflits fichier par fichier et relancer toute la CI.
- PR Telegram dual-bot #418 ouverte en brouillon : https://github.com/lekmask/Cash-zone/pull/418.
- Autres PR liées au runtime/sécurité/mémoire incluent notamment #379, #381, #396 et les dossiers d'audit associés. Vérifier leurs états et dépendances avant toute intégration.

## Priorités de préparation
1. P0 — Réconcilier les migrations locales/distantes sans exécuter de migration distante. Inventorier les sources SQL, versions, checksum, dépendances, objets et RPC touchés.
2. P0 — Vérifier OWNER/AAL2 récent, permissions serveur, provenance appareil, idempotence, leases, scheduler, dispatcher et worker. Aucun worker autonome ne doit être activé par ce registre.
3. P0 — Vérifier Telegram dual-bot : tokens dédiés côté serveur, validation HMAC/initData, rejet d'identifiants inconnus, même compte et portefeuille.
4. P0 — Vérifier portefeuille, missions, vidéos, commissions, retraits et paiements : tests simulés uniquement; aucune opération financière réelle.
5. P1 — Blomp : audit lecture seule des comptes et objets; chiffrement, checksum, restauration et gestion multi-comptes. Aucun transfert/écriture/suppression réelle.
6. P1 — Interface OWNER, Contremaître, registre des agents et intégration CENTRAL-BLUMP.
7. P1 — Recette mobile distincte iPhone SE et iPhone 13 avec preuves horodatées; les tests automatisés ne remplacent pas les essais physiques.
8. P2 — Préparer staging seulement si le plan gratuit permet un environnement isolé sans coût. Aucun upgrade payant.

## Portes d'approbation obligatoires
- Migration distante : présenter fichier/version, checksum, diff, prérequis, sauvegarde/rollback, impact, résultat des tests isolés et demander une approbation explicite distincte avant exécution.
- Fusion GitHub : présenter PR, commits, conflits, CI, revue sécurité et demander une approbation distincte avant chaque fusion.
- Publication production : présenter artefact, cible, variables/secrets requis sans les révéler, smoke tests, rollback et demander une approbation distincte avant chaque publication.
- Ne jamais activer cron, scheduler, worker, paiements ou écritures Blomp sans contrôle OWNER dédié et preuve.

## Définition de terminé
Chaque tâche doit avoir un commit/PR, tests et résultat consultables, statut précis (préparé/testé/validé), responsable, dépendances et preuve. Une documentation, un test simulé ou une CI verte ne vaut pas validation live, appareil ou production.

## Contraintes permanentes
- Budget zéro euro : aucun achat, abonnement, upgrade ou ressource payante.
- Préserver les données et secrets; ne jamais copier de secrets dans les journaux.
- Aucun merge, migration distante ou déploiement production sans approbation OWNER séparée.
