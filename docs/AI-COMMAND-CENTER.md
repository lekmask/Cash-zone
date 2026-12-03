# CASH ZONE — AI Command Center

Le centre de commande OWNER est accessible depuis **Plus → AI Command Center**.

## Fonctions livrées
- Vue d'ensemble de l'environnement IA et de l'orchestrateur.
- Création, modification, activation, pause et suppression de bots.
- Configuration individuelle du rôle, du modèle logique, de la mémoire et des outils.
- Laboratoire IA : modèle par défaut, créativité, vitesse, profondeur mémoire, parallélisme et budget indicatif.
- Workflows : sauvegarde, validation OWNER, surveillance et rapports.
- Accès au gestionnaire Memory Cloud existant.
- Inventaire des intégrations, sécurité OWNER et journaux.
- Sauvegarde locale de la configuration, copie JSON et export en fichier JSON.

## Stockage et secrets
- Supabase : authentification, comptes, index et métadonnées.
- Blomp S3 : stockage objet des mémoires, conversations, fichiers et archives.
- Les secrets Blomp et les clés de fournisseurs IA doivent rester dans les secrets des fonctions Edge Supabase. Ils ne doivent jamais être placés dans le navigateur ou dans un fichier JSON exporté.

## Persistance et limites
La configuration de cette première version est enregistrée dans le stockage local du navigateur sous la clé `cash-zone-ai-console`. Le bouton **Copier JSON** copie bots, réglages et workflows dans le presse-papiers; **Exporter JSON** télécharge la même configuration.

Les bots et workflows sont des définitions configurables, pas encore des processus autonomes exécutés côté serveur. Les commandes réelles de modèles, l'orchestration, les planifications, les sauvegardes automatiques, le chiffrement et la persistance multi-appareils nécessitent des Edge Functions et une configuration serveur dédiée. Les interrupteurs d'interface ne prétendent pas activer ces services à eux seuls.

## Déploiement
L'interface est protégée dans la navigation par le contrôle OWNER déjà présent dans CASH ZONE. Après validation CI et fusion de la PR, le workflow GitHub Pages publie l'application.
