# Mémoire partagée du projet CASH ZONE

> Ce dossier est la source documentaire commune pour les agents, contributeurs et audits. Le dépôt étant public, **aucune donnée privée ou secrète n'y est autorisée**.

## Sources canoniques

- [Cahier des charges historique](../CAHIER-DES-CHARGES.md) — version initiale et décisions métier.
- [Cahier des charges CLOUD V2](../CAHIER-DES-CHARGES-CLOUD-V2.md) — spécification cible consolidée du produit et de l'architecture.
- [Audit technique initial](../AUDIT-TECHNIQUE-INITIAL-2026-12-05.md) — constats vérifiés, risques et plan de correction au 5 décembre 2026.
- [Carte du projet](../PROJECT-MAP.md) — architecture, domaines et état du dépôt.
- [Arborescence](../ARBORESCENCE-REPOSITORY.md) — organisation et conventions.
- [Politique coût zéro](../POLITIQUE-COUT-ZERO.md) — interdiction des nouveaux coûts.
- [Alternative mémoire coût zéro](../ALTERNATIVE-MEMOIRE-COUT-ZERO.md) — stockage documentaire versionné, limites et garde-fous.
- [Orchestration multi-agents](../ORCHESTRATION-MULTI-AGENTS-CASH-ZONE.md) — rôles, coordination et gouvernance.
- [Roadmap d'exécution](../EXECUTION-ROADMAP.md) — ordre des chantiers.
- [Sécurité intégrations](../INTEGRATION-SECURITY-AGENT.md) — contrats de sécurité.
- [Journal jusqu'au déploiement](../JOURNAL-TRAVAIL-DEPLOIEMENT.md) — temps actif estimé et preuves.

## Règles d'écriture

1. Une décision durable doit être ajoutée par PR avec date, contexte, décision, conséquences et statut.
2. Préférer une source canonique et la lier plutôt que copier le même contenu dans plusieurs fichiers.
3. Marquer chaque élément comme **confirmé**, **proposé**, **en test**, **bloqué** ou **déprécié**.
4. Ne jamais écrire de secrets, tokens, clés, données de compte, identifiants personnels, KYC, soldes ou historique financier.
5. Les agents lisent ces documents ; ils ne doivent pas les modifier automatiquement sans validation et PR.
6. Cette mémoire documentaire ne constitue pas un runtime d'agents ni une base de données transactionnelle.


## CASH ZONE CLOUD V2

- [Audit Supabase complémentaire du 5 décembre 2026](../AUDIT-ADDENDUM-SUPABASE-2026-12-05.md)
- [Architecture mémoire persistante et gestionnaire Blomp multi-comptes](../BLOMP-MULTI-ACCOUNT-MEMORY-ARCHITECTURE.md)
