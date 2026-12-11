# GLOBAL OWNER CENTER — intégration CASH ZONE

Branche isolée : `integration/global-owner-center-2026-12-11`
Dépôt : CASH ZONE ; base Supabase et comptes indépendants.

## Mission
CASH ZONE reste le produit applicatif et financier. Les iPhones sont des consoles de commande ; les opérations sensibles et l'accès Supabase restent côté serveur avec permissions minimales.

## PR à réconcilier
Priorité sécurité / runtime :
- #379 — AAL2 récent et provenance appareil non fiable.
- #396 — permissions workflow.run et tools.invoke.read aux étapes claim et runtime.
- #381 — corrélation mission_id, adjoints IA supervisés et orchestrateur OBSERVE_ONLY.
- #418 — deux bots Telegram, vérification initData côté serveur et compte unique.

Examiner ensuite les PR associées au wallet, retraits, migrations, publicités et commandes OWNER. Ne pas fusionner des PR dont la base, les dépendances ou les conflits n'ont pas été vérifiés.

## Constats de revue
- Les PR #379 et #381 sont ouvertes, en brouillon et signalées non fusionnables au dernier contrôle.
- #396 et #418 sont ouvertes, en brouillon et signalées fusionnables au dernier contrôle ; ce signal ne remplace pas CI ni revue.
- La description de #396 rapporte des tests CI et migrations sur Supabase jetable réussis sur le SHA qu'elle cite ; vérifier que ce SHA correspond toujours à la tête actuelle.
- Les contrôles de statut consultés n'ont pas retourné de statuts exploitables pour les SHA des PR.
- La branche `integration/owner-command-center-2026-12-11` était identique à main au moment de la comparaison. Ce dossier est donc créé sur une branche dédiée distincte.

## Critères de sortie
- [ ] AAL2 frais validé cryptographiquement via JWT vérifié par Supabase, jamais par simple décodage non authentifié.
- [ ] Appareil non enrôlé = provenance unknown ; aucune autorisation dérivée d'un user-agent ou d'un libellé client.
- [ ] Chaque claim et exécution revérifie les permissions requises ; révocation entre claim et exécution bloque l'action.
- [ ] mission_id stable, corrélation de tous les événements et déduplication des commandes.
- [ ] Orchestrateur de capacité reste OBSERVE_ONLY ; aucune activation/désactivation ou mise à l'échelle automatique.
- [ ] Telegram initData vérifié côté serveur avec token du bot correspondant ; aucun token côté navigateur ; un même utilisateur Telegram ne crée pas plusieurs wallets.
- [ ] RLS, fonctions SECURITY DEFINER, retraits, commissions et transitions de wallet audités.
- [ ] Bonus OWNER 30 % : base de calcul explicitement décidée avant implémentation.
- [ ] Migrations distantes rapprochées par dry-run, sauvegarde restaurable et revue SQL ; aucune exécution sans approbation OWNER.
- [ ] Tests automatisés liés au SHA exact et recette iPhone SE / iPhone 13 documentée avec preuves.

## Limites d'autorisation
Aucun merge, migration distante, déploiement, transfert d'argent, retrait, activation de paiement, changement de secret ou dépense n'est effectué par ce dossier.
