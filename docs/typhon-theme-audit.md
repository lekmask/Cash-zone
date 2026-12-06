# Audit de préparation — thème global Typhon

Statut : branche de préparation créée ; palette de référence exacte non retrouvée ; aucun changement visuel appliqué.

## Résultat de l'inventaire

Les sources consultées ne contiennent pas de jeton ou de configuration explicitement nommé « Typhon ». La recherche du terme dans le dépôt n'a retourné aucun résultat. Aucun artefact de l'autre iPhone ni aucune capture de référence n'est disponible dans les sources consultées.

Le dépôt contient actuellement plusieurs couches de styles qui se chevauchent :

- Base de `src/style.css` : fond `#080C16`, surface `#111827`, accent or `#F5C542`, texte `#F7F8FB`.
- Rafraîchissement premium : fond `#070B08`, surface `#101612`, accent or `#D7B86A`, accent vert `#8DE2A2`.
- Rafraîchissement néon : fond `#050906`, surface `#0B120D`, vert néon `#39FF68`, or `#F2CF70`.
- Console OWNER : accents locaux cyan `#7CEFE0` et violet `#A795FF`.
- `src/ai-command-center.css` contient aussi de nombreux verts, verts clairs et accents dorés codés directement, sans variables globales dédiées.

Ces palettes sont des éléments existants du dépôt ; aucune n'est confirmée comme étant la palette Typhon exacte.

## Périmètre prévu pour l'application globale

Après confirmation de la référence Typhon, centraliser les couleurs dans un seul jeu de variables CSS sémantiques et supprimer les surcharges concurrentes :

- surfaces : fond, surface, panneau, sidebar, bordure ;
- typographie : texte principal, secondaire, texte inversé ;
- accents : primaire, secondaire, accent lumineux ;
- états : succès, avertissement, danger, information ;
- interaction : hover, focus-visible, actif, désactivé.

Composants à migrer et contrôler :

- navigation latérale, barre supérieure et navigation mobile ;
- boutons primaires/secondaires, champs, sélecteurs et dialogues ;
- cartes, tableaux de bord, portefeuille, missions et activités ;
- Espace OWNER, OwnerStudio, Contremaître et AI Command Center ;
- agents, architecture, automatisations, mémoire et journaux ;
- états, badges, alertes et actions cliquables de fin de message.

## Critères de validation

1. Obtenir une capture ou les codes couleur de référence Typhon depuis l'autre iPhone.
2. Associer chaque couleur à un jeton sémantique ; documenter les valeurs hex/RGB.
3. Migrer les styles sans toucher aux données, services, fonctions métier ou règles d'accès.
4. Vérifier contrastes, focus clavier et lisibilité en mobile.
5. Exécuter build et tests visuels/smoke checks.
6. Comparer les écrans sur iPhone SE et iPhone 13 ; ne pas déclarer la validation physique sans preuve.

## Garde-fous

- Cette branche est isolée de `main` et basée sur le commit de la PR #335.
- Aucun merge, déploiement, migration, changement Supabase ou Blomp.
- Aucun remplacement de palette avant confirmation de la référence Typhon.
