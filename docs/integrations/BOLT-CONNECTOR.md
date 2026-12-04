# CASH ZONE — Connexion de Bolt.new au centre d'intégrations

Dernière mise à jour : 4 décembre 2026

## Objectif

Conserver Bolt.new comme environnement principal de développement et de publication, tout en permettant à ChatGPT de travailler en complément sur le même code source. Le dépôt GitHub `lekmask/Cash-zone`, branche `main`, reste le point de synchronisation du code.

## Architecture retenue immédiatement

- **Bolt.new** : éditeur, agent de développement et publication de l'application.
- **GitHub** : dépôt partagé et mécanisme de synchronisation/versionnage.
- **ChatGPT** : accès au dépôt via son connecteur GitHub déjà autorisé dans cette session.
- **CASH ZONE / AI Command Center** : registre et documentation de l'intégration.

Bolt propose des connecteurs intégrés, dont GitHub, et des connecteurs MCP personnalisés. Le connecteur GitHub intégré est le moyen le plus direct de donner à Bolt l'accès au dépôt partagé ; il ne remplace pas la synchronisation GitHub déjà configurée dans le projet Bolt.

## Activation requise dans le compte Bolt

Cette étape ne peut pas être exécutée depuis le dépôt GitHub : elle nécessite une authentification interactive dans le compte Bolt du propriétaire.

1. Ouvrir le projet CASH ZONE dans Bolt.
2. Dans le chat Bolt, ouvrir `+` → `Connectors` → `Manage connectors`.
3. Activer le connecteur GitHub intégré.
4. Authentifier le compte GitHub qui a accès à `lekmask/Cash-zone`.
5. Vérifier que le dépôt CASH ZONE est accessible et que le connecteur affiche son état connecté.
6. N'activer que les permissions nécessaires. Les suppressions et actions à fort impact doivent rester désactivées si elles ne sont pas indispensables.

La synchronisation GitHub du projet Bolt doit rester active. Les changements réalisés par l'un des outils doivent être commités et relus avant d'être repris par l'autre. Ne pas modifier directement la branche `main` sans revue.

## Limite importante : ce n'est pas une fusion des deux IA

Le dépôt GitHub est le contexte commun, mais les conversations, mémoires et sessions de ChatGPT et Bolt restent séparées. Cette solution permet aux deux outils d'intervenir sur le même code via GitHub ; elle ne transmet pas automatiquement les messages de ChatGPT dans l'agent Bolt et ne donne pas à ChatGPT le contrôle graphique de l'éditeur Bolt.

## Passerelle MCP personnalisée : étape ultérieure

Bolt accepte les serveurs MCP distants via HTTPS. Une passerelle CASH ZONE dédiée pourrait exposer un ensemble limité d'outils, par exemple lecture du registre d'intégrations, consultation des tâches et rapports de validation. Elle ne doit pas être créée avec un jeton personnel en dur ni donner un accès arbitraire au dépôt ou à la production.

Avant déploiement, elle devra disposer de :
- authentification OAuth ou jetons courts rotatifs stockés côté serveur ;
- autorisations distinctes lecture / écriture ;
- liste blanche stricte des outils et des chemins ;
- validation OWNER pour les opérations sensibles ;
- journal d'audit sans valeurs secrètes ;
- limites de débit, protection anti-rejeu et tests de sécurité ;
- endpoint HTTPS public et recette dans Bolt.

**ChatGPT :** selon la documentation OpenAI consultée le 4 décembre 2026, la connexion de serveurs MCP personnalisés est réservée aux offres Business et Enterprise/Edu ; l'offre Pro a des droits limités de lecture/récupération. L'offre Free utilisée dans cette session ne permet donc pas d'activer la passerelle MCP personnalisée dans ChatGPT. Le connecteur GitHub existant reste le moyen de travailler sur le dépôt depuis ChatGPT.

## Statuts vérifiables

| Élément | Statut |
|---|---|
| Dépôt GitHub CASH ZONE | Existant, branche principale `main` |
| Accès ChatGPT au dépôt via GitHub | Disponible dans la session actuelle |
| Connecteur GitHub intégré dans Bolt | À activer / vérifier dans le compte Bolt |
| Carte Bolt dans AI Command Center | Ajoutée dans cette branche de travail |
| Serveur MCP CASH ZONE | Non développé et non déployé |
| Publication Bolt | Non modifiée par ce changement |

## Sources officielles

- Bolt, présentation des connecteurs : https://bolt.new/blog/introducing-connectors
- Bolt, documentation générale : https://support.bolt.new/
- OpenAI, connexion de serveurs MCP personnalisés : https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
