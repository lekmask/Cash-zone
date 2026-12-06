# CASH ZONE — Audit de performance iPhone SE / iPhone 13

## Modifications
- Chargement différé de AI Command Center, Cash Zone Mail et OfferwallGG : ces modules ne sont téléchargés qu'à leur ouverture.
- Suspension du timer de démonstration Crypto lorsque l'onglet est masqué, reprise au retour au premier plan.
- Suppression du regroupement manuel global de toutes les dépendances npm dans un unique chunk `vendor`. Le build Rolldown utilise maintenant le découpage automatique afin d'éviter que des dépendances uniquement requises par des écrans différés soient agrégées dans le chunk initial. Ce changement est soumis à la CI et doit être conservé seulement si le build et les smoke tests restent verts.
- Aucun changement des règles métier, du schéma Supabase, de l'authentification, des paiements ou des permissions.

## Mesure de référence — build avant correction du chunking
Source : logs GitHub Actions du build PR #377, commit `d7650669af910eea60a7ddeab6e23d540ebd51be`.
- Entrée JS principale : 145.53 kB brut / 37.71 kB gzip.
- Chunk `vendor` : 459.58 kB brut / 132.49 kB gzip.
- Charge JS initiale estimée (entrée + vendor) : 605.11 kB brut / 170.20 kB gzip.
- Modules différés : AI Command Center 196.03 kB / 40.52 kB gzip ; Cash Zone Mail 7.63 kB / 2.58 kB gzip ; OfferwallGG 2.01 kB / 0.93 kB gzip.
- Le build confirme des fichiers distincts pour les modules différés, mais le chunk `vendor` global est volumineux et partagé avec l'entrée principale. Cela motive la suppression du groupe global.

## Mesure après correction
En attente du build CI du commit suivant. Ne pas annoncer de réduction tant que les nouveaux logs n'ont pas confirmé les tailles et les dépendances initiales réellement chargées.

## Mesures physiques indépendantes
Pour chaque téléphone, noter le modèle exact (Réglages > Général > Informations), version iOS, navigateur, réseau et mode économie d'énergie.
1. Ouvrir la prévisualisation de la PR et faire un chargement à froid.
2. Relever le temps jusqu'à l'affichage interactif et les erreurs réseau/console.
3. Parcourir Accueil → Missions → Profil → Centre IA → Accueil ; vérifier que les modules secondaires se chargent à la demande.
4. Mettre CASH ZONE en arrière-plan 60 secondes puis revenir ; vérifier l'absence de mises à jour d'interface en arrière-plan.
5. Répéter trois fois et noter les résultats séparément pour l'iPhone SE et l'iPhone 13.

## Critères d'acceptation
- Build et tests automatisés verts.
- Aucun écran vide ou erreur lors de l'ouverture des modules différés.
- Aucune régression d'authentification, navigation, missions ou sécurité OWNER.
- Mesures réelles distinctes sur chaque appareil. Sans profilage physique, aucun gain de RAM, CPU ou autonomie ne doit être annoncé.

## Limites
Une page web ne peut pas libérer la RAM système, modifier le gouverneur CPU, fermer d'autres applications ni changer les réglages iOS. iOS gère automatiquement la pression mémoire. Ce lot optimise uniquement le chargement et le travail JavaScript de CASH ZONE.

## Déploiement
Branche et prévisualisation uniquement. Pas de fusion ni publication en production sans revue OWNER et validation indépendante des deux appareils.
