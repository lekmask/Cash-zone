# CASH ZONE — Architecture IA du gestionnaire

L'onglet **Plus → AI Command Center → Architecture IA** fournit une cartographie interactive de l'environnement IA.

## Fonctions de l'interface
- Blocs déplaçables pour les composants principaux et les agents configurés.
- Inventaire des agents déclaré dans le gestionnaire IA.
- Création et suppression de liaisons configurables.
- Vérification locale des références, doublons et liaisons directes invalides.
- Sauvegarde et restauration locale du graphe via `localStorage`.

## Limites explicites
Cette version est un éditeur de configuration visuelle. Elle ne découvre pas automatiquement les API ou dépendances à partir du serveur, ne crée pas de droits Supabase et n'active pas les connexions réseau. Les services Blomp, Supabase, fournisseurs IA et outils sont représentés comme composants connus. Les contrôles de disponibilité réels, la persistance multi-appareils et l'exécution des liaisons nécessitent des fonctions serveur dédiées et des tests OWNER.

Les secrets restent côté serveur. Les opérations sensibles nécessitent une autorisation OWNER et une validation explicite.
