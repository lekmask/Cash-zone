# CASH ZONE — Profil de performance iPhone SE / iPhone 13

## Modifications
- Chargement différé de AI Command Center, Cash Zone Mail et OfferwallGG : ces modules ne sont téléchargés qu'à leur ouverture.
- Suspension du timer de démonstration Crypto lorsque l'onglet est masqué, reprise au retour au premier plan.
- Aucun changement des règles métier, du schéma Supabase, de l'authentification, des paiements ou des permissions.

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
